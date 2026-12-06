/**
 * chaMind · XMind content.json schema (byte-fidelity passthrough)
 *
 * Mirrors the modern XMind ZEN/2020+ archive format. Unknown fields written by
 * the official client (theme/style/extensions/…) are preserved verbatim through
 * the index signatures so an open→save round trip loses nothing.
 */

/** closed child-index range bound to summaries/boundaries, e.g. `"(0,2)"` */
export type TopicRange = `(${number},${number})`

export interface XMindSummaryRef {
  id: string
  range: TopicRange
  /** id of the entity topic living in the parent's children.summary */
  topicId: string
  style?: Record<string, unknown>
  [passthrough: string]: unknown
}

export interface XMindBoundary {
  id: string
  range: TopicRange
  title?: string
  style?: Record<string, unknown>
  [passthrough: string]: unknown
}

export interface XMindRelationship {
  id: string
  title?: string
  end1Id: string
  end2Id: string
  /** bezier control points, offsets relative to each endpoint center */
  controlPoints?: {
    '0'?: { x: number; y: number }
    '1'?: { x: number; y: number }
  }
  style?: Record<string, unknown>
  [passthrough: string]: unknown
}

export interface XMindTopicPosition {
  x: number
  y: number
}

export interface XMindTopic {
  id: string
  class?: 'topic'
  title: string
  /** structure override: this subtree switches layout (XMind mixed-structure principle) */
  structureClass?: string
  /** `'folded'` = children collapsed */
  branch?: 'folded'
  /** free position for detached topics, relative to the root */
  position?: XMindTopicPosition
  labels?: string[]
  markers?: Array<{ markerId: string }>
  notes?: {
    plain?: { content: string }
    realHTML?: { content: string }
    [passthrough: string]: unknown
  }
  href?: string
  /** chaMind 扩展：任务复选框（正版 XMind 的 task 字段形态未公开，沿用自有字段） */
  todo?: { enabled: boolean; checked: boolean }
  /** 内嵌图片（XMind 标准字段：src = `xap:resources/<id>`，指向归档内 `resources/<id>` 成员） */
  image?: {
    src: string
    width?: number
    height?: number
    align?: 'top' | 'bottom' | 'left' | 'right'
  }
  children?: {
    attached?: XMindTopic[]
    /** free-floating topics (root only) */
    detached?: XMindTopic[]
    /** summary entities, bound from summaries[].topicId */
    summary?: XMindTopic[]
    /** 气泡标注（正版的真实形态：挂在被标注主题上的 callout 子主题；theme.calloutTopic 角色给它样式） */
    callout?: XMindTopic[]
  }
  summaries?: XMindSummaryRef[]
  boundaries?: XMindBoundary[]
  extensions?: Array<{ provider: string; content: unknown }>
  style?: Record<string, unknown>
  [passthrough: string]: unknown
}

export interface XMindSheet {
  id: string
  class?: 'sheet'
  title: string
  rootTopic: XMindTopic
  relationships?: XMindRelationship[]
  theme?: Record<string, unknown>
  style?: Record<string, unknown>
  [passthrough: string]: unknown
}

// ---- range helpers ------------------------------------------------------

export function parseRange(range: TopicRange | string): [number, number] {
  const m = /^\((\d+),(\d+)\)$/.exec(range)
  if (!m) return [-1, -2]
  return [Number(m[1]), Number(m[2])]
}

/**
 * `range: "master"`：覆盖该主题的全部子主题。只有 1205/7.md 提到这个取值、没有一手样本——按语义兼容：
 * 布局当「全部子主题」画，结构编辑（插入 / 删除 / 排序）时不改写它（全量范围在增删后仍是全量）。
 */
export function isMasterRange(range: TopicRange | string | undefined): boolean {
  return range === 'master'
}

export function formatRange(start: number, end: number): TopicRange {
  return `(${start},${end})` as TopicRange
}

/** Parse a range safely against the current child count; null = stale range. */
export function resolveRange(range: TopicRange | string | undefined, childCount: number): [number, number] | null {
  if (!range) return null
  if (isMasterRange(range)) return childCount > 0 ? [0, childCount - 1] : null
  const [a, b] = parseRange(range)
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < a) return null
  if (a >= childCount) return null
  return [a, Math.min(b, childCount - 1)]
}
