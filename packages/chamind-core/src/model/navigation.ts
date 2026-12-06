/**
 * chaMind · 方向键导航的空间邻居选择
 *
 * 导图不是网格：方向键的语义是「朝这个方向最近的那个节点」。
 * 沿轴距离为主分，垂直方向的错开量为罚分（有重叠则不罚）——同列的上下兄弟永远赢过
 * 斜上方的远房节点。
 */

export interface NavBox {
  id: string
  /** 中心坐标 */
  x: number
  y: number
  w: number
  h: number
}

export type NavDirection = 'left' | 'right' | 'up' | 'down'

/** 垂直于行进方向上的错开量：两条线段有重叠记 0，否则记间隙 */
function acrossGap(a: NavBox, b: NavBox, axis: 'x' | 'y'): number {
  const aMin = a[axis] - (axis === 'x' ? a.w : a.h) / 2
  const aMax = a[axis] + (axis === 'x' ? a.w : a.h) / 2
  const bMin = b[axis] - (axis === 'x' ? b.w : b.h) / 2
  const bMax = b[axis] + (axis === 'x' ? b.w : b.h) / 2
  return Math.max(0, bMin - aMax, aMin - bMax)
}

export function findSpatialNeighbor(boxes: NavBox[], currentId: string, dir: NavDirection): NavBox | null {
  const cur = boxes.find((b) => b.id === currentId)
  if (!cur) return null
  const horizontal = dir === 'left' || dir === 'right'
  const sign = dir === 'right' || dir === 'down' ? 1 : -1
  let best: NavBox | null = null
  let bestScore = Number.POSITIVE_INFINITY
  for (const b of boxes) {
    if (b.id === currentId) continue
    const along = sign * (horizontal ? b.x - cur.x : b.y - cur.y)
    // 中心几乎重合（叠在一起的节点）不算在「那个方向上」
    if (along < 4) continue
    const score = along + acrossGap(cur, b, horizontal ? 'y' : 'x') * 2.2
    if (score < bestScore) {
      bestScore = score
      best = b
    }
  }
  return best
}
