/**
 * chaMind · layout engine (pure geometry, no UI dependency)
 *
 * Two-pass absolute-coordinate layout:
 *   pass 1 — bottom-up subtree sizes (per effective structure)
 *   pass 2 — top-down placement (centers/spreads per structure rule)
 *
 * Output positions every visible topic plus edge anchor paths, boundary
 * boxes, summary braces and structural frames (fishbone spine / timeline
 * axis). The renderer feeds these straight into G6 node/edge data; the SVG
 * exporter renders the same geometry.
 *
 * Coordinates: x grows right, y grows down; node (x,y) is the rect CENTER.
 * Mixed structures: any child may override `structureClass`; its subtree is
 * sized with its own rule and placed into the slot the parent allocates.
 */

import { attachedOf, childCount, isFolded } from '../model/topic'
import { structureOf, type StructureDef } from '../structures'
import { resolveRange } from '../types'
import type { XMindSheet, XMindTopic } from '../types'

// ---- geometry model -----------------------------------------------------

export interface Measure {
  (topic: XMindTopic, level: number): { w: number; h: number }
}

export type EdgeKind = 'curve' | 'elbow' | 'stub' | 'brace' | 'fish'

export interface LaidNode {
  id: string
  topic: XMindTopic
  parentId: string | null
  level: number
  /** center coordinates */
  x: number
  y: number
  w: number
  h: number
  /** mindmap side: +1 right / -1 left */
  side?: -1 | 1
  /** index among the parent's attached children (rainbow color pick) */
  branchIndex: number
  /** effective structure def for this subtree */
  structure: StructureDef
  color: string
  folded: boolean
  hiddenCount: number
  isRoot: boolean
  isDetached: boolean
  isSummary: boolean
}

export interface LaidEdge {
  id: string
  sourceId: string
  targetId: string
  kind: EdgeKind
  /** polyline points from source anchor to target anchor (absolute) */
  points: Array<{ x: number; y: number }>
  color: string
  width: number
  dashed?: boolean
}

export interface LaidBox {
  id: string
  title?: string
  x: number
  y: number
  w: number
  h: number
  color: string
  /** for hit-testing / deletion: the parent topic id + decor id in model */
  parentId: string
  decorId: string
}

export interface LaidSummary {
  /** the entity topic id (children.summary entry) */
  topicId: string
  decorId: string
  /** brace glyph polyline (absolute) */
  bracePoints: Array<{ x: number; y: number }>
  box: { x: number; y: number; w: number; h: number }
  node: { x: number; y: number; w: number; h: number }
  color: string
  parentId: string
}

export interface LaidFrame {
  kind: 'fishbone-spine' | 'timeline-axis'
  points: Array<{ x: number; y: number }>
  color: string
  /** which end carries the fish head */
  headAt: 'first' | 'last'
}

export interface LayoutResult {
  nodes: LaidNode[]
  edges: LaidEdge[]
  boundaries: LaidBox[]
  summaries: LaidSummary[]
  frames: LaidFrame[]
  /** bounding box of everything (for fit-viewport) */
  extent: { minX: number; minY: number; maxX: number; maxY: number }
  rootId: string
}

// ---- style knobs --------------------------------------------------------

const H_GAP = 56
const V_GAP = 12
const ORG_V_GAP = 64
const ORG_H_GAP = 16
const TREE_V_GAP = 8
const TREE_INDENT = 26
const BRACE_W = 22
const FISH_SLANT_X = 56
const FISH_SLANT_Y = 72
const FISH_SPINE_PAD = 56
const TIMELINE_GAP = 200
const TIMELINE_ARM = 72

export const RAINBOW = [
  '#E0533D',
  '#E88A2D',
  '#C7A72B',
  '#7FA62B',
  '#2FA39B',
  '#3D7FE0',
  '#6E5BD6',
  '#B55BC0',
  '#D65B77',
]

export function branchColor(depth: number, index: number): string {
  if (depth === 0) return '#2B7DE9'
  return RAINBOW[index % RAINBOW.length]
}

// ---- engine context -----------------------------------------------------

interface Ctx {
  measure: Measure
  nodes: Map<string, LaidNode>
  edges: LaidEdge[]
  boundaries: LaidBox[]
  summaries: LaidSummary[]
  frames: LaidFrame[]
  /** fishbone/timeline: bone attach point per child id (absolute) */
  attach: Map<string, { x: number; y: number }>
}

function childStructure(topic: XMindTopic, inherit: StructureDef): StructureDef {
  return topic.structureClass ? structureOf(topic.structureClass) : inherit
}

export function layoutSheet(sheet: XMindSheet, measure: Measure): LayoutResult {
  const ctx: Ctx = {
    measure,
    nodes: new Map(),
    edges: [],
    boundaries: [],
    summaries: [],
    frames: [],
    attach: new Map(),
  }
  const root = sheet.rootTopic
  const rootStructure = structureOf(root.structureClass)
  const rootNode = registerNode(ctx, root, null, 0, 0, { x: 0, y: 0 }, rootStructure, branchColor(0, 0), true, false, false)

  if (!isFolded(root)) {
    placeChildren(ctx, root, rootNode)
  }
  collectDecorations(ctx, root)
  collectDetached(ctx, root)
  collectRelationshipFrames(ctx, root, rootStructure)

  const extent = computeExtent(ctx)
  return {
    nodes: [...ctx.nodes.values()],
    edges: ctx.edges,
    boundaries: ctx.boundaries,
    summaries: ctx.summaries,
    frames: ctx.frames,
    extent,
    rootId: root.id,
  }
}

function registerNode(
  ctx: Ctx,
  topic: XMindTopic,
  parentId: string | null,
  level: number,
  branchIndex: number,
  pos: { x: number; y: number },
  structure: StructureDef,
  color: string,
  isRoot: boolean,
  isDetached: boolean,
  isSummary: boolean,
): LaidNode {
  const m = ctx.measure(topic, level)
  const node: LaidNode = {
    id: topic.id,
    topic,
    parentId,
    level,
    x: pos.x,
    y: pos.y,
    w: m.w,
    h: m.h,
    branchIndex,
    structure,
    color,
    folded: isFolded(topic),
    hiddenCount: isFolded(topic) ? childCount(topic) : 0,
    isRoot,
    isDetached,
    isSummary,
  }
  ctx.nodes.set(node.id, node)
  return node
}

// ---- pass 1: subtree sizes ----------------------------------------------

interface Size {
  w: number
  h: number
}

function sizeOf(ctx: Ctx, topic: XMindTopic, structure: StructureDef, level: number): Size {
  const node = ctx.nodes.get(topic.id)
  const self = node ?? { w: ctx.measure(topic, level).w, h: ctx.measure(topic, level).h }
  const children = attachedOf(topic)
  if (isFolded(topic) || children.length === 0) return { w: self.w, h: self.h }

  const childSizes = children.map((c) => {
    const cs = childStructure(c, structure)
    return sizeOf(ctx, c, cs, level + 1)
  })
  switch (structure.kind) {
    case 'orgchart': {
      const w = Math.max(self.w, childSizes.reduce((a, s) => a + s.w, 0) + ORG_H_GAP * (children.length - 1))
      const h = self.h + ORG_V_GAP + Math.max(0, ...childSizes.map((s) => s.h))
      return { w, h }
    }
    case 'tree': {
      const w = self.w + TREE_INDENT + Math.max(0, ...childSizes.map((s) => s.w))
      const h = Math.max(self.h, childSizes.reduce((a, s) => a + s.h, 0) + TREE_V_GAP * (children.length - 1))
      return { w, h }
    }
    case 'fishbone': {
      // spine along x; slanted bones alternate above/below
      const slotsW = childSizes.reduce((a, s) => a + s.w, 0) + FISH_SPINE_PAD * 2
      const w = self.w + slotsW
      const h = Math.max(self.h, 2 * (FISH_SLANT_Y + Math.max(0, ...childSizes.map((s) => s.h))))
      return { w, h }
    }
    case 'timeline': {
      const horizontal = structure.direction !== 'down' && structure.direction !== 'up'
      if (horizontal) {
        const w = self.w + TIMELINE_GAP * children.length + Math.max(0, ...childSizes.map((s) => s.w))
        const h = self.h + TIMELINE_ARM * 2 + 2 * Math.max(0, ...childSizes.map((s) => s.h))
        return { w, h }
      }
      const h = self.h + (Math.max(90, 0) + V_GAP * 2) * children.length + Math.max(0, ...childSizes.map((s) => s.h))
      const w = self.w + TIMELINE_ARM * 2 + 2 * Math.max(0, ...childSizes.map((s) => s.w))
      return { w, h }
    }
    default: {
      // mindmap / logic / brace / unknown: stacked one-side tree
      const w = self.w + H_GAP + Math.max(0, ...childSizes.map((s) => s.w))
      const h = Math.max(self.h, childSizes.reduce((a, s) => a + s.h, 0) + V_GAP * (children.length - 1))
      return { w, h }
    }
  }
}

// ---- pass 2: placement ---------------------------------------------------

/**
 * Place `topic`'s children per its effective structure. The node itself is
 * already positioned; children rects are allocated around it.
 */
function placeChildren(ctx: Ctx, topic: XMindTopic, node: LaidNode): void {
  const children = attachedOf(topic)
  if (node.folded || children.length === 0) return
  const structure = node.structure

  switch (structure.kind) {
    case 'orgchart': {
      const down = structure.direction !== 'up'
      const childSizes = children.map((c) => sizeOf(ctx, c, childStructure(c, structure), node.level + 1))
      const totalW = childSizes.reduce((a, s) => a + s.w, 0) + ORG_H_GAP * (children.length - 1)
      const armY = node.y + (down ? 1 : -1) * (node.h / 2 + ORG_V_GAP)
      let cx = node.x - totalW / 2
      children.forEach((c, i) => {
        const cs = childStructure(c, structure)
        const s = childSizes[i]
        const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
        childNode.x = cx + s.w / 2
        childNode.y = armY + (down ? 1 : -1) * (s.h / 2)
        placeChildren(ctx, c, childNode)
        cx += s.w + ORG_H_GAP
      })
      break
    }
    case 'tree': {
      const side = structure.direction === 'left' ? -1 : 1
      const childSizes = children.map((c) => sizeOf(ctx, c, childStructure(c, structure), node.level + 1))
      const totalH = childSizes.reduce((a, s) => a + s.h, 0) + TREE_V_GAP * (children.length - 1)
      let cy = node.y - totalH / 2
      const indent = side * (node.w / 2 + TREE_INDENT)
      children.forEach((c, i) => {
        const cs = childStructure(c, structure)
        const s = childSizes[i]
        const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
        childNode.x = node.x + indent + side * (childSizeNodeW(ctx, c, cs, node.level + 1) / 2)
        childNode.y = cy + s.h / 2
        placeChildren(ctx, c, childNode)
        cy += s.h + TREE_V_GAP
      })
      break
    }
    case 'fishbone': {
      placeFishbone(ctx, node, children)
      break
    }
    case 'timeline': {
      placeTimeline(ctx, node, children)
      break
    }
    case 'brace': {
      placeStacked(ctx, node, children, structure, 'brace')
      break
    }
    default: {
      // mindmap at level 0 → two-sided; deeper → one-side stacked
      if (node.level === 0 && structure.kind === 'mindmap') {
        placeMindmapTwoSided(ctx, node, children)
      } else {
        placeStacked(ctx, node, children, structure, 'curve')
      }
    }
  }
}

function childSizeNodeW(ctx: Ctx, topic: XMindTopic, structure: StructureDef, level: number): number {
  const existing = ctx.nodes.get(topic.id)
  if (existing) return existing.w
  return ctx.measure(topic, level).w
}

/** mindmap root: children split across both sides (right first, clockwise) */
function placeMindmapTwoSided(ctx: Ctx, node: LaidNode, children: XMindTopic[]): void {
  const n = children.length
  const rightCount = Math.ceil(n / 2)
  const right = children.slice(0, rightCount)
  const left = children.slice(rightCount)
  const rightSizes = right.map((c) => sizeOf(ctx, c, childStructure(c, node.structure), 1))
  const leftSizes = left.map((c) => sizeOf(ctx, c, childStructure(c, node.structure), 1))

  const stackRight = rightSizes.reduce((a, s) => a + s.h, 0) + V_GAP * Math.max(0, right.length - 1)
  const stackLeft = leftSizes.reduce((a, s) => a + s.h, 0) + V_GAP * Math.max(0, left.length - 1)

  let cy = node.y - stackRight / 2
  right.forEach((c, i) => {
    const cs = childStructure(c, node.structure)
    const s = rightSizes[i]
    const childNode = registerNode(ctx, c, node.id, 1, i, { x: 0, y: 0 }, cs, branchColor(1, i), false, false, false)
    childNode.side = 1
    childNode.x = node.x + node.w / 2 + H_GAP + childSizeNodeW(ctx, c, cs, 1) / 2
    childNode.y = cy + s.h / 2
    placeChildren(ctx, c, childNode)
    cy += s.h + V_GAP
  })
  cy = node.y - stackLeft / 2
  left.forEach((c, i) => {
    const cs = childStructure(c, node.structure)
    const s = leftSizes[i]
    const childNode = registerNode(ctx, c, node.id, 1, rightCount + i, { x: 0, y: 0 }, cs, branchColor(1, rightCount + i), false, false, false)
    childNode.side = -1
    childNode.x = node.x - node.w / 2 - H_GAP - childSizeNodeW(ctx, c, cs, 1) / 2
    childNode.y = cy + s.h / 2
    placeChildren(ctx, c, childNode)
    cy += s.h + V_GAP
  })
}

/** one-side stacked children (logic / brace / deep mindmap) */
function placeStacked(
  ctx: Ctx,
  node: LaidNode,
  children: XMindTopic[],
  structure: StructureDef,
  _edgeKind: 'curve' | 'brace',
): void {
  const side: -1 | 1 = node.side ?? (structure.direction === 'left' ? -1 : 1)
  const sizes = children.map((c) => sizeOf(ctx, c, childStructure(c, structure), node.level + 1))
  const totalH = sizes.reduce((a, s) => a + s.h, 0) + V_GAP * Math.max(0, children.length - 1)
  let cy = node.y - totalH / 2
  children.forEach((c, i) => {
    const cs = childStructure(c, structure)
    const s = sizes[i]
    const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
    childNode.side = side
    childNode.x = node.x + side * (node.w / 2 + H_GAP + childSizeNodeW(ctx, c, cs, node.level + 1) / 2)
    childNode.y = cy + s.h / 2
    placeChildren(ctx, c, childNode)
    cy += s.h + V_GAP
  })
}

/** fishbone: root/head on the spine; L1 bones slant alternately; deeper horizontal */
function placeFishbone(ctx: Ctx, node: LaidNode, children: XMindTopic[]): void {
  const structure = node.structure
  const headLeft = structure.direction === 'right' // leftHeaded: head at left, body right
  const step = headLeft ? 1 : -1
  const sizes = children.map((c) => sizeOf(ctx, c, childStructure(c, structure), node.level + 1))
  const spineStart = node.x + step * (node.w / 2 + FISH_SPINE_PAD)
  const spineEnd = spineStart + step * (sizes.reduce((a, s) => a + s.w, 0) + FISH_SPINE_PAD)
  ctx.frames.push({
    kind: 'fishbone-spine',
    points: [
      { x: node.x + step * (node.w / 2), y: node.y },
      { x: spineEnd, y: node.y },
    ],
    color: node.color,
    headAt: 'first',
  })
  let cx = spineStart
  children.forEach((c, i) => {
    const cs = childStructure(c, structure)
    const s = sizes[i]
    const dir = i % 2 === 0 ? -1 : 1 // -1 above spine
    const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
    childNode.x = cx + step * (FISH_SLANT_X + childSizeNodeW(ctx, c, cs, node.level + 1) / 2)
    childNode.y = node.y + dir * FISH_SLANT_Y
    ctx.attach.set(c.id, { x: cx, y: node.y })
    placeChildren(ctx, c, childNode)
    cx += step * (s.w + H_GAP)
  })
}

/** timeline: events along an axis, alternating sides */
function placeTimeline(ctx: Ctx, node: LaidNode, children: XMindTopic[]): void {
  const structure = node.structure
  const horizontal = structure.direction !== 'down' && structure.direction !== 'up'
  const sizes = children.map((c) => sizeOf(ctx, c, childStructure(c, structure), node.level + 1))
  if (horizontal) {
    const axisY = node.y
    const start = node.x + node.w / 2 + 40
    ctx.frames.push({
      kind: 'timeline-axis',
      points: [
        { x: start - 40, y: axisY },
        { x: start + TIMELINE_GAP * (children.length - 1) + 60, y: axisY },
      ],
      color: '#9AA1AC',
      headAt: 'last',
    })
    children.forEach((c, i) => {
      const cs = childStructure(c, structure)
      const s = sizes[i]
      const dir = i % 2 === 0 ? -1 : 1
      const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
      childNode.x = start + i * TIMELINE_GAP
      childNode.y = axisY + dir * (TIMELINE_ARM + s.h / 2)
      ctx.attach.set(c.id, { x: childNode.x, y: axisY })
      placeChildren(ctx, c, childNode)
    })
  } else {
    const axisX = node.x
    const start = node.y + node.h / 2 + 40
    let cy = start
    ctx.frames.push({
      kind: 'timeline-axis',
      points: [
        { x: axisX, y: start - 40 },
        { x: axisX, y: start + children.reduce((a, _, i) => a + Math.max(sizes[i]?.h ?? 0, 90) + V_GAP * 2, 0) + 20 },
      ],
      color: '#9AA1AC',
      headAt: 'last',
    })
    children.forEach((c, i) => {
      const cs = childStructure(c, structure)
      const s = sizes[i]
      const dir = i % 2 === 0 ? 1 : -1
      const childNode = registerNode(ctx, c, node.id, node.level + 1, i, { x: 0, y: 0 }, cs, node.color, false, false, false)
      childNode.y = cy + s.h / 2
      childNode.x = axisX + dir * (TIMELINE_ARM + s.w / 2)
      ctx.attach.set(c.id, { x: axisX, y: cy })
      placeChildren(ctx, c, childNode)
      cy += Math.max(s.h, 90) + V_GAP * 2
    })
  }
}

// ---- edges ---------------------------------------------------------------

function collectRelationshipFrames(ctx: Ctx, root: XMindTopic, rootStructure: StructureDef): void {
  const walk = (topic: XMindTopic, structure: StructureDef): void => {
    const children = attachedOf(topic)
    if (isFolded(topic) || children.length === 0) return
    const self = ctx.nodes.get(topic.id)
    if (!self) return
    children.forEach((c) => {
      const child = ctx.nodes.get(c.id)
      if (!child) return
      const cs = childStructure(c, structure)
      const edge = edgeFor(ctx, self, child, cs)
      if (edge) ctx.edges.push(edge)
      walk(c, cs)
    })
  }
  walk(root, rootStructure)
}

function edgeFor(ctx: Ctx, self: LaidNode, child: LaidNode, cs: StructureDef): LaidEdge | null {
  const color = child.color
  switch (cs.kind) {
    case 'brace': {
      // the brace glyph itself is emitted once per parent (see below)
      return null
    }
    case 'logic': {
      return edgeCurve(self, child, color)
    }
    case 'orgchart': {
      const down = child.y >= self.y
      const y0 = self.y + (down ? self.h : -self.h) / 2
      const y1 = child.y - (down ? child.h : -child.h) / 2
      const midY = (y0 + y1) / 2
      return {
        id: `e-${self.id}-${child.id}`,
        sourceId: self.id,
        targetId: child.id,
        kind: 'elbow',
        points: [
          { x: self.x, y: y0 },
          { x: self.x, y: midY },
          { x: child.x, y: midY },
          { x: child.x, y: y1 },
        ],
        color,
        width: 2,
      }
    }
    case 'tree': {
      const side = child.x >= self.x ? 1 : -1
      const x0 = self.x + (side * self.w) / 2
      const stubX = child.x - (side * child.w) / 2
      return {
        id: `e-${self.id}-${child.id}`,
        sourceId: self.id,
        targetId: child.id,
        kind: 'stub',
        points: [
          { x: x0, y: self.y },
          { x: x0, y: child.y },
          { x: stubX, y: child.y },
        ],
        color,
        width: 1.5,
      }
    }
    case 'fishbone': {
      const attach = ctx.attach.get(child.id)
      if (attach && child.level === self.level + 1) {
        return {
          id: `e-${self.id}-${child.id}`,
          sourceId: self.id,
          targetId: child.id,
          kind: 'fish',
          points: [
            { x: attach.x, y: attach.y },
            { x: child.x - (child.x >= attach.x ? child.w / 2 + 2 : -(child.w / 2 + 2)), y: child.y },
          ],
          color,
          width: 2,
        }
      }
      return edgeCurve(self, child, color)
    }
    case 'timeline': {
      const attach = ctx.attach.get(child.id)
      if (attach && child.level === self.level + 1) {
        return {
          id: `e-${self.id}-${child.id}`,
          sourceId: self.id,
          targetId: child.id,
          kind: 'stub',
          points: [
            { x: attach.x, y: attach.y },
            { x: child.x, y: child.y - (child.y >= attach.y ? child.h / 2 + 2 : -(child.h / 2 + 2)) },
          ],
          color,
          width: 2,
        }
      }
      return edgeCurve(self, child, color)
    }
    default:
      return edgeCurve(self, child, color)
  }
}

function edgeCurve(self: LaidNode, child: LaidNode, color: string): LaidEdge {
  const side = child.x >= self.x ? 1 : -1
  const x0 = self.x + (side * self.w) / 2
  const x1 = child.x - (side * child.w) / 2
  const dx = (x1 - x0) * 0.5
  return {
    id: `e-${self.id}-${child.id}`,
    sourceId: self.id,
    targetId: child.id,
    kind: 'curve',
    points: [
      { x: x0, y: self.y },
      { x: x0 + dx, y: self.y },
      { x: x1 - dx, y: child.y },
      { x: x1, y: child.y },
    ],
    color,
    width: 2,
  }
}

// ---- decorations ---------------------------------------------------------

function collectDecorations(ctx: Ctx, root: XMindTopic): void {
  const walk = (topic: XMindTopic): void => {
    const children = attachedOf(topic)
    const self = ctx.nodes.get(topic.id)
    if (children.length > 0 && self && !isFolded(topic)) {
      for (const b of topic.boundaries ?? []) {
        const range = resolveRange(b.range, children.length)
        if (!range) continue
        const members = children.slice(range[0], range[1] + 1).map((c) => ctx.nodes.get(c.id)).filter(Boolean) as LaidNode[]
        const box = unionBox(members, 14)
        if (box) {
          ctx.boundaries.push({ id: `bd-${b.id}`, title: b.title, ...box, color: '#98A1B0', parentId: topic.id, decorId: b.id })
        }
      }
      for (const s of topic.summaries ?? []) {
        const range = resolveRange(s.range, children.length)
        if (!range) continue
        const members = children.slice(range[0], range[1] + 1).map((c) => ctx.nodes.get(c.id)).filter(Boolean) as LaidNode[]
        const box = unionBox(members, 10)
        const entity = topic.children?.summary?.find((t) => t.id === s.topicId)
        if (!box || !entity || !self) continue
        const side: -1 | 1 = Math.max(...members.map((n) => n.x)) >= self.x ? 1 : -1
        // 大括号画在包裹盒外侧（右侧 = box 右缘 + gap；左侧 = box 左缘 - gap），
        // 概要实体再往外一档——否则左侧子树的概要会叠在被包裹节点上
        const boxOuterX = side === 1 ? box.x + box.w : box.x
        const braceX = boxOuterX + side * BRACE_W
        const m = ctx.measure(entity, self.level + 1)
        const nodePos = { x: braceX + side * (m.w / 2 + 14), y: box.y + box.h / 2, w: m.w, h: m.h }
        ctx.summaries.push({
          topicId: entity.id,
          decorId: s.id,
          bracePoints: braceGlyph(boxOuterX, braceX, box.y, box.y + box.h),
          box,
          node: nodePos,
          color: '#7B5BD6',
          parentId: topic.id,
        })
        if (!ctx.nodes.has(entity.id)) {
          ctx.nodes.set(entity.id, {
            id: entity.id,
            topic: entity,
            parentId: topic.id,
            level: self.level + 1,
            x: nodePos.x,
            y: nodePos.y,
            w: m.w,
            h: m.h,
            branchIndex: 0,
            structure: structureOf(entity.structureClass ?? self.structure.id),
            color: '#7B5BD6',
            folded: false,
            hiddenCount: 0,
            isRoot: false,
            isDetached: false,
            isSummary: true,
          })
        }
      }
      for (const c of children) walk(c)
    }
  }
  walk(root)
}

/** brace glyph: spine points that the renderer turns into a smooth path */
function braceGlyph(x0: number, x1: number, y0: number, y1: number): Array<{ x: number; y: number }> {
  const xm = (x0 + x1) / 2
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: xm, y: (y0 + y1) / 2 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
}

/** brace edges are emitted per brace-structured parent (one glyph covers all children) */
export function braceEdgeFor(result: LayoutResult, parent: LaidNode): LaidEdge | null {
  const children = attachedOf(parent.topic)
  if (children.length === 0 || parent.folded) return null
  const members = children.map((c) => result.nodes.find((n) => n.id === c.id)).filter(Boolean) as LaidNode[]
  if (members.length === 0) return null
  const yMin = Math.min(...members.map((n) => n.y))
  const yMax = Math.max(...members.map((n) => n.y))
  const side: -1 | 1 = members[0]!.x >= parent.x ? 1 : -1
  const x0 = parent.x + (side * parent.w) / 2
  const x1 = Math.min(...members.map((n) => n.x - (side * n.w) / 2)) - side * 14
  const midX = x0 + side * ((x1 - x0) * 0.55)
  return {
    id: `e-${parent.id}-brace`,
    sourceId: parent.id,
    targetId: members[0]!.id,
    kind: 'brace',
    points: [
      { x: x0, y: parent.y },
      { x: midX, y: parent.y },
      { x: x1, y: yMin },
      { x: x1, y: yMax },
    ],
    color: parent.color,
    width: 1.6,
  }
}

function collectDetached(ctx: Ctx, root: XMindTopic): void {
  for (const d of root.children?.detached ?? []) {
    const pos = d.position ?? { x: 280, y: -180 }
    const structure = structureOf(d.structureClass ?? root.structureClass)
    const node = registerNode(ctx, d, root.id, 1, 0, pos, structure, '#5A6472', false, true, false)
    placeChildren(ctx, d, node)
  }
}

function unionBox(nodes: LaidNode[], pad: number): { x: number; y: number; w: number; h: number } | null {
  if (nodes.length === 0) return null
  const minX = Math.min(...nodes.map((n) => n.x - n.w / 2)) - pad
  const maxX = Math.max(...nodes.map((n) => n.x + n.w / 2)) + pad
  const minY = Math.min(...nodes.map((n) => n.y - n.h / 2)) - pad
  const maxY = Math.max(...nodes.map((n) => n.y + n.h / 2)) + pad
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

function computeExtent(ctx: Ctx): LayoutResult['extent'] {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const take = (x: number, y: number): void => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const n of ctx.nodes.values()) {
    take(n.x - n.w / 2, n.y - n.h / 2)
    take(n.x + n.w / 2, n.y + n.h / 2)
  }
  for (const b of ctx.boundaries) {
    take(b.x, b.y)
    take(b.x + b.w, b.y + b.h)
  }
  for (const s of ctx.summaries) {
    take(s.node.x - s.node.w / 2, s.node.y - s.node.h / 2)
    take(s.node.x + s.node.w / 2, s.node.y + s.node.h / 2)
  }
  if (!Number.isFinite(minX)) return { minX: -200, minY: -150, maxX: 200, maxY: 150 }
  return { minX, minY, maxX, maxY }
}
