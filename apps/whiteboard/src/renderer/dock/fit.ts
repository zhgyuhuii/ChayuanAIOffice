// LOCAL(R51): 车道装不下时的让位规则。工具条在车道里不靠 CSS 收缩（那会让长短两条
// 一起被压扁、各出一条滚动条），而是只让最长的那条让位，让到下限为止；其余保持原长。
// 返回每条工具条允许占用的最大长度，null = 不限。
import { BAR_MARGIN } from './bars'

/** a bar shrinks no further than this (about one button) */
export const BAR_FLOOR = 48

export function fitLane(
  natural: readonly number[],
  available: number,
  gap = BAR_MARGIN,
  floor = BAR_FLOOR,
): Array<number | null> {
  const lengths = [...natural]
  const used = () =>
    lengths.reduce((sum, length) => sum + length, 0) + gap * Math.max(0, lengths.length - 1)
  let overflow = used() - available
  while (overflow > 0) {
    let longest = -1
    lengths.forEach((length, index) => {
      if (length > floor && (longest < 0 || length > lengths[longest])) longest = index
    })
    // every bar is at the floor: the lane simply cannot hold them
    if (longest < 0) break
    const next = Math.max(floor, lengths[longest] - overflow)
    overflow -= lengths[longest] - next
    lengths[longest] = next
  }
  return lengths.map((length, index) => (length === natural[index] ? null : length))
}
