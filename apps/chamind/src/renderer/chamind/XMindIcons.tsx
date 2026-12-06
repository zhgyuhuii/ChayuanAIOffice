// src/renderer/chamind/XMindIcons.tsx
import React from 'react'

export interface IconProps {
  size?: number
  color?: string
  strokeWidth?: number
  className?: string
}

const SvgWrap: React.FC<React.PropsWithChildren<IconProps & { viewBox?: string }>> = ({
  size = 18,
  color = 'currentColor',
  strokeWidth = 1.6,
  viewBox = '0 0 20 20',
  className,
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox={viewBox}
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ flexShrink: 0, display: 'block' }}
  >
    {children}
  </svg>
)

/* ==================== 1. 顶部工具栏与通用操作图标 (XMind 1:1 对应) ==================== */
export const XmIcon = {
  Menu: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
    </SvgWrap>
  ),
  Undo: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M6.5 6.5H12a4.5 4.5 0 1 1 0 9H8" />
      <path d="M9 3.8 6 6.5l3 2.7" />
    </SvgWrap>
  ),
  Redo: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M13.5 6.5H8a4.5 4.5 0 1 0 0 9h4" />
      <path d="M11 3.8 14 6.5l-3 2.7" />
    </SvgWrap>
  ),
  /** 同级主题 Topic */
  Topic: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="6" y="3" width="10.5" height="5.2" rx="1.6" />
      <rect x="6" y="11.8" width="10.5" height="5.2" rx="1.6" stroke="#1A6AFF" fill="rgba(26,106,255,0.12)" />
      <path d="M3.2 5.6v8.8M3.2 5.6H6M3.2 14.4H6" />
    </SvgWrap>
  ),
  /** 子主题 Subtopic */
  Subtopic: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="2.5" y="7.2" width="6.5" height="5.6" rx="1.5" />
      <rect x="11.5" y="4" width="6" height="4.4" rx="1.2" />
      <rect x="11.5" y="11.6" width="6" height="4.4" rx="1.2" stroke="#1A6AFF" fill="rgba(26,106,255,0.12)" />
      <path d="M9 10h1.2M10.2 6.2v7.6M10.2 6.2h1.3M10.2 13.8h1.3" />
    </SvgWrap>
  ),
  /** 自由主题 Floating Topic */
  Floating: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3.5" y="5.5" width="13" height="9" rx="2.4" strokeDasharray="2.5 2" />
      <path d="M10 8v4M8 10h4" />
    </SvgWrap>
  ),
  /** 联系线 Relationship */
  Relationship: (p: IconProps) => (
    <SvgWrap {...p}>
      <circle cx="4.2" cy="14.5" r="1.8" />
      <circle cx="15.8" cy="5.5" r="1.8" />
      <path d="M5.5 13C7 7 12.5 6 14 5.8" strokeDasharray="2.2 2" />
      <path d="M12.2 4.3 14.3 5.7l-1.5 2" />
    </SvgWrap>
  ),
  /** 概要 Summary */
  Summary: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M3.5 5.5h5M3.5 10h5M3.5 14.5h5" />
      <path d="M10.5 4.5c1.6 0 1.8 1.2 1.8 2.8v1.2c0 .9.6 1.5 1.7 1.5-1.1 0-1.7.6-1.7 1.5v1.2c0 1.6-.2 2.8-1.8 2.8" />
      <rect x="14.5" y="8.2" width="3.2" height="3.6" rx="1" />
    </SvgWrap>
  ),
  /** 外框 Boundary */
  Boundary: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3" y="4" width="14" height="12" rx="3" strokeDasharray="2.8 2.2" fill="rgba(26,106,255,0.06)" />
      <rect x="6" y="7.5" width="8" height="5" rx="1.2" />
    </SvgWrap>
  ),
  /** 标记 Marker */
  Marker: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="m10 3.2 2.05 4.15 4.58.67-3.31 3.23.78 4.56L10 13.66l-4.1 2.15.78-4.56-3.31-3.23 4.58-.67L10 3.2Z" />
    </SvgWrap>
  ),
  /** 贴纸 Sticker */
  Sticker: (p: IconProps) => (
    <SvgWrap {...p}>
      <circle cx="10" cy="10" r="6.8" />
      <circle cx="7.7" cy="8.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12.3" cy="8.5" r="0.9" fill="currentColor" stroke="none" />
      <path d="M7.3 12c.7 1.1 1.6 1.6 2.7 1.6s2-.5 2.7-1.6" />
    </SvgWrap>
  ),
  /** 插入 Insert */
  Insert: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3.5" y="3.5" width="13" height="13" rx="3" />
      <path d="M10 6.8v6.4M6.8 10h6.4" />
    </SvgWrap>
  ),
  /** 标注气泡 Callout */
  Callout: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M4 4.5h12a1.8 1.8 0 0 1 1.8 1.8v6a1.8 1.8 0 0 1-1.8 1.8H9.5l-3.2 2.6v-2.6H4a1.8 1.8 0 0 1-1.8-1.8v-6A1.8 1.8 0 0 1 4 4.5Z" />
    </SvgWrap>
  ),
  /** 笔记 Note */
  Note: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="4" y="3.2" width="12" height="13.6" rx="2" />
      <path d="M7 7.2h6M7 10.2h6M7 13.2h3.8" />
    </SvgWrap>
  ),
  /** 标签 Label */
  Label: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M3.5 10.2V4.8a1.3 1.3 0 0 1 1.3-1.3h5.4l6.3 6.3a1.4 1.4 0 0 1 0 2l-4.7 4.7a1.4 1.4 0 0 1-2 0l-6.3-6.3Z" />
      <circle cx="7.2" cy="7.2" r="1.1" fill="currentColor" stroke="none" />
    </SvgWrap>
  ),
  /** 超链接 Link */
  Link: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M8.5 11.5 11.5 8.5" />
      <path d="M7 13l-1.3 1.3a2.8 2.8 0 0 1-4-4L3 9M13 7l1.3-1.3a2.8 2.8 0 0 1 4 4L17 11" />
      <path d="M6.2 13.8a3 3 0 0 1 0-4.2l1.4-1.4M13.8 6.2a3 3 0 0 1 0 4.2l-1.4 1.4" />
    </SvgWrap>
  ),
  /** 待办 Todo */
  Todo: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3.5" y="3.5" width="13" height="13" rx="2.8" />
      <path d="m6.8 10.2 2.2 2.2 4.4-4.6" />
    </SvgWrap>
  ),
  /** 图片 Image */
  Image: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3.2" y="4" width="13.6" height="12" rx="2" />
      <circle cx="7.3" cy="7.8" r="1.2" />
      <path d="m4.2 14.5 4.2-4.2 3 3 2.2-2.2 2.6 3.4" />
    </SvgWrap>
  ),
  /** 搜索 Search */
  Search: (p: IconProps) => (
    <SvgWrap {...p}>
      <circle cx="9.2" cy="9.2" r="5.4" />
      <path d="m13.2 13.2 3.4 3.4" />
    </SvgWrap>
  ),
  /** ZEN 专注 */
  Zen: (p: IconProps) => (
    <SvgWrap {...p}>
      <circle cx="10" cy="10" r="6.8" />
      <circle cx="10" cy="10" r="2.6" />
    </SvgWrap>
  ),
  /** 演说 Pitch */
  Pitch: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3" y="4.2" width="14" height="11.6" rx="2.2" />
      <path d="m8.6 7.6 4.2 2.4-4.2 2.4V7.6Z" fill="currentColor" stroke="none" />
    </SvgWrap>
  ),
  /** 格式面板开关 Format */
  Format: (p: IconProps) => (
    <SvgWrap {...p}>
      <rect x="3" y="3.5" width="14" height="13" rx="2.2" />
      <path d="M12.2 3.5v13" />
      <path d="M5.5 7.5h4.2M5.5 10.5h4.2" />
    </SvgWrap>
  ),
  /** 适应画布 Fit */
  Fit: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M3.5 7V4.5A1 1 0 0 1 4.5 3.5H7M13 3.5h2.5a1 1 0 0 1 1 1V7M16.5 13v2.5a1 1 0 0 1-1 1H13M7 16.5H4.5a1 1 0 0 1-1-1V13" />
      <circle cx="10" cy="10" r="2" />
    </SvgWrap>
  ),
  Export: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M10 3.5v9M6.8 6.5 10 3.3l3.2 3.2" />
      <path d="M4 12.5v2.8a1.2 1.2 0 0 0 1.2 1.2h9.6a1.2 1.2 0 0 0 1.2-1.2v-2.8" />
    </SvgWrap>
  ),
  Plus: (p: IconProps) => (
    <SvgWrap {...p}>
      <path d="M10 4.2v11.6M4.2 10h11.6" />
    </SvgWrap>
  ),
  ChevronDown: (p: IconProps) => (
    <SvgWrap {...p} size={p.size ?? 12}>
      <path d="m5.5 7.8 4.5 4.5 4.5-4.5" />
    </SvgWrap>
  ),
}

/* ==================== 2. 12 种节点形状图标 (Inspector Shape Grid) ==================== */
export const ShapeGlyph: React.FC<{ shape: string; size?: number }> = ({ shape, size = 18 }) => {
  switch (shape) {
    case 'roundedRect':
      return <SvgWrap size={size}><rect x="2.5" y="5" width="15" height="10" rx="2.8" /></SvgWrap>
    case 'rect':
      return <SvgWrap size={size}><rect x="2.5" y="5" width="15" height="10" rx="0.5" /></SvgWrap>
    case 'capsule':
      return <SvgWrap size={size}><rect x="2.5" y="5" width="15" height="10" rx="5" /></SvgWrap>
    case 'underline':
      return (
        <SvgWrap size={size}>
          <path d="M6 8.5h8" strokeWidth={1.3} opacity={0.55} />
          <path d="M2.5 14h15" strokeWidth={2} />
        </SvgWrap>
      )
    case 'ellipse':
      return <SvgWrap size={size}><ellipse cx="10" cy="10" rx="7.5" ry="5" /></SvgWrap>
    case 'circle':
      return <SvgWrap size={size}><circle cx="10" cy="10" r="6" /></SvgWrap>
    case 'diamond':
      return <SvgWrap size={size}><path d="M10 3.5 17.5 10 10 16.5 2.5 10Z" /></SvgWrap>
    case 'parallelogram':
      return <SvgWrap size={size}><path d="M5.2 5h12.3l-2.7 10H2.5Z" /></SvgWrap>
    case 'hexagon':
      return <SvgWrap size={size}><path d="M5.5 4.8h9L18 10l-3.5 5.2h-9L2 10Z" /></SvgWrap>
    case 'cloud':
      return (
        <SvgWrap size={size}>
          <path d="M6.2 14.5h8a3.2 3.2 0 0 0 .5-6.3A4.2 4.2 0 0 0 6.6 7a3.4 3.4 0 0 0-.4 7.5Z" />
        </SvgWrap>
      )
    case 'callout':
      return (
        <SvgWrap size={size}>
          <path d="M3.5 4.5h13a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H9l-3 2.5v-2.5H3.5A1.5 1.5 0 0 1 2 12V6a1.5 1.5 0 0 1 1.5-1.5Z" />
        </SvgWrap>
      )
    default:
      return (
        <SvgWrap size={size}>
          <path d="M5 6h10M5 10h10M5 14h6" strokeDasharray="2 2" />
        </SvgWrap>
      )
    // LOCAL(2026-12-04, 4.md 收割 08)：新增 7 形状 glyph
    case 'octagon':
      return (
        <SvgWrap size={size}>
          <path d="M6.5 3.5h7l3.5 3.5v6l-3.5 3.5h-7L3 13V7Z" />
        </SvgWrap>
      )
    case 'doubleUnderline':
      return (
        <SvgWrap size={size}>
          <path d="M4 12h12M4 15h12" strokeWidth="2" />
        </SvgWrap>
      )
    case 'squareBracket':
      return (
        <SvgWrap size={size}>
          <path d="M7 4H4.5v12H7M13 4h2.5v12H13" />
        </SvgWrap>
      )
    case 'roundBracket':
      return (
        <SvgWrap size={size}>
          <path d="M8 4C6 7 6 13 8 16M12 4c2 3 2 9 0 12" />
        </SvgWrap>
      )
    case 'arrowRight':
      return (
        <SvgWrap size={size}>
          <path d="M4 7h9l4 3-4 3H4Z" />
        </SvgWrap>
      )
    case 'fishhead':
      return (
        <SvgWrap size={size}>
          <path d="M4 5c4.5 0 9 2.5 12 5-3 2.5-7.5 5-12 5 1.5-3.5 1.5-6.5 0-10Z" />
        </SvgWrap>
      )
    case 'none':
      return (
        <SvgWrap size={size}>
          <path d="M5 6h10M5 10h10M5 14h10" strokeOpacity="0.35" />
        </SvgWrap>
      )
  }
}

/* ==================== 3. 5 种分支连线曲率图标 ==================== */
export const BranchLineGlyph: React.FC<{ style: string; size?: number }> = ({ style, size = 20 }) => {
  switch (style) {
    case 'curve':
      return <SvgWrap size={size}><path d="M3 15C8.5 15 10.5 5 17 5" /></SvgWrap>
    case 'roundedElbow':
      return <SvgWrap size={size}><path d="M3 15h4.5a2.5 2.5 0 0 0 2.5-2.5v-5A2.5 2.5 0 0 1 12.5 5H17" /></SvgWrap>
    case 'elbow':
      return <SvgWrap size={size}><path d="M3 15h7V5h7" /></SvgWrap>
    case 'straight':
      return <SvgWrap size={size}><path d="M3 15 17 5" /></SvgWrap>
    default:
      return <SvgWrap size={size}><path d="M3 15Q7 5 17 5" /></SvgWrap>
  }
}

/* ==================== 4. 19 种导图骨架微缩矢量预览图 ==================== */
export const StructureMiniSvg: React.FC<{ structureId: string; width?: number; height?: number }> = ({
  structureId,
  width = 48,
  height = 32,
}) => {
  const cMain = '#1A6AFF'
  const cSub = '#64748B'
  if (structureId.includes('fishbone')) {
    const flip = structureId.includes('rightHeaded')
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <g transform={flip ? 'scale(-1,1) translate(-48,0)' : undefined}>
          <path d="M7 16 14 11v10L7 16Z" fill={cMain} />
          <path d="M14 16h28M22 8l5 8M33 8l5 8M22 24l5-8M33 24l5-8" stroke={cSub} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </svg>
    )
  }
  if (structureId.includes('org-chart')) {
    const up = structureId.includes('.up')
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <g transform={up ? 'scale(1,-1) translate(0,-32)' : undefined}>
          <rect x="17" y="4" width="14" height="6" rx="1.8" fill={cMain} />
          <path d="M24 10v5M10 15h28M10 15v5M24 15v5M38 15v5" stroke={cSub} strokeWidth="1.4" />
          <rect x="5" y="20" width="10" height="5" rx="1.2" stroke={cSub} strokeWidth="1.3" />
          <rect x="19" y="20" width="10" height="5" rx="1.2" stroke={cSub} strokeWidth="1.3" />
          <rect x="33" y="20" width="10" height="5" rx="1.2" stroke={cSub} strokeWidth="1.3" />
        </g>
      </svg>
    )
  }
  if (structureId.includes('brace')) {
    const left = structureId.includes('.left')
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <g transform={left ? 'scale(-1,1) translate(-48,0)' : undefined}>
          <rect x="5" y="12.5" width="13" height="7" rx="1.8" fill={cMain} />
          <path d="M21 7c2.5 0 2.5 2 2.5 5.5 0 2 1 3.5 2.5 3.5-1.5 0-2.5 1.5-2.5 3.5 0 3.5 0 5.5-2.5 5.5" stroke={cSub} strokeWidth="1.5" />
          <path d="M28 8h13M28 16h13M28 24h13" stroke={cSub} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </svg>
    )
  }
  if (structureId.includes('timeline')) {
    const vert = structureId.includes('vertical')
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        {vert ? (
          <>
            <rect x="18" y="3" width="12" height="5" rx="1.5" fill={cMain} />
            <path d="M24 8v21" stroke={cSub} strokeWidth="1.5" />
            <circle cx="24" cy="14" r="2" fill={cMain} />
            <circle cx="24" cy="22" r="2" fill="#18B663" />
            <path d="M27 14h12M9 22h12" stroke={cSub} strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <rect x="4" y="13" width="10" height="6" rx="1.5" fill={cMain} />
            <path d="M14 16h30" stroke={cSub} strokeWidth="1.5" />
            <circle cx="23" cy="16" r="2" fill="#FA4B42" />
            <circle cx="33" cy="16" r="2" fill="#18B663" />
            <path d="M23 14V8h8M33 18v6h8" stroke={cSub} strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
      </svg>
    )
  }
  if (structureId.includes('treetable') || structureId.includes('spreadsheet')) {
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <rect x="5" y="4" width="38" height="24" rx="2" stroke={cSub} strokeWidth="1.3" />
        <rect x="5" y="4" width="38" height="6.5" rx="1.5" fill={cMain} />
        <path d="M19 10.5V28M5 16.5h38M5 22.5h38" stroke={cSub} strokeWidth="1.1" />
      </svg>
    )
  }
  if (structureId.includes('tree.')) {
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <rect x="8" y="4" width="14" height="5.5" rx="1.5" fill={cMain} />
        <path d="M13 9.5v16M13 15h10M13 21h10M13 25.5h10" stroke={cSub} strokeWidth="1.5" strokeLinecap="round" />
        <rect x="23" y="13" width="14" height="4" rx="1" stroke={cSub} strokeWidth="1.2" />
        <rect x="23" y="19" width="14" height="4" rx="1" stroke={cSub} strokeWidth="1.2" />
      </svg>
    )
  }
  if (structureId.includes('logic')) {
    const left = structureId.includes('.left')
    return (
      <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
        <g transform={left ? 'scale(-1,1) translate(-48,0)' : undefined}>
          <rect x="5" y="12.5" width="13" height="7" rx="1.8" fill={cMain} />
          <path d="M18 16c5 0 5-8 10-8h13M18 16h23M18 16c5 0 5 8 10 8h13" stroke={cSub} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </svg>
    )
  }
  // Default balanced / clockwise mind map
  return (
    <svg width={width} height={height} viewBox="0 0 48 32" fill="none">
      <path d="M18 16C14 16 13 8 6 8M18 16c-4 0-5 8-12 8" stroke="#FA4B42" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M30 16c4 0 5-8 12-8M30 16c4 0 5 8 12 8" stroke="#18B663" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="16.5" y="12" width="15" height="8" rx="2.2" fill={cMain} />
    </svg>
  )
}

/* ==================== 5. 24 枚正版风格矢量贴纸库 (Stickers) ==================== */
export interface StickerDef {
  id: string
  category: 'status' | 'office' | 'idea'
  bg: string
  accent: string
  /** 24x24 坐标系下的矢量路径，既可用于 React SVG 也可用于 @antv/g Path */
  svgPath: string
  badgeText?: string
}

export const STICKER_CATALOG: StickerDef[] = [
  { id: 'stk-idea', category: 'idea', bg: '#FEF3C7', accent: '#D97706', svgPath: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.1.8 1.9v.5h6v-.5c0-.8.2-1.4.8-1.9A6 6 0 0 0 12 3Z' },
  { id: 'stk-rocket', category: 'idea', bg: '#DBEAFE', accent: '#2563EB', svgPath: 'M4.5 16.5c-1.5 1.3-2 4.5-2 4.5s3.2-.5 4.5-2l1.8-1.8-2.5-2.5-1.8 1.8ZM14.5 4C18 4 20 6 20 9.5c0 3-2.5 6.2-6 8.5L6 10c2.3-3.5 5.5-6 8.5-6Z' },
  { id: 'stk-target', category: 'office', bg: '#FEE2E2', accent: '#DC2626', svgPath: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M21 3l-7.5 7.5' },
  { id: 'stk-trophy', category: 'status', bg: '#FEF9C3', accent: '#CA8A04', svgPath: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8' },
  { id: 'stk-fire', category: 'status', bg: '#FFEDD5', accent: '#EA580C', svgPath: 'M12 3c1.5 3.5 5 5.2 5 10a5 5 0 0 1-10 0c0-2.6 1.4-4.6 2.5-5.6.2 1.8 1.2 2.6 2.5 2.6-.5-2.2-.2-4.8 0-7Z' },
  { id: 'stk-shield', category: 'office', bg: '#DCFCE7', accent: '#16A34A', svgPath: 'M12 3 5 6v5.5C5 16.2 8 19.8 12 21c4-1.2 7-4.8 7-9.5V6l-7-3Zm-2.5 9 1.8 1.8 3.6-3.6' },
  { id: 'stk-warn', category: 'status', bg: '#FEE2E2', accent: '#E11D48', svgPath: 'M12 4 3 19.5h18L12 4Zm0 5.5v4.5m0 3h.01' },
  { id: 'stk-check-stamp', category: 'status', bg: '#D1FAE5', accent: '#059669', svgPath: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3.5 9.2 2.4 2.4 4.8-4.8', badgeText: 'OK' },
  { id: 'stk-wip', category: 'status', bg: '#E0E7FF', accent: '#4F46E5', svgPath: 'M12 4v4m0 8v4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8M4 12h4m8 0h4', badgeText: 'WIP' },
  { id: 'stk-clock', category: 'office', bg: '#F1F5F9', accent: '#0F172A', svgPath: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4v4l2.8 1.8' },
  { id: 'stk-calendar', category: 'office', bg: '#E0F2FE', accent: '#0284C7', svgPath: 'M4 6h16v14H4V6Zm0 4h16M8 3v4M16 3v4' },
  { id: 'stk-chart', category: 'office', bg: '#ECFDF5', accent: '#10B981', svgPath: 'M4 19h16M5 15l4.5-4.5 3.2 3.2L19 7.5M15 7.5h4v4' },
  { id: 'stk-bug', category: 'status', bg: '#FFE4E6', accent: '#BE123C', svgPath: 'M9 8V6.5a3 3 0 0 1 6 0V8m-7 0h8v6a4 4 0 0 1-8 0V8ZM4 10h4m8 0h4M4 14h4m8 0h4' },
  { id: 'stk-code', category: 'office', bg: '#F3E8FF', accent: '#7C3AED', svgPath: 'm8 8-4 4 4 4m8-8 4 4-4 4m-2-10-4 12' },
  { id: 'stk-book', category: 'idea', bg: '#FEF3C7', accent: '#B45309', svgPath: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Zm0 13A2.5 2.5 0 0 1 6.5 16H19' },
  { id: 'stk-megaphone', category: 'office', bg: '#FCE7F3', accent: '#DB2777', svgPath: 'm3 11 14-5v12L3 13v-2Zm3 2.5 1.5 5.5h2.5L8.8 14' },
  { id: 'stk-diamond', category: 'idea', bg: '#ECFEFF', accent: '#0891B2', svgPath: 'M6 4h12l3 5-9 11L3 9l3-5Zm-3 5h18' },
  { id: 'stk-compass', category: 'idea', bg: '#EEF2FF', accent: '#4338CA', svgPath: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.8 5.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z' },
  { id: 'stk-users', category: 'office', bg: '#E0F2FE', accent: '#0369A1', svgPath: 'M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 9v-1.2A3.8 3.8 0 0 1 7.8 14h2.4a3.8 3.8 0 0 1 3.8 3.8V19M16 7a2.8 2.8 0 0 1 0 5.5M19.5 19v-1a3.5 3.5 0 0 0-2.5-3.4' },
  { id: 'stk-coin', category: 'office', bg: '#FEF9C3', accent: '#A16207', svgPath: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4.5v9m-2.5-6.8c0-1 1.1-1.7 2.5-1.7s2.5.7 2.5 1.7-1 1.5-2.5 1.8-2.5.8-2.5 1.8 1.1 1.7 2.5 1.7 2.5-.7 2.5-1.7' },
  { id: 'stk-heart', category: 'idea', bg: '#FFE4E6', accent: '#E11D48', svgPath: 'M12 19.5 4.8 12.6a4.6 4.6 0 0 1 6.5-6.5L12 6.8l.7-.7a4.6 4.6 0 0 1 6.5 6.5L12 19.5Z' },
  { id: 'stk-crown', category: 'status', bg: '#FEF3C7', accent: '#D97706', svgPath: 'm3.5 17.5 1.5-10 4.5 4 2.5-5.5 2.5 5.5 4.5-4 1.5 10h-17Z' },
  { id: 'stk-puzzle', category: 'idea', bg: '#F3E8FF', accent: '#9333EA', svgPath: 'M5 7h5V5.5a2 2 0 1 1 4 0V7h4v5h-1.5a2 2 0 1 0 0 4H18v4H5V7Z' },
  { id: 'stk-lightning', category: 'status', bg: '#FEF9C3', accent: '#EA580C', svgPath: 'M13 3 5.5 13.5H12L11 21l7.5-10.5H12L13 3Z' },
]

export function findStickerDef(id?: string): StickerDef | undefined {
  if (!id) return undefined
  return STICKER_CATALOG.find((s) => s.id === id)
}

export const StickerThumb: React.FC<{ sticker: StickerDef; size?: number }> = ({ sticker, size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0, display: 'block' }}>
    <rect x="1" y="1" width="26" height="26" rx="7" fill={sticker.bg} stroke={sticker.accent} strokeOpacity={0.28} />
    <g transform="translate(2, 2)">
      <path
        d={sticker.svgPath}
        stroke={sticker.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </svg>
)

