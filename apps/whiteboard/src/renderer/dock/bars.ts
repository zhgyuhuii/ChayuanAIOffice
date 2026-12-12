// LOCAL(R51): 工具条停靠系统的纯逻辑——四条工具条（绘图/撤销/导航/缩放）可停靠到
// 画布四边、可悬浮、可横竖切换，布局持久化在 localStorage。几何与排序都在这里，
// 不碰 DOM，便于单测；指针手势在 useBarDock.ts。

export type BarId = 'tools' | 'history' | 'navigation' | 'zoom'
export type BarEdge = 'left' | 'right' | 'top' | 'bottom'
export type BarPosition = BarEdge | 'float'

export const BAR_IDS: readonly BarId[] = ['tools', 'history', 'navigation', 'zoom']
export const BAR_EDGES: readonly BarEdge[] = ['left', 'right', 'top', 'bottom']
export const BAR_STORAGE_KEY = 'whiteboard.bars.v1'
/** pointer distance from a workspace edge that arms that lane (same as DockShell) */
export const EDGE_ZONE = 56
/** a grip press must travel this far before the bar leaves its slot */
export const DRAG_THRESHOLD = 4
/** gap between the bars and the workspace border / between two bars */
export const BAR_MARGIN = 8
/** the title pills row is reserved on wide layouts — nothing floats into it */
export const TITLE_ROW = 64

export interface BarPlacement {
  position: BarPosition
  /** leading offset (px) along the docked lane; 'end' pins the bar to the lane's far end */
  offset: number | 'end'
  /** top-left corner in workspace coordinates (float only) */
  x: number
  y: number
  /** stacking axis while floating: vertical = buttons run top-to-bottom */
  vertical: boolean
}
export type BarPlacements = Record<BarId, BarPlacement>

/** live state of the bar being carried: armed lane (null = floating drop), ghost position, projected offset */
export interface BarDrag {
  id: BarId
  edge: BarEdge | null
  /** ghost top-left corner in workspace coordinates */
  x: number
  y: number
  /** stacking axis the ghost is drawn with */
  vertical: boolean
  /** leading offset inside the armed lane */
  offset: number
}

export const DEFAULT_BARS: BarPlacements = {
  tools: { position: 'left', offset: 0, x: 120, y: 120, vertical: true },
  history: { position: 'left', offset: 0, x: 120, y: 560, vertical: true },
  navigation: { position: 'top', offset: 'end', x: 240, y: 120, vertical: false },
  zoom: { position: 'bottom', offset: 'end', x: 400, y: 400, vertical: false },
}

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

function readPlacement(raw: unknown, fallback: BarPlacement): BarPlacement {
  if (!raw || typeof raw !== 'object') return fallback
  const source = raw as Record<string, unknown>
  const position = source.position
  return {
    position:
      position === 'float' || (BAR_EDGES as readonly unknown[]).includes(position)
        ? (position as BarPosition)
        : fallback.position,
    offset:
      source.offset === 'end'
        ? 'end'
        : finite(source.offset) && source.offset >= 0
          ? Math.round(source.offset)
          : fallback.offset,
    x: finite(source.x) ? Math.round(source.x) : fallback.x,
    y: finite(source.y) ? Math.round(source.y) : fallback.y,
    vertical: typeof source.vertical === 'boolean' ? source.vertical : fallback.vertical,
  }
}

/** stored layout, invalid entries falling back per bar; never throws */
export function parseBars(raw: string | null): BarPlacements {
  let parsed: unknown
  try {
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    parsed = null
  }
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_BARS }
  const source = parsed as Record<string, unknown>
  const next = {} as BarPlacements
  for (const id of BAR_IDS) next[id] = readPlacement(source[id], DEFAULT_BARS[id])
  return next
}

export function serializeBars(bars: BarPlacements): string {
  return JSON.stringify(bars)
}

/** stacking axis of a bar resting in `position` */
export function isVertical(
  placement: BarPlacement,
  position: BarPosition = placement.position,
): boolean {
  if (position === 'left' || position === 'right') return true
  if (position === 'top' || position === 'bottom') return false
  return placement.vertical
}

/**
 * Bars of one lane in stacking order: numeric offsets ascending, 'end'-pinned
 * bars last. `drag` names the bar being carried — it always leaves its own
 * lane (the neighbours close the gap), and enters `edge` only when its offset
 * is >= 0, sorted by that projected offset so the drop lands exactly where the
 * preview showed.
 */
export function laneOrder(
  bars: BarPlacements,
  edge: BarEdge,
  drag?: { id: BarId; offset: number },
): BarId[] {
  const entries: Array<{ id: BarId; offset: number | 'end'; rank: number }> = []
  let rank = 0
  for (const id of BAR_IDS) {
    const placement = bars[id]
    if (drag?.id === id) continue
    if (placement.position === edge) entries.push({ id, offset: placement.offset, rank: rank++ })
  }
  // among equal offsets the carried bar leads: dropped at the top, it pushes the rest down
  if (drag && drag.offset >= 0) entries.push({ id: drag.id, offset: drag.offset, rank: -1 })
  return entries
    .sort((a, b) => sortKey(a.offset) - sortKey(b.offset) || a.rank - b.rank)
    .map((entry) => entry.id)
}

function sortKey(offset: number | 'end'): number {
  return offset === 'end' ? Infinity : offset
}

/** nearest workspace edge within EDGE_ZONE of the pointer; null = keep floating */
export function edgeAt(
  point: { x: number; y: number },
  area: { width: number; height: number },
  zone = EDGE_ZONE,
): BarEdge | null {
  const candidates: Array<[BarEdge, number]> = [
    ['left', point.x],
    ['right', area.width - point.x],
    ['top', point.y],
    ['bottom', area.height - point.y],
  ]
  const armed = candidates.filter(([, distance]) => distance < zone)
  if (!armed.length) return null
  return armed.sort((a, b) => a[1] - b[1])[0][0]
}

/** leading offset that keeps the grabbed spot of the bar under the pointer */
export function laneOffset(
  pointerAlong: number,
  laneStart: number,
  fraction: number,
  length: number,
): number {
  const grabbed = Math.min(Math.max(fraction, 0), 1) * length
  return Math.max(0, Math.round(pointerAlong - laneStart - grabbed))
}

/** keep a floating bar whole inside the workspace */
export function clampFloat(
  x: number,
  y: number,
  width: number,
  height: number,
  area: { width: number; height: number },
  topInset = BAR_MARGIN,
): { x: number; y: number } {
  const maxX = area.width - width - BAR_MARGIN
  const maxY = area.height - height - BAR_MARGIN
  return {
    x: Math.round(Math.min(Math.max(x, BAR_MARGIN), Math.max(BAR_MARGIN, maxX))),
    y: Math.round(Math.min(Math.max(y, topInset), Math.max(topInset, maxY))),
  }
}

/** rectangle shaped like geometry's Box (structural, so dock stays DOM-free) */
export interface RectLike {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The largest rectangle of `area` not covered by an obstacle (a floating AI
 * panel over the workspace) — AI-generated content is fitted into it so the
 * panel never hides what it just created. Falls back to the whole area when no
 * side offers at least 160px.
 */
export function freeArea(area: RectLike, obstacle: RectLike | null): RectLike {
  if (!obstacle) return area
  const right = area.x + area.width
  const bottom = area.y + area.height
  const candidates: RectLike[] = [
    { x: area.x, y: area.y, width: area.width, height: obstacle.y - area.y }, // above
    {
      x: area.x,
      y: obstacle.y + obstacle.height,
      width: area.width,
      height: bottom - obstacle.y - obstacle.height,
    }, // below
    { x: area.x, y: area.y, width: obstacle.x - area.x, height: area.height }, // left
    {
      x: obstacle.x + obstacle.width,
      y: area.y,
      width: right - obstacle.x - obstacle.width,
      height: area.height,
    }, // right
  ].filter((rect) => rect.width >= 160 && rect.height >= 160)
  if (!candidates.length) return area
  const size = (rect: RectLike) => rect.width * rect.height
  return candidates.reduce((best, rect) => (size(rect) > size(best) ? rect : best))
}
