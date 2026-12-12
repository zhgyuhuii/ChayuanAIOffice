// LOCAL(R51): 车道布局引擎（纯函数）。一条车道里的工具条按「相对车道起点的偏移」排：
//  ① 数值偏移按序落位，`'end'` 对齐的从车道尾端往前排；
//  ② 向前推挤消重叠（保持顺序）；
//  ③ 仍超出车道时从右往左收拢条间空隙——空隙能腾出来的绝不压缩工具条；
//  ④ 收拢后还装不下，才按 fitLane 压缩最长的那条（`cap: false` 的车道不压缩，
//     由调用方把放不下的条挪走——标题行就是这条路）。
// 坐标都相对车道内容起点。
import { BAR_MARGIN } from './bars'
import { fitLane } from './fit'

export interface LaneItem {
  /** leading offset from the lane start; 'end' pins the bar to the lane's far end */
  offset: number | 'end'
  /** natural length of the bar along the lane */
  length: number
}

export interface LaneSlotLayout {
  /** resolved leading offset inside the lane */
  start: number
  /** max length when the bar had to give way; null = natural length */
  cap: number | null
  /** the bar ends inside the lane (only meaningful without capping) */
  fits: boolean
}

export function layoutLane(
  items: readonly LaneItem[],
  available: number,
  options: { gap?: number; cap?: boolean } = {},
): LaneSlotLayout[] {
  const { gap = BAR_MARGIN, cap = true } = options
  const count = items.length
  if (!count) return []
  const room = Math.max(0, available)
  const natural = items.map((item) => Math.max(1, item.length))
  const capped = cap ? fitLane(natural, room, gap) : natural.map(() => null)
  const length = natural.map((value, index) => capped[index] ?? value)
  const start = new Array<number>(count).fill(0)

  items.forEach((item, index) => {
    if (item.offset !== 'end') start[index] = Math.max(0, item.offset)
  })
  let right = room
  for (let index = count - 1; index >= 0; index--)
    if (items[index].offset === 'end') {
      right -= length[index]
      start[index] = right
      right -= gap
    }

  let cursor = 0
  for (let index = 0; index < count; index++) {
    start[index] = Math.max(start[index], cursor)
    cursor = start[index] + length[index] + gap
  }

  let overflow = cursor - gap - room
  for (let index = count - 1; index >= 0 && overflow > 0; index--) {
    const limit = index === 0 ? 0 : start[index - 1] + length[index - 1] + gap
    const shift = Math.min(Math.max(0, start[index] - limit), overflow)
    for (let later = index; later < count; later++) start[later] -= shift
    overflow -= shift
  }

  return items.map((_, index) => ({
    start: Math.round(start[index]),
    cap: capped[index],
    fits: start[index] + length[index] <= room + 0.5,
  }))
}
