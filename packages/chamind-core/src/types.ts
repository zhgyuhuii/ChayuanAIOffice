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
  }
  href?: string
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

export function parseRange(range: TopicRange): [number, number] {
  const m = /^\((\d+),(\d+)\)$/.exec(range)
  if (!m) return [-1, -2]
  return [Number(m[1]), Number(m[2])]
}

export function formatRange(start: number, end: number): TopicRange {
  return `(${start},${end})` as TopicRange
}

/** Parse a range safely against the current child count; null = stale range. */
export function resolveRange(range: TopicRange | undefined, childCount: number): [number, number] | null {
  if (!range) return null
  const [a, b] = parseRange(range)
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < a) return null
  if (a >= childCount) return null
  return [a, Math.min(b, childCount - 1)]
}
