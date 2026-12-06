// src/renderer/components/mind-glyphs.tsx
// 导图命令的线形图标（24 格 / 1.5px 描边，随 size 缩放）：与 docs 图标库同一视觉口径，
// 只画思维导图特有的字形（主题/子主题/联系/概要/外框/结构…）。
import type { ReactElement, ReactNode } from 'react'

const STROKE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/** 恒定描边：按渲染尺寸换算 24 格内的线宽，小尺寸不糊成面 */
function glyph(size: number, children: ReactNode): ReactElement {
  const painted = size >= 20 ? 1.5 : size >= 13 ? 1.25 : 1.1
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...STROKE} strokeWidth={(painted * 24) / size} aria-hidden>
      {children}
    </svg>
  )
}

type P = { size?: number }
const mk =
  (children: ReactNode) =>
  ({ size = 20 }: P = {}): ReactElement =>
    glyph(size, children)

/** 主题（同级）：实卡 + 虚线卡 */
export const SiblingGlyph = mk(
  <>
    <rect x="4" y="4" width="16" height="6" rx="2" />
    <rect x="4" y="14" width="16" height="6" rx="2" strokeDasharray="2 2" />
  </>,
)
/** 子主题：左父右两子 */
export const ChildGlyph = mk(
  <>
    <rect x="3" y="9" width="7" height="7" rx="1.5" />
    <path d="M10 12.5h4" />
    <rect x="14" y="5" width="7" height="5" rx="1.5" />
    <rect x="14" y="14" width="7" height="5" rx="1.5" />
  </>,
)
/** 自由主题：悬浮卡 + 虚线牵引 */
export const FreeGlyph = mk(
  <>
    <rect x="9" y="9" width="9" height="7" rx="2" />
    <path d="M13 9V5.5" strokeDasharray="2 2" />
    <circle cx="13" cy="4" r="1.2" />
  </>,
)
/** 联系线 */
export const RelGlyph = mk(
  <>
    <circle cx="5" cy="18" r="2.2" />
    <circle cx="19" cy="6" r="2.2" />
    <path d="M6.5 16.5C10 13 14 11 17.5 7.5" strokeDasharray="3 2.4" />
  </>,
)
/** 概要：大括号 */
export const SummaryGlyph = mk(
  <path d="M6 4v6a3 3 0 0 0 3 3 3 3 0 0 1 3 3v2a3 3 0 0 0 3 3 3 3 0 0 0 3-3v-2" />,
)
/** 外框：虚线框 + 勾 */
export const BoundaryGlyph = mk(
  <>
    <rect x="3.5" y="5" width="17" height="14" rx="3" strokeDasharray="3.6 2.6" />
    <path d="M8 13.5l2.5 2.5L16 10" />
  </>,
)
/** 标记：星 */
export const StarGlyph = mk(
  <path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.5l6.3-.8z" />,
)
/** 结构：根 + 左右分支 */
export const StructGlyph = mk(
  <>
    <rect x="9" y="3" width="7" height="5" rx="1.5" />
    <rect x="3" y="16" width="6" height="5" rx="1.5" />
    <rect x="15" y="16" width="6" height="5" rx="1.5" />
    <path d="M12.5 8v3M12.5 11H6v5M12.5 11h6v5" />
  </>,
)
/** 格式：滑杆 */
export const FormatGlyph = mk(
  <>
    <path d="M5 7h14M5 12h14M5 17h14" />
    <circle cx="9" cy="7" r="1.8" fill="var(--surface, #fff)" />
    <circle cx="15" cy="12" r="1.8" fill="var(--surface, #fff)" />
    <circle cx="8" cy="17" r="1.8" fill="var(--surface, #fff)" />
  </>,
)
/** 适应画布：四角 + 圆心 */
export const FitGlyph = mk(
  <>
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    <circle cx="12" cy="12" r="2.2" />
  </>,
)
/** 导图视图：中心放射 */
export const MindMapGlyph = mk(
  <>
    <circle cx="12" cy="12" r="2.6" />
    <circle cx="4.5" cy="6" r="1.8" />
    <circle cx="4.5" cy="18" r="1.8" />
    <circle cx="19.5" cy="6" r="1.8" />
    <circle cx="19.5" cy="18" r="1.8" />
    <path d="M9.8 10.4L6.2 7.2M9.8 13.6l-3.6 3.2M14.2 10.4l3.6-3.2M14.2 13.6l3.6 3.2" />
  </>,
)
/** 大纲视图：缩进行 */
export const OutlineGlyph = mk(
  <>
    <path d="M4 6h16M4 12h10M8 18h12" />
    <circle cx="20" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </>,
)
/** ZEN：莲花座 */
export const ZenGlyph = mk(
  <>
    <path d="M12 5c1.8 2.2 2.6 4.2 2.6 6.2A2.6 2.6 0 0 1 12 13.8a2.6 2.6 0 0 1-2.6-2.6C9.4 9.2 10.2 7.2 12 5z" />
    <path d="M4.5 12.5c2.6.2 4.6 1.3 6 3.3M19.5 12.5c-2.6.2-4.6 1.3-6 3.3" />
    <path d="M4 16.5c2.4 2 5 3 8 3s5.6-1 8-3" />
  </>,
)
