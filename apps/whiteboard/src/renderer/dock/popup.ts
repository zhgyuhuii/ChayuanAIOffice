// LOCAL(R51): 弹出面板的落位——工具条可停靠四边后，面板不能再钉死在右上角，
// 得跟着打开它的那条工具条走：竖条开在它的侧面，横条开在它的下方，下方不够
// 就翻到上方；始终留在画布内。坐标都是画布内坐标。
import type { CSSProperties } from 'react'

/** mirrors `.popup { width: min(292px, calc(100% - 16px)) }` */
export const POPUP_WIDTH = 292
/** least vertical room before a popup prefers flipping above its anchor */
const DOWN_ROOM = 220

export interface AnchorRect {
  left: number
  top: number
  right: number
  bottom: number
}

export function popupStyle(
  anchor: AnchorRect | null,
  area: { width: number; height: number },
): CSSProperties {
  const width = Math.min(POPUP_WIDTH, area.width - 16)
  if (!anchor) return { top: 64, right: 8 }
  const anchorWidth = anchor.right - anchor.left
  const anchorHeight = anchor.bottom - anchor.top
  // a stacked (vertical) bar opens sideways, a horizontal one opens below
  const tall = anchorHeight > anchorWidth * 1.4
  const clamp = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), Math.max(low, high))
  const top = clamp(anchor.top, 8, area.height - DOWN_ROOM)
  if (tall && area.width - anchor.right >= width + 16)
    return { left: anchor.right + 8, top, maxHeight: area.height - top - 8 }
  if (tall && anchor.left >= width + 16)
    return { right: area.width - anchor.left + 8, top, maxHeight: area.height - top - 8 }
  // a bar on the right half hangs its popup off its right edge
  const alignRight = anchor.left > area.width * 0.55
  const horizontal = alignRight
    ? { right: clamp(area.width - anchor.right, 8, area.width - width - 8) }
    : { left: clamp(anchor.left, 8, area.width - width - 8) }
  if (area.height - anchor.bottom >= DOWN_ROOM)
    return { ...horizontal, top: anchor.bottom + 8, maxHeight: area.height - anchor.bottom - 16 }
  return {
    ...horizontal,
    bottom: area.height - anchor.top + 8,
    maxHeight: Math.max(96, anchor.top - 16),
  }
}
