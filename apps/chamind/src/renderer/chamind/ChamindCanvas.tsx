// src/renderer/chamind/ChamindCanvas.tsx
// G6 canvas: XMind-grade geometry — centered inline editor, zIndex layering,
// world-coordinate fold badge hit-test, hover halos, continuous underline
// edges, tapered trunk, treetable/matrix dual-mode fork.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Graph, type GraphData } from '@antv/g6'
import type { IElementEvent, IViewportEvent } from '@antv/g6'
import type { PathArray } from '@antv/util'
import type { LaidEdge, LaidNode, LayoutResult } from '@chaoffice/chamind-core'
import { braceEdgeFor, layoutSheet, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import {
  computeNumberingMap,
  getSheetConfig,
  measureTopicForSheet,
  resolveTopicVisual,
} from './theme'
import { registerChamindElements } from './chamind-elements'
import { TreeTableView } from './TreeTableView'
import type { EditingState } from './use-workbook'

export interface CanvasHandle {
  fitView: () => void
  fitCenter: () => void
  zoomIn: () => void
  zoomOut: () => void
  zoomReset: () => void
  getZoom: () => number
  /** screen-space box of a node, container-relative (popover/editor anchoring) */
  nodeScreenBox: (id: string) => { left: number; top: number; width: number; height: number; zoom: number } | null
}

export interface ChamindCanvasProps {
  sheet: XMindSheet
  revision: number
  selectedIds: string[]
  editing: EditingState | null
  linkingFrom: string | null
  linkingHint: string
  onSelect: (id: string | null, additive: boolean) => void
  onStartEdit: (id: string) => void
  onCommitEdit: (id: string, title: string) => void
  onCancelEdit: () => void
  onToggleFold: (id: string) => void
  onCreateDetached: (pos: { x: number; y: number }) => void
  onRelate: (from: string, to: string) => void
  onRemoveRelationship: (relId: string) => void
  onZoomChanged: (zoom: number) => void
}

const TABLE_STRUCTURES = new Set(['org.xmind.ui.treetable', 'org.xmind.ui.spreadsheet', 'org.xmind.ui.spreadsheet.column'])

export const ChamindCanvas = forwardRef<CanvasHandle, ChamindCanvasProps>(function ChamindCanvas(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const layoutRef = useRef<LayoutResult | null>(null)
  const nodesRef = useRef<Map<string, LaidNode>>(new Map())
  const propsRef = useRef(props)
  propsRef.current = props
  const [editDraft, setEditDraft] = useState('')
  const [layoutTick, setLayoutTick] = useState(0)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const sheetConfig = getSheetConfig(props.sheet)
  const rootStructure = props.sheet.rootTopic.structureClass ?? 'org.xmind.ui.map.unbalanced'
  const isTableView = TABLE_STRUCTURES.has(rootStructure)

  // ---- graph lifecycle ----
  useEffect(() => {
    if (isTableView) return
    registerChamindElements()
    const container = containerRef.current
    if (!container) return
    const graph = new Graph({
      container,
      animation: false,
      autoResize: true,
      zoomRange: [0.15, 5],
      behaviors: [
        'drag-canvas',
        { type: 'scroll-canvas', direction: 'both' },
        { type: 'zoom-canvas', trigger: ['Control'], sensitivity: 0.6 },
      ],
    })
    graphRef.current = graph
    // dev/verify aid: CDP introspection
    ;(window as unknown as { __chamindGraph?: Graph }).__chamindGraph = graph

    const worldPoint = (event: IElementEvent): ReturnType<Graph['getCanvasByClient']> => {
      // federated client pixels → true world coordinates (survives pan/zoom)
      const client = event.client
      return graph.getCanvasByClient([client.x, client.y])
    }

    graph.on('node:click', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id !== 'string') return
      const p = propsRef.current
      const node = nodesRef.current.get(id)
      const [wx, wy] = worldPoint(event)
      // fold badge hit-test in world coordinates (旧实现拿视口像素比对世界坐标，平移缩放即失灵)
      if (node && node.folded && node.hiddenCount > 0) {
        const badgeCx = node.x + (node.side === -1 ? -1 : 1) * (node.w / 2 + 13)
        if (Math.abs(wx - badgeCx) < 12 && Math.abs(wy - node.y) < 12) {
          p.onToggleFold(id)
          return
        }
      }
      if (p.linkingFrom && p.linkingFrom !== id) {
        p.onRelate(p.linkingFrom, id)
        return
      }
      // shift/⌘ click = additive multi-select
      p.onSelect(id, event.shiftKey)
    })
    graph.on('canvas:click', () => {
      propsRef.current.onSelect(null, false)
    })
    graph.on('node:dblclick', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string') propsRef.current.onStartEdit(id)
    })
    graph.on('canvas:dblclick', (event: IElementEvent) => {
      const client = event.client
      const model = graph.getCanvasByClient([client.x, client.y])
      propsRef.current.onCreateDetached({ x: model[0], y: model[1] })
    })
    graph.on('edge:dblclick', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string' && id.startsWith('rel-')) propsRef.current.onRemoveRelationship(id.slice(4))
    })
    graph.on('node:pointerenter', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string') setHoveredId(id)
    })
    graph.on('node:pointerleave', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string') setHoveredId((cur) => (cur === id ? null : cur))
    })
    graph.on('viewportchange', (_event: IViewportEvent) => {
      propsRef.current.onZoomChanged(graphRef.current?.getZoom() ?? 1)
    })
    // 状态栏缩放下拉：精确跳到指定倍率
    const onZoomTo = (e: Event): void => {
      const z = (e as CustomEvent<number>).detail
      if (typeof z === 'number' && z >= 0.15 && z <= 5) void graph.zoomTo(z)
    }
    window.addEventListener('chamind:zoom-to', onZoomTo)

    // container-level resizes (boot→ready layout swap) bypass window resize
    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) graph.resize(rect.width, rect.height)
    })
    ro.observe(container)

    void (async () => {
      await graph.render()
      await graph.fitCenter()
      if (graph.getZoom() > 1) await graph.zoomTo(1)
      propsRef.current.onZoomChanged(graph.getZoom())
    })()

    return () => {
      window.removeEventListener('chamind:zoom-to', onZoomTo)
      ro.disconnect()
      void graph.destroy()
      graphRef.current = null
    }
     
  }, [isTableView])

  // ---- data sync ----
  useEffect(() => {
    const graph = graphRef.current
    if (!graph || isTableView) return
    const numbering = computeNumberingMap(props.sheet.rootTopic)
    const result = layoutSheet(props.sheet, measureTopicForSheet(props.sheet, numbering))
    layoutRef.current = result
    nodesRef.current = new Map(result.nodes.map((n) => [n.id, n]))
    setLayoutTick((t) => t + 1)
    graph.setData(buildGraphData(result, props.sheet, props.selectedIds, props.linkingFrom, hoveredId))
    void graph.draw().then(() => {
      // XMind 手感：保持缩放，仅在内容溢出视口时平移居中
      const container = containerRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      let outside = false
      for (const n of result.nodes) {
        const client = graph.getClientByCanvas([n.x, n.y])
        if (client[0] < rect.left - 40 || client[0] > rect.right + 40 || client[1] < rect.top - 40 || client[1] > rect.bottom + 40) {
          outside = true
          break
        }
      }
      if (outside) void graph.fitCenter()
    })
     
  }, [props.sheet, props.revision, props.selectedIds, props.linkingFrom, hoveredId, isTableView])

  // ---- inline editor draft ----
  useEffect(() => {
    if (props.editing) setEditDraft(props.editing.initialText ?? findTitle(props.sheet, props.editing.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.editing?.id, props.editing?.initialText])

  const commitEdit = useCallback(() => {
    const p = propsRef.current
    if (p.editing) {
      const text = editDraft.trim()
      if (text.length > 0) p.onCommitEdit(p.editing.id, text)
      else p.onCancelEdit()
    }
  }, [editDraft])

  function nodeScreenBox(id: string): { left: number; top: number; width: number; height: number; zoom: number } | null {
    const g = graphRef.current
    const container = containerRef.current
    const node = nodesRef.current.get(id)
    if (!g || !container || !node) return null
    const pos = g.getElementPosition(id)
    const client = g.getClientByCanvas([pos[0], pos[1]])
    const rect = container.getBoundingClientRect()
    const zoom = g.getZoom()
    const width = node.w * zoom
    const height = node.h * zoom
    // pos is the node CENTER — subtract scaled half extents for the top-left
    // corner（旧实现漏减半宽半高，编辑框向右下偏移半个节点）
    return {
      left: client[0] - rect.left - width / 2,
      top: client[1] - rect.top - height / 2,
      width,
      height,
      zoom,
    }
  }

  useImperativeHandle(
    ref,
    (): CanvasHandle => ({
      fitView: () => {
        const g = graphRef.current
        if (!g) return
        void g.fitView({ when: 'always' }).then(() => (g.getZoom() > 1 ? g.zoomTo(1) : undefined))
      },
      fitCenter: () => void graphRef.current?.fitCenter(),
      zoomIn: () => {
        const g = graphRef.current
        if (g) void g.zoomTo(Math.min(5, g.getZoom() * 1.25))
      },
      zoomOut: () => {
        const g = graphRef.current
        if (g) void g.zoomTo(Math.max(0.15, g.getZoom() / 1.25))
      },
      zoomReset: () => {
        const g = graphRef.current
        if (g) void g.zoomTo(1)
      },
      getZoom: () => graphRef.current?.getZoom() ?? 1,
      nodeScreenBox,
    }),
     
    [],
  )

  // ---- render ----
  if (isTableView) {
    return (
      <div className="chamind-canvas-wrap">
        <TreeTableView
          sheet={props.sheet}
          selectedIds={props.selectedIds}
          onSelect={props.onSelect}
          onStartEdit={props.onStartEdit}
          onCommitTitle={props.onCommitEdit}
        />
      </div>
    )
  }

  // layoutTick: recompute the editor box after a fresh node has been laid out
  void layoutTick
  const editBox = props.editing ? nodeScreenBox(props.editing.id) : null
  const editVisual = props.editing ? visualOf(props.sheet, props.editing.id) : null

  return (
    <div className="chamind-canvas-wrap">
      {props.linkingFrom ? <div className="chamind-linking-hint">{props.linkingHint}</div> : null}
      <div
        ref={containerRef}
        className={`chamind-canvas${sheetConfig.handDrawn ? ' is-hand-drawn' : ''}`}
        style={{ background: sheetConfig.canvasBg }}
      />
      {props.editing && editBox && editVisual ? (
        <textarea
          className="chamind-inline-editor"
          autoFocus
          value={editDraft}
          onChange={(e) => setEditDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              commitEdit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              props.onCancelEdit()
            }
            e.stopPropagation()
          }}
          style={{
            left: editBox.left,
            top: editBox.top,
            width: Math.max(60, editBox.width),
            height: Math.max(28, editBox.height),
            fontSize: editVisual.fontSize * editBox.zoom,
            fontWeight: editVisual.fontWeight,
            color: editVisual.textColor,
          }}
        />
      ) : null}
    </div>
  )
})

// ---- helpers ---------------------------------------------------------------

function visualOf(sheet: XMindSheet, id: string): { fontSize: number; fontWeight: number; textColor: string } | null {
  const found = findTopic(sheet.rootTopic, id)
  if (!found) return null
  const level = levelOfId(sheet.rootTopic, id)
  return resolveTopicVisual(found, level, 0, sheet)
}

function levelOfId(root: XMindTopic, id: string): number {
  const walk = (t: XMindTopic, level: number): number | null => {
    if (t.id === id) return level
    for (const c of t.children?.attached ?? []) {
      const hit = walk(c, level + 1)
      if (hit !== null) return hit
    }
    for (const c of t.children?.detached ?? []) {
      const hit = walk(c, 1)
      if (hit !== null) return hit
    }
    for (const c of t.children?.summary ?? []) {
      const hit = walk(c, level + 1)
      if (hit !== null) return hit
    }
    return null
  }
  return walk(root, 0) ?? 1
}

function findTopic(root: XMindTopic, id: string): XMindTopic | null {
  const walk = (t: XMindTopic): XMindTopic | null => {
    if (t.id === id) return t
    for (const c of t.children?.attached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    for (const c of t.children?.detached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    for (const c of t.children?.summary ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    return null
  }
  return walk(root)
}

function findTitle(sheet: XMindSheet, id: string): string {
  return findTopic(sheet.rootTopic, id)?.title ?? ''
}

// ---- graph data building ---------------------------------------------------

function buildGraphData(
  result: LayoutResult,
  sheet: XMindSheet,
  selectedIds: string[],
  linkingFrom: string | null,
  hoveredId: string | null,
): GraphData {
  const selectedSet = new Set(selectedIds)
  const cfg = getSheetConfig(sheet)
  const nodes: GraphData['nodes'] = []
  const edges: GraphData['edges'] = []
  const numbering = computeNumberingMap(sheet.rootTopic)
  const laid = new Map(result.nodes.map((n) => [n.id, n]))

  // layering: boundary(-2) < frames/edges(0/1) < topics(2) — 半透明外框盖住内部
  // 节点并拦截点击是收割点名的 Bug #2
  for (const n of result.nodes) {
    const v = resolveTopicVisual(n.topic, n.level, n.branchIndex, sheet, n.isDetached, n.isSummary)
    const extras = n.topic as XMindTopic & { todo?: { enabled?: boolean; checked?: boolean } }
    nodes.push({
      id: n.id,
      type: 'topic',
      style: {
        x: n.x,
        y: n.y,
        zIndex: 2,
        topicW: n.w,
        topicH: n.h,
        shapeKind: v.shape,
        fillColor: v.fill,
        textColor: v.textColor,
        borderColor: v.borderColor,
        borderStyle: v.borderStyle,
        borderWidth: v.borderWidth,
        branchColor: v.branchColor,
        fontSize: v.fontSize,
        fontWeight: v.fontWeight,
        fontFamily: v.fontFamily,
        italic: v.italic,
        strikethrough: v.strikethrough,
        radius: v.radius,
        labelText: n.topic.title,
        numberingPrefix: numbering.get(n.id) ?? '',
        labelsText: (n.topic.labels ?? []).join(' · ') || undefined,
        markerIds: n.topic.markers?.map((m) => m.markerId),
        todoEnabled: Boolean(extras.todo?.enabled),
        todoChecked: Boolean(extras.todo?.checked),
        hasNotes: Boolean(n.topic.notes?.plain?.content),
        hasHref: Boolean(n.topic.href),
        selected: selectedSet.has(n.id) || linkingFrom === n.id,
        hovered: hoveredId === n.id,
        hasChildren: true,
        folded: n.folded,
        hiddenCount: n.hiddenCount,
        side: n.side ?? 1,
        isRoot: n.isRoot,
      },
    })
  }

  for (const e of result.edges) {
    edges.push({
      id: e.id,
      source: e.sourceId,
      target: e.targetId,
      type: 'topic-edge',
      zIndex: 0,
      style: buildEdgeStyle(e, laid, cfg.lineTapering),
    })
  }

  // brace-structured parents: one glyph spanning all children
  const braceDone = new Set<string>()
  for (const n of result.nodes) {
    if (n.structure.kind === 'brace' && !braceDone.has(n.id) && !n.folded) {
      braceDone.add(n.id)
      const brace = braceEdgeFor(result, n)
      if (brace) {
        edges.push({
          id: brace.id,
          source: brace.sourceId,
          target: brace.targetId,
          type: 'topic-edge',
          zIndex: 1,
          style: { edgePath: bracePathOf(brace.points), stroke: brace.color, lineWidth: brace.width },
        })
      }
    }
  }

  for (const b of result.boundaries) {
    nodes.push({
      id: b.id,
      type: 'boundary',
      zIndex: -2,
      style: { x: b.x + b.w / 2, y: b.y + b.h / 2, boxW: b.w, boxH: b.h, color: b.color, title: b.title },
    })
  }

  for (const s of result.summaries) {
    const midY = s.box.y + s.box.h / 2
    const bx = s.bracePoints[1]?.x ?? s.box.x + s.box.w + 22
    nodes.push({
      id: `sum-brace-${s.decorId}`,
      type: 'frame',
      zIndex: 1,
      style: {
        x: 0,
        y: 0,
        framePath: [
          ['M', s.box.x + s.box.w, s.box.y],
          ['Q', bx, s.box.y, bx, midY],
          ['Q', bx, s.box.y + s.box.h, s.box.x + s.box.w, s.box.y + s.box.h],
        ] as PathArray,
        color: s.color,
        width: 1.6,
      },
    })
  }

  for (const f of result.frames) {
    nodes.push({
      id: `frame-${f.kind}-${f.points.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join('-')}`,
      type: 'frame',
      zIndex: 0,
      style: {
        x: 0,
        y: 0,
        framePath: [
          ['M', f.points[0]!.x, f.points[0]!.y],
          ...f.points.slice(1).map((p) => ['L', p.x, p.y]),
        ] as PathArray,
        color: f.color,
        width: f.kind === 'fishbone-spine' ? 2.5 : 2,
      },
    })
  }

  // cross-branch relationships
  for (const rel of sheet.relationships ?? []) {
    const a = laid.get(rel.end1Id)
    const b = laid.get(rel.end2Id)
    if (!a || !b) continue
    const p1 = { x: a.x, y: a.y }
    const p2 = { x: b.x, y: b.y }
    const c1x = p1.x + (rel.controlPoints?.['0']?.x ?? (p2.x - p1.x) * 0.4)
    const c1y = p1.y + (rel.controlPoints?.['0']?.y ?? 0)
    const c2x = p2.x + (rel.controlPoints?.['1']?.x ?? -(p2.x - p1.x) * 0.4)
    const c2y = p2.y + (rel.controlPoints?.['1']?.y ?? 0)
    edges.push({
      id: `rel-${rel.id}`,
      source: rel.end1Id,
      target: rel.end2Id,
      type: 'rel-edge',
      zIndex: 1,
      style: {
        edgePath: [
          ['M', p1.x, p1.y],
          ['C', c1x, c1y, c2x, c2y, p2.x, p2.y],
        ] as PathArray,
        stroke: '#C25098',
        lineWidth: 1.6,
        lineDash: [6, 4],
        labelText: rel.title,
        labelFontSize: 11,
        labelFill: '#C25098',
        labelBackground: true,
        labelBackgroundFill: 'rgba(255,255,255,0.88)',
        endArrow: true,
        endArrowSize: 8,
        endArrowFill: '#C25098',
      },
    })
  }

  return { nodes, edges }
}

type EdgeBuild = {
  edgePath: PathArray
  stroke: string
  lineWidth: number
  lineDash?: number[]
  taperPath?: PathArray
}

function buildEdgeStyle(e: LaidEdge, laid: Map<string, LaidNode>, lineTapering: boolean): EdgeBuild {
  const parent = laid.get(e.sourceId)
  const child = laid.get(e.targetId)
  let points = e.points

  // underline continuity（收割 Bug #4）：L2+ 子主题的分支线终点下移到底边左角，
  // 并沿底边补一段 L 到右角——曲线与下划线成为同一条连续路径
  if (child && child.level >= 2 && !child.isSummary && parent && points.length >= 2) {
    const side = child.x >= parent.x ? 1 : -1
    const yBottom = child.y + child.h / 2 - 1
    points = [
      ...points.slice(0, -1),
      { x: child.x - side * (child.w / 2), y: yBottom },
      { x: child.x + side * (child.w / 2), y: yBottom },
    ]
    return {
      edgePath: polylineToPathArray(points, false),
      stroke: e.color,
      lineWidth: e.width,
    }
  }

  const built: EdgeBuild = {
    edgePath: polylineToPathArray(points, e.kind === 'curve' && points.length >= 4),
    stroke: e.color,
    lineWidth: e.width,
  }
  // tapered trunk（收割 #4）：中心主题→一级分支，7px → 2px 锥形填充带
  if (lineTapering && parent && child && parent.level === 0 && e.kind === 'curve' && points.length >= 4) {
    built.lineWidth = Math.min(e.width, 2)
    built.taperPath = taperPathOf(points, 3.5, 1)
  }
  return built
}

/** polyline or cubic-4 points → G path array */
function polylineToPathArray(pts: Array<{ x: number; y: number }>, smooth: boolean): PathArray {
  if (pts.length === 0) return [['M', 0, 0]] as PathArray
  const head: PathArray = [['M', pts[0]!.x, pts[0]!.y]] as PathArray
  if (smooth && pts.length >= 4) {
    const [, c1, c2, end] = pts
    return [...head, ['C', c1!.x, c1!.y, c2!.x, c2!.y, end!.x, end!.y]] as PathArray
  }
  return [...head, ...pts.slice(1).map((p) => ['L', p.x, p.y])] as unknown as PathArray
}

/**
 * Sample the cubic at N steps, offset each sample along its normal by a width
 * easing w0 (root) → w1 (branch entry), and close the ribbon.
 */
function taperPathOf(pts: Array<{ x: number; y: number }>, w0: number, w1: number): PathArray {
  const [, c1, c2, end] = pts as [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ]
  const start = pts[0]!
  const N = 16
  const at = (t: number): { x: number; y: number } => {
    const mt = 1 - t
    const a = mt * mt * mt
    const b = 3 * mt * mt * t
    const c = 3 * mt * t * t
    const d = t * t * t
    return {
      x: a * start.x + b * c1.x + c * c2.x + d * end.x,
      y: a * start.y + b * c1.y + c * c2.y + d * end.y,
    }
  }
  const left: Array<{ x: number; y: number }> = []
  const right: Array<{ x: number; y: number }> = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = at(t)
    const p2 = at(Math.min(1, t + 0.01))
    const dx = p2.x - p.x
    const dy = p2.y - p.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const w = w0 + (w1 - w0) * t
    left.push({ x: p.x + (nx * w) / 2, y: p.y + (ny * w) / 2 })
    right.push({ x: p.x - (nx * w) / 2, y: p.y - (ny * w) / 2 })
  }
  const out: PathArray = [['M', left[0]!.x, left[0]!.y]] as PathArray
  for (const p of left.slice(1)) out.push(['L', p.x, p.y] as never)
  for (const p of right.reverse()) out.push(['L', p.x, p.y] as never)
  out.push(['Z'])
  return out
}

/** brace glyph from [parentAnchor, midX, childSpanMin, childSpanMax] points */
function bracePathOf(points: Array<{ x: number; y: number }>): PathArray {
  const [p0, p1, yMinP, yMaxP] = points
  if (!p0 || !p1 || !yMinP || !yMaxP) return [['M', 0, 0]] as PathArray
  const midX = p1.x
  const yMid = (yMinP.y + yMaxP.y) / 2
  return [
    ['M', p0.x, p0.y],
    ['L', midX, yMid],
    ['M', yMinP.x, yMinP.y],
    ['Q', midX, yMinP.y, midX, yMid],
    ['Q', midX, yMaxP.y, yMaxP.x, yMaxP.y],
  ] as PathArray
}

