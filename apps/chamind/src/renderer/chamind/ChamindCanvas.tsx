// src/renderer/chamind/ChamindCanvas.tsx
// Retina 精绘画布：消费 computeSheetLayout（9 结构异构引擎）输出——
// 节点 Map + kind-tagged 边（端点由本层解算）+ 统一 decorations。
// 收割 6.md 模块 6 + 本仓补完（6.md 截断处）。

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { Graph, type GraphData } from '@antv/g6'
import type { IElementEvent, IViewportEvent } from '@antv/g6'
import {
  computeSheetLayout,
  foldAnchorOf,
  getRelControls,
  pointOnRel,
  relGeometry,
  relMidpoint,
  resolveEdgeEndpoints,
  type PositionedTopic,
  type SheetLayoutResult,
} from './chamind-layout'
import { boundaryPillRect, DECO_COLOR, ensureChamindElementsRegistered, getTopicControlOffsets } from './chamind-elements'
import {
  computeNumberingMap,
  computeTodoProgressMap,
  computeTopicMetrics,
  contentLayoutOfTopic,
  formulaOf,
  getSheetConfig,
  resolveBranchLineStyle,
  resolveCalloutVisual,
  resolveImageSource,
  resolveTodoView,
  resolveTopicVisual,
  standardThemeOf,
  textWidth,
  topicMatchesQuery,
  type ResolvedTopicVisual,
  type SlotRect,
  type TopicBoxLayoutMetrics,
} from './theme'
import {
  findTopic,
  resolveStandardDecoration,
  resolveStandardRelationship,
  type XMindSheet,
  type XMindTopic,
} from '@chaoffice/chamind-core'
import { TreeTableView } from './TreeTableView'
import type { EditingState } from './use-workbook'
import { gesture, isEditableTarget } from './gesture'

export interface CanvasHandle {
  fitView: () => void
  fitCenter: () => void
  zoomIn: () => void
  zoomOut: () => void
  zoomReset: () => void
  getZoom: () => number
  /** 查找定位：把目标节点平滑带到画布中心（1205/1.md 差距 25） */
  focusNode: (id: string) => void
  nodeScreenBox: (id: string) => { left: number; top: number; width: number; height: number; zoom: number } | null
  /** 方向键导航用：当前画布上可见节点的世界包围盒（1205/4-6.md：方向键在节点间移动焦点） */
  getNodeBoxes: () => NodeBox[]
  /** 节点不在可视区内时把它带进画面（已在画面里则不动镜头） */
  revealNode: (id: string) => void
  /** 打开外框 / 联系线的就地改名框（右键菜单「重命名」用） */
  openOverlayEdit: (target: OverlayRef) => void
}

export interface ChamindCanvasProps {
  sheet: XMindSheet
  revision: number
  selectedIds: string[]
  editing: EditingState | null
  linkingFrom: string | null
  linkingHint: string
  searchQuery?: string
  selectedRelId?: string | null
  onSelect: (id: string | null, additive: boolean) => void
  onStartEdit: (id: string) => void
  onCommitEdit: (id: string, title: string) => void
  /** 树表 / 矩阵视图的结构编辑（列、行、单元格、层级标题） */
  mutateSheet: (recipe: (draft: XMindSheet) => void) => void
  /** 树表 / 矩阵单元格上的待办框：翻转完成态 */
  onToggleTodo?: (id: string) => void
  /** 内联编辑框里按 Tab：提交并新建子主题（Shift+Tab = 提交并升一级）。此前 Tab 的默认行为把焦点甩到检查器页签 */
  onEditTab: (id: string, shift: boolean) => void
  onCancelEdit: () => void
  onToggleFold: (id: string) => void
  onCreateDetached: (pos: { x: number; y: number }) => void
  onRelate: (from: string, to: string) => void
  onSelectRelationship: (relId: string | null) => void
  onZoomChanged: (zoom: number) => void
  /** 收割 9.md G-01：快捷 + 直接落子并进入编辑 */
  onQuickAddChild: (id: string) => void
  /** 收割 9.md G-02：拖拽重排落点事务（index=undefined 表追加为子级） */
  onMoveTopic: (topicId: string, newParentId: string, index: number | undefined) => void
  /** 收割 9.md G-03：自由主题落位（世界坐标，相对根） */
  onSetPosition: (topicId: string, x: number, y: number) => void
  /** 收割 9.md G-03：Alt 拖出拆离为自由主题 */
  onDetachTopic: (topicId: string, pos: { x: number; y: number }) => void
  /** 收割 9.md G-04：联系线控制手柄拖弧写回 chamindConfig.relControls */
  onSetRelControl: (relId: string, which: 'cp1' | 'cp2', dx: number, dy: number) => void
  /** 收割 11.md：Shift 框选多选落点 */
  onSetSelection: (ids: string[]) => void
  /** 收割 14.md：分支聚焦（只显示该子树） */
  focusRootId?: string | null
  onFocusBranch: (id: string) => void
  onExitFocusBranch: () => void
  onCopyStyleOf: (id: string) => void
  onPasteStyleTo: (id: string) => void
  onDeleteTopic: (id: string) => void
  // ---- 1205/4-6.md 收割 ----
  /** 点节点上的复选框：翻转完成态（父任务按子任务完成度回算） */
  onToggleTodoCheck: (id: string) => void
  /** 点节点上的标记：同组内循环到下一枚，末枚再点移除 */
  onCycleMarker: (id: string, markerId: string) => void
  /** 点节点上的笔记 / 链接 / 公式角标：打开对应浮层 */
  onOpenBadge: (id: string, kind: 'notes' | 'href' | 'formula' | 'callout') => void
  selectedBoundary?: BoundaryRef | null
  onSelectBoundary: (target: BoundaryRef | null) => void
  /** 外框 / 联系线就地改名的提交（空串 = 清除标题） */
  onRenameOverlay: (target: OverlayRef, title: string) => void
  /** 右键菜单条目由 App 组装（画布只负责判定命中对象与定位） */
  getContextMenu: (hit: CanvasContextHit) => CanvasContextEntry[]
  /** 外框 / 联系线就地改名输入框的占位文案 */
  overlayPlaceholder: string
}

export interface BoundaryRef {
  parentId: string
  id: string
}
export type OverlayRef = { kind: 'boundary'; parentId: string; id: string } | { kind: 'relationship'; id: string }
export type CanvasContextHit =
  | { kind: 'topic'; id: string; x: number; y: number }
  | { kind: 'boundary'; parentId: string; id: string; x: number; y: number }
  | { kind: 'relationship'; id: string; x: number; y: number }
  | { kind: 'canvas'; x: number; y: number; worldX: number; worldY: number }
export interface CanvasContextItem {
  label: string
  kbd?: string
  danger?: boolean
  disabled?: boolean
  /** 勾选态条目（如「标记为任务」）前面画对勾 */
  checked?: boolean
  run: () => void
}
/** `'-'` = 分隔线 */
export type CanvasContextEntry = CanvasContextItem | '-'
export interface NodeBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  level: number
}

/** 收集 id 所在子树（拖拽落点排除集，防自环） */
function collectSubtreeIds(rootTopic: XMindTopic, id: string): Set<string> {
  const out = new Set<string>()
  const find = (t: XMindTopic): XMindTopic | null => {
    if (t.id === id) return t
    for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
      const r = find(c)
      if (r) return r
    }
    return null
  }
  const start = find(rootTopic)
  if (!start) return out
  const walk = (t: XMindTopic): void => {
    out.add(t.id)
    for (const c of t.children?.attached ?? []) walk(c)
    for (const c of t.children?.detached ?? []) walk(c)
    for (const c of t.children?.summary ?? []) walk(c)
  }
  walk(start)
  return out
}

/** attached 挂载点：{parentId, index}（自由主题 / 概要实体自身没有）。
 *  概要的子主题也是 attached 挂载——概要子树里要下钻，否则概要子主题之间拖动排序静默无效、同父换位差一位。 */
function findAttachedRef(rootTopic: XMindTopic, id: string): { parentId: string; index: number } | null {
  const walk = (t: XMindTopic): { parentId: string; index: number } | null => {
    const arr = t.children?.attached ?? []
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].id === id) return { parentId: t.id, index: i }
      const r = walk(arr[i])
      if (r) return r
    }
    for (const list of ['detached', 'summary'] as const) {
      for (const c of t.children?.[list] ?? []) {
        const r = walk(c)
        if (r) return r
      }
    }
    return null
  }
  return walk(rootTopic)
}

const TABLE_STRUCTURES = new Set(['org.xmind.ui.treetable', 'org.xmind.ui.spreadsheet'])

export const ChamindCanvas = forwardRef<CanvasHandle, ChamindCanvasProps>(function ChamindCanvas(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const layoutRef = useRef<SheetLayoutResult | null>(null)
  const nodesRef = useRef<Map<string, PositionedTopic>>(new Map())
  const metricsRef = useRef<Map<string, ReturnType<typeof computeTopicMetrics>>>(new Map())
  const propsRef = useRef(props)
  propsRef.current = props
  const [editDraft, setEditDraft] = useState('')
  const [layoutTick, setLayoutTick] = useState(0)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  // 挂载 effect 闭包用 ref 读 hover 态（state 闭包在 [] deps 下恒为初值——9.md G-01 根因之三）
  const hoveredIdRef = useRef<string | null>(null)
  /** 外框 / 联系线就地改名的输入框（client 坐标相对画布容器） */
  const [overlayEdit, setOverlayEditState] = useState<OverlayEdit | null>(null)
  const overlayRef = useRef<OverlayEdit | null>(null)
  /** ref 与 state 同步写：提交路径读 ref——Enter 与 blur 先后到达时不会用闭包旧值二次提交 */
  const setOverlayEdit = useCallback((next: OverlayEdit | null): void => {
    overlayRef.current = next
    setOverlayEditState(next)
  }, [])
  const inlineEditorRef = useRef<HTMLTextAreaElement>(null)

  const sheetConfig = getSheetConfig(props.sheet)
  const rootStructure = props.sheet.rootTopic.structureClass ?? ''
  const isTableView = TABLE_STRUCTURES.has(rootStructure)

  // ---- 外框命中（标题药丸 / 轮廓环）：药丸几何与 DecorationNode 渲染同源 boundaryPillRect ----
  const hitBoundary = useCallback(
    (wx: number, wy: number, pillOnly = false): { ref: BoundaryRef; pill: boolean } | null => {
      for (const d of layoutRef.current?.decorations ?? []) {
        if (d.kind !== 'boundary-box' || !d.ownerId) continue
        const ref = findBoundaryOwner(propsRef.current.sheet.rootTopic, d.id.replace(/^boundary-/, ''))
        if (!ref) continue
        const pill = boundaryPillRect(d.w, d.h, d.title)
        if (pill) {
          const px = d.x + pill.x
          const py = d.y + pill.y
          if (wx >= px - 2 && wx <= px + pill.w + 2 && wy >= py - 2 && wy <= py + pill.h + 2) return { ref, pill: true }
        }
        if (pillOnly) continue
        // 轮廓环：外扩 4px 与内缩 7px 之间的带状区域
        const dx = Math.abs(wx - d.x)
        const dy = Math.abs(wy - d.y)
        if (dx <= d.w / 2 + 4 && dy <= d.h / 2 + 4 && !(dx <= d.w / 2 - 7 && dy <= d.h / 2 - 7)) return { ref, pill: false }
      }
      return null
    },
    [],
  )

  /** 外框 / 联系线就地改名：输入框落在标题药丸上 / 联系线中点上 */
  const startOverlayEdit = useCallback((target: OverlayRef): void => {
    const g = graphRef.current
    const container = containerRef.current
    const sheet = propsRef.current.sheet
    if (!g || !container) return
    const rect = container.getBoundingClientRect()
    if (target.kind === 'relationship') {
      const rel = sheet.relationships?.find((r) => r.id === target.id)
      const a = rel ? nodesRef.current.get(rel.end1Id) : undefined
      const b = rel ? nodesRef.current.get(rel.end2Id) : undefined
      if (!rel || !a || !b) return
      // 与 RelationshipEdge 的标签中点同式（三次贝塞尔 t=0.5）
      const client = g.getClientByCanvas(relMidpoint(relGeometry(a, b, getRelControls(sheet)[rel.id])))
      setOverlayEdit({ target, value: rel.title ?? '', left: client[0] - rect.left, top: client[1] - rect.top })
      return
    }
    const d = layoutRef.current?.decorations.find((x) => x.id === `boundary-${target.id}`)
    if (!d) return
    const pill = boundaryPillRect(d.w, d.h, d.title)
    const anchorX = pill ? d.x + pill.x : d.x - d.w / 2
    const anchorY = pill ? d.y + pill.y : d.y - d.h / 2 - 12
    const client = g.getClientByCanvas([anchorX, anchorY])
    setOverlayEdit({ target, value: d.title ?? '', left: client[0] - rect.left, top: client[1] - rect.top })
  }, [setOverlayEdit])

  // 改名对象已不在表里（撤销 / 删除 / 换表）→ 收掉输入框
  useEffect(() => {
    if (!overlayEdit) return
    const id = overlayEdit.target.id
    const alive =
      overlayEdit.target.kind === 'relationship'
        ? Boolean(props.sheet.relationships?.some((r) => r.id === id))
        : Boolean(findBoundaryOwner(props.sheet.rootTopic, id))
    if (!alive) setOverlayEdit(null)
  }, [props.sheet, overlayEdit, setOverlayEdit])

  // ---- graph lifecycle ----
  useEffect(() => {
    if (isTableView) return
    ensureChamindElementsRegistered()
    const container = containerRef.current
    if (!container) return
    // 平移手势收尾后把光标写回：Space 仍按住 = grab，否则交还给画布默认值
    const syncCursor = (): void => {
      const cv = container.querySelector('canvas')
      if (cv) cv.style.cursor = gesture.spaceHeld ? 'grab' : ''
    }
    const graph = new Graph({
      container,
      animation: false,
      autoResize: true,
      devicePixelRatio: Math.max(window.devicePixelRatio || 1, 2),
      zoomRange: [0.15, 5],
      // 不挂内置行为：
      // - drag-canvas 的位移取 event.movement（单条原生事件的增量），而拖拽插件会漏掉按下后的头几条
      //   pointermove、再用一条「补票」事件追平——这条事件 dx 是累计值、movement 只有一格，于是每次
      //   拖动都丢掉开头一段（真机实测拖 120px 只平移 90px）。平移在容器层按指针位置自己算。
      // - scroll-canvas 不看修饰键（Ctrl+滚轮缩放时同时平移）；zoom-canvas 的 Shortcut 只认真实
      //   Control keydown（触控板捏合永不触发）。滚轮统一走下方 onWheel。
      behaviors: [],
    })
    graphRef.current = graph
    ;(window as unknown as { __chamindGraph?: Graph }).__chamindGraph = graph

    const worldPoint = (event: IElementEvent): ReturnType<Graph['getCanvasByClient']> => {
      return graph.getCanvasByClient([event.client.x, event.client.y])
    }

    // 自算双击：g 的双击计数要求两次 click 命中「同一个对象」（clickHistory.target === clickEvent.target），
    // 而联系线 / 外框 / 概要节点在两次点击之间子形状会被重建，身份不等 → 计数每次归 1、dblclick 永不发
    // （真机：连点概要主题两次，两次 click 的 detail 都是 1）。统一按「同 id 400ms 内、6px 范围里两次 click」判定
    let lastClick: { key: string; at: number; x: number; y: number } | null = null
    const isDouble = (key: string, x: number, y: number): boolean => {
      const now = performance.now()
      const hit = lastClick !== null && lastClick.key === key && now - lastClick.at < 400 && Math.hypot(x - lastClick.x, y - lastClick.y) < 6
      lastClick = hit ? null : { key, at: now, x, y }
      return hit
    }

    graph.on('node:click', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id !== 'string') return
      const p = propsRef.current
      const node = nodesRef.current.get(id)
      const [wx, wy] = worldPoint(event)
      // 外框轮廓的 bnd-rect 以 stroke 响应指针：点到轮廓线可能以节点事件到达
      // 气泡标注：点气泡 = 打开被标注主题的标注浮层（deco id = callout-<ownerId>）
      if (!node && id.startsWith('callout-')) {
        const ownerId = id.slice('callout-'.length)
        if (findTopic(p.sheet.rootTopic, ownerId)) {
          if (!p.selectedIds.includes(ownerId)) p.onSelect(ownerId, false)
          p.onOpenBadge(ownerId, 'callout')
        }
        return
      }
      if (!node && id.startsWith('boundary-')) {
        const owner = findBoundaryOwner(p.sheet.rootTopic, id.slice('boundary-'.length))
        if (owner) {
          if (isDouble(`bnd:${owner.id}`, event.client.x, event.client.y)) startOverlayEdit({ kind: 'boundary', ...owner })
          else p.onSelectBoundary(owner)
          return
        }
      }
      if (node) {
        // 收割 9.md G-01：折叠钮/快捷 + 命中（与渲染同源 getTopicControlOffsets，桥接层保证 click 落进节点几何）
        // 1205/1.md Bug③：纵向锚点 + 未折叠悬停「−」钮；1205/2.md：锚点由 foldAnchorOf 统一给
        const anchor = foldAnchorOf(node)
        const ctrl = getTopicControlOffsets({
          w: node.w,
          h: node.h,
          side: node.side,
          anchor,
          folded: node.isFolded ?? false,
          hiddenCount: node.hiddenCount ?? 0,
          foldable: (node.topic.children?.attached?.length ?? 0) > 0,
        })
        const v = resolveTopicVisual(node.topic, node.level, node.branchIndex, p.sheet, node.isDetached ?? false, node.isSummary ?? false)
        const outY = anchor === 'right' || anchor === 'left' ? (v.shape === 'underline' ? node.h / 2 : 0) : 0
        const hitAt = (pt: { x: number; y: number }): boolean =>
          Math.abs(wx - node.x - pt.x) < 11 && Math.abs(wy - node.y - outY - pt.y) < 12
        if (ctrl.foldBadge && hitAt(ctrl.foldBadge)) {
          p.onToggleFold(id)
          return
        }
        const controlsVisible = p.selectedIds.includes(id) || hoveredIdRef.current === id
        if (ctrl.foldBtn && controlsVisible && hitAt(ctrl.foldBtn)) {
          p.onToggleFold(id)
          return
        }
        if (controlsVisible && hitAt(ctrl.quickAdd)) {
          p.onQuickAddChild(id)
          return
        }
        // 复选框 / 标记 / 角标可直接点（命中矩形与渲染同源：contentLayoutOfTopic）
        const sub = hitTopicControl(node, metricsRef.current.get(id), wx, wy, p.sheet)
        if (sub) {
          if (!p.selectedIds.includes(id)) p.onSelect(id, false)
          if (sub.kind === 'todo') p.onToggleTodoCheck(id)
          else if (sub.kind === 'marker') p.onCycleMarker(id, sub.markerId)
          else p.onOpenBadge(id, sub.kind)
          return
        }
      }
      if (p.linkingFrom && p.linkingFrom !== id) {
        p.onRelate(p.linkingFrom, id)
        return
      }
      p.onSelect(id, event.shiftKey)
      // 双击主题 = 编辑（含概要 / 自由主题）。放在选择之后：编辑框要贴着刚选中的节点
      if (isDouble(`node:${id}`, event.client.x, event.client.y)) p.onStartEdit(id)
    })
    graph.on('canvas:click', (event: IElementEvent) => {
      const p = propsRef.current
      // 点到外框的标题药丸 / 轮廓线 = 选中该外框；其余空白点击清空三类选择
      const [wx, wy] = worldPoint(event)
      const hit = hitBoundary(wx, wy)
      if (hit) {
        if (isDouble(`bnd:${hit.ref.id}`, event.client.x, event.client.y)) startOverlayEdit({ kind: 'boundary', ...hit.ref })
        else p.onSelectBoundary(hit.ref)
        return
      }
      // 「双击空白 = 新建自由主题」用自算双击：g 的判定只看「同一目标 + 500ms 内」、不看位置——
      // 空白画布是同一个目标，半秒内先后点两处不同的空白也会被它当成双击，凭空冒出自由主题（真机实测）
      if (isDouble('canvas', event.client.x, event.client.y)) {
        p.onCreateDetached({ x: wx, y: wy })
        return
      }
      p.onSelect(null, false)
      p.onSelectRelationship(null)
      p.onSelectBoundary(null)
    })
    // 主题的双击编辑在 node:click 上按自算双击判定（见 isDouble）——g 的 node:dblclick 对子形状会被重建的
    // 元素（概要节点等）永不触发
    graph.on('edge:click', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id !== 'string') return
      if (id.startsWith('rel-')) {
        const relId = id.slice(4)
        propsRef.current.onSelectRelationship(relId)
        // 连点两次 = 就地改名。此前双击即删除联系线——误触代价太高（1205/4-6.md）
        if (isDouble(`rel:${relId}`, event.client.x, event.client.y)) startOverlayEdit({ kind: 'relationship', id: relId })
      }
    })
    graph.on('node:pointerenter', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string') {
        hoveredIdRef.current = id
        setHoveredId(id)
      }
    })
    graph.on('node:pointerleave', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id === 'string') {
        hoveredIdRef.current = hoveredIdRef.current === id ? null : hoveredIdRef.current
        setHoveredId((cur) => (cur === id ? null : cur))
      }
    })
    // ---- 拖拽重排引擎（收割 9.md G-02/G-03：三态落点 + 幽灵卡 + 预览线 + Alt 拆离 + 自由主题落位） ----
    type DropZone =
      | { kind: 'before' | 'after' | 'child'; targetId: string }
      | { kind: 'free' }
      | { kind: 'detach' }
    interface DragState {
      id: string
      startClient: [number, number]
      active: boolean
      zone: DropZone | null
    }
    const dragRef: { current: DragState | null } = { current: null }
    const relDragRef: { current: { relId: string; which: 'cp1' | 'cp2' } | null } = { current: null }

    // HTML 覆盖层：幽灵卡 + 珊瑚红预览线（世界→client 反解定位，不与 G6 数据流互扰）
    let overlay: HTMLDivElement | null = null
    let ghostEl: HTMLDivElement | null = null
    let previewPath: SVGPathElement | null = null
    const ensureOverlay = (): void => {
      if (overlay) return
      overlay = document.createElement('div')
      overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:60;overflow:hidden'
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%')
      previewPath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      previewPath.setAttribute('stroke', '#FA4B42')
      previewPath.setAttribute('stroke-width', '2.5')
      previewPath.setAttribute('fill', 'none')
      previewPath.setAttribute('stroke-linecap', 'round')
      previewPath.setAttribute('visibility', 'hidden')
      svg.appendChild(previewPath)
      ghostEl = document.createElement('div')
      ghostEl.style.cssText =
        'position:absolute;display:none;padding:3px 10px;background:rgba(255,255,255,0.92);border:1.5px solid #FA4B42;border-radius:8px;font-size:12px;color:#1D2129;box-shadow:0 4px 12px rgba(0,0,0,0.14);white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis'
      overlay.appendChild(svg)
      overlay.appendChild(ghostEl)
      container.appendChild(overlay)
    }
    const destroyOverlay = (): void => {
      overlay?.remove()
      overlay = null
      ghostEl = null
      previewPath = null
    }

    const hitZone = (wx: number, wy: number, movingId: string, altKey: boolean): DropZone | null => {
      const sheet = propsRef.current.sheet
      const exclude = collectSubtreeIds(sheet.rootTopic, movingId)
      const movingNode = nodesRef.current.get(movingId)
      const movingDetached = movingNode?.isDetached ?? false
      // 自由主题靠近主树 64px 内吸附归树（9.md G-03）
      const pad = movingDetached ? 24 : 0
      let best: PositionedTopic | null = null
      for (const n of nodesRef.current.values()) {
        if (exclude.has(n.id)) continue
        if (wx < n.x - n.w / 2 - pad || wx > n.x + n.w / 2 + pad) continue
        if (wy < n.y - n.h / 2 - pad || wy > n.y + n.h / 2 + pad) continue
        if (!best || n.w * n.h < best.w * best.h) best = n
      }
      if (!best) {
        if (movingDetached) return { kind: 'free' }
        if (altKey) return { kind: 'detach' }
        return null
      }
      // 根 / 自由主题 / 概要实体只有「挂为子级」一种落法（概要没有兄弟位语义，贴边松手不该静默无效）
      if (best.level === 0 || best.isDetached || best.isSummary) return { kind: 'child', targetId: best.id }
      const rel = (wy - (best.y - best.h / 2)) / best.h
      if (rel < 0.28) return { kind: 'before', targetId: best.id }
      if (rel > 0.72) return { kind: 'after', targetId: best.id }
      return { kind: 'child', targetId: best.id }
    }

    const renderPreview = (zone: DropZone | null, cx: number, cy: number, title: string): void => {
      if (!ghostEl || !previewPath || !overlay) return
      const rect = container.getBoundingClientRect()
      if (zone && (zone.kind === 'before' || zone.kind === 'after' || zone.kind === 'child')) {
        const t = nodesRef.current.get(zone.targetId)
        if (t) {
          let d: string
          if (zone.kind === 'before' || zone.kind === 'after') {
            const ey = zone.kind === 'before' ? t.y - t.h / 2 : t.y + t.h / 2
            const c1 = graph.getClientByCanvas([t.x - t.w / 2 - 14, ey])
            const c2 = graph.getClientByCanvas([t.x + t.w / 2 + 14, ey])
            d = `M ${c1[0] - rect.left} ${c1[1] - rect.top} L ${c2[0] - rect.left} ${c2[1] - rect.top}`
          } else {
            const side = t.x >= 0 ? 1 : -1
            const c1 = graph.getClientByCanvas([t.x + side * (t.w / 2 + 6), t.y])
            const gx = cx - rect.left
            const gy = cy - rect.top
            d = `M ${c1[0] - rect.left} ${c1[1] - rect.top} Q ${(c1[0] - rect.left + gx) / 2} ${c1[1] - rect.top} ${gx} ${gy}`
          }
          previewPath.setAttribute('d', d)
          previewPath.setAttribute('visibility', 'visible')
        }
      } else {
        previewPath.setAttribute('visibility', 'hidden')
      }
      ghostEl.textContent = title
      ghostEl.style.display = 'block'
      ghostEl.style.left = `${cx - rect.left + 14}px`
      ghostEl.style.top = `${cy - rect.top + 14}px`
    }

    const commitZone = (state: DragState, zone: DropZone, wx: number, wy: number): void => {
      const p = propsRef.current
      if (zone.kind === 'free') {
        p.onSetPosition(state.id, wx, wy)
        return
      }
      if (zone.kind === 'detach') {
        p.onDetachTopic(state.id, { x: wx, y: wy })
        return
      }
      const t = nodesRef.current.get(zone.targetId)
      if (!t) return
      if (zone.kind === 'child') {
        p.onMoveTopic(state.id, zone.targetId, undefined)
        return
      }
      const sheet = p.sheet
      const tRef = findAttachedRef(sheet.rootTopic, zone.targetId)
      if (!tRef) return
      let index = tRef.index + (zone.kind === 'after' ? 1 : 0)
      const mRef = findAttachedRef(sheet.rootTopic, state.id)
      // move op 对同父移动以「移除后」列表解析 index：自身在目标之前时需回补一位
      if (mRef && mRef.parentId === tRef.parentId && mRef.index < tRef.index) index -= 1
      p.onMoveTopic(state.id, tRef.parentId, index)
    }

    graph.on('node:pointerdown', (event: IElementEvent) => {
      const id = event.target?.id
      if (typeof id !== 'string') return
      const p = propsRef.current
      if (p.linkingFrom || p.editing) return
      // 右键 / 中键 / Space 按住 = 平移手势，不进重排引擎
      if (event.button !== 0 || gesture.spaceHeld) return
      if (event.shiftKey) return
      const node = nodesRef.current.get(id)
      // 概要实体由父主题的区间引用钉住，拖不走（reducer 同样拒收）：不进重排引擎，但仍可作为落点
      if (!node || node.level === 0 || node.isSummary) return
      dragRef.current = { id, startClient: [event.client.x, event.client.y], active: false, zone: null }
    })

    const onWinPointerMove = (e: PointerEvent): void => {
      const st = dragRef.current
      if (!st) return
      if (!st.active) {
        if (Math.hypot(e.clientX - st.startClient[0], e.clientY - st.startClient[1]) < 5) return
        st.active = true
        ensureOverlay()
        document.body.style.userSelect = 'none'
      }
      const wp = graph.getCanvasByClient([e.clientX, e.clientY])
      st.zone = hitZone(wp[0], wp[1], st.id, e.altKey)
      const moving = nodesRef.current.get(st.id)
      renderPreview(st.zone, e.clientX, e.clientY, moving?.topic.title ?? '')
    }
    const onWinPointerUp = (e: PointerEvent): void => {
      const st = dragRef.current
      dragRef.current = null
      document.body.style.userSelect = ''
      if (!st) return
      if (!st.active) return
      destroyOverlay()
      const wp = graph.getCanvasByClient([e.clientX, e.clientY])
      if (st.zone) commitZone(st, st.zone, wp[0], wp[1])
    }
    window.addEventListener('pointermove', onWinPointerMove)
    window.addEventListener('pointerup', onWinPointerUp)

    // ---- 右键上下文菜单（收割 14.md；1205/4-6.md 扩为 节点 / 外框 / 联系线 / 画布 四态） ----
    // 右键按下后拖动 = 平移（drag-canvas 的 buttons 过滤器），原地松开才出菜单——
    // 所以菜单改在 pointerup 判定；原生 contextmenu 一律拦下（mac 在按下那一刻就派发它）
    const showCtxMenu = (x: number, y: number, items: CanvasContextEntry[]): void => {
      document.querySelectorAll('.xm-ctx-menu').forEach((n) => n.remove())
      const host = document.createElement('div')
      host.className = 'xm-ctx-menu'
      host.setAttribute('role', 'menu')
      for (const item of items) {
        if (item === '-') {
          const div = document.createElement('div')
          div.className = 'xm-menu-divider'
          host.appendChild(div)
          continue
        }
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'xm-dropdown-item'
        btn.setAttribute('role', 'menuitem')
        if (item.danger) btn.classList.add('is-danger')
        const label = document.createElement('span')
        label.className = 'xm-ctx-label'
        if (item.checked !== undefined) {
          const tick = document.createElement('span')
          tick.className = 'xm-ctx-check'
          tick.textContent = item.checked ? '✓' : ''
          label.appendChild(tick)
        }
        label.appendChild(document.createTextNode(item.label))
        btn.appendChild(label)
        if (item.kbd) {
          const kbd = document.createElement('kbd')
          kbd.textContent = item.kbd
          btn.appendChild(kbd)
        }
        btn.disabled = Boolean(item.disabled)
        btn.onclick = () => {
          host.remove()
          item.run()
        }
        host.appendChild(btn)
      }
      document.body.appendChild(host)
      // 贴边不出屏（先量尺寸再定位）
      host.style.left = '0px'
      host.style.top = '0px'
      host.style.left = `${Math.max(4, Math.min(x, window.innerWidth - host.offsetWidth - 4))}px`
      host.style.top = `${Math.max(4, Math.min(y, window.innerHeight - host.offsetHeight - 4))}px`
      const dismiss = (e: Event): void => {
        if (e instanceof KeyboardEvent && e.key !== 'Escape') return
        if (e instanceof MouseEvent && host.contains(e.target as Node)) return
        host.remove()
        window.removeEventListener('mousedown', dismiss)
        window.removeEventListener('contextmenu', dismiss)
        window.removeEventListener('keydown', dismiss)
        window.removeEventListener('resize', dismiss)
        window.removeEventListener('blur', dismiss)
      }
      // 延迟注册：同一右键序列的事件还在派发途中，立即挂上会被自己吞掉
      window.setTimeout(() => {
        window.addEventListener('mousedown', dismiss)
        window.addEventListener('contextmenu', dismiss)
        window.addEventListener('keydown', dismiss)
        window.addEventListener('resize', dismiss)
        window.addEventListener('blur', dismiss)
      }, 0)
    }

    const hitRelationship = (wx: number, wy: number): string | null => {
      // 沿三次贝塞尔采样，命中容差 = 屏幕 8px
      const tol = 8 / (graph.getZoom() || 1)
      for (const rel of propsRef.current.sheet.relationships ?? []) {
        const a = nodesRef.current.get(rel.end1Id)
        const b = nodesRef.current.get(rel.end2Id)
        if (!a || !b) continue
        const geo = relGeometry(a, b, getRelControls(propsRef.current.sheet)[rel.id])
        for (let i = 0; i <= 24; i++) {
          const [px, py] = pointOnRel(geo, i / 24)
          if (Math.hypot(wx - px, wy - py) <= tol) return rel.id
        }
      }
      return null
    }

    const openContextMenu = (cx: number, cy: number): void => {
      const p = propsRef.current
      const [wx, wy] = graph.getCanvasByClient([cx, cy])
      const arr = [...nodesRef.current.values()]
      let hitId: string | null = null
      for (let i = arr.length - 1; i >= 0; i--) {
        const n = arr[i]!
        if (wx >= n.x - n.w / 2 && wx <= n.x + n.w / 2 && wy >= n.y - n.h / 2 && wy <= n.y + n.h / 2) {
          hitId = n.id
          break
        }
      }
      let hit: CanvasContextHit
      if (hitId) {
        // 右键未选中的节点 = 先选中它；已在多选里则保持多选（菜单动作作用于整组）
        if (!p.selectedIds.includes(hitId)) p.onSelect(hitId, false)
        hit = { kind: 'topic', id: hitId, x: cx, y: cy }
      } else {
        const b = hitBoundary(wx, wy)
        const rid = b ? null : hitRelationship(wx, wy)
        if (b) {
          p.onSelectBoundary(b.ref)
          hit = { kind: 'boundary', parentId: b.ref.parentId, id: b.ref.id, x: cx, y: cy }
        } else if (rid) {
          p.onSelectRelationship(rid)
          hit = { kind: 'relationship', id: rid, x: cx, y: cy }
        } else {
          hit = { kind: 'canvas', x: cx, y: cy, worldX: wx, worldY: wy }
        }
      }
      const items = p.getContextMenu(hit)
      if (items.length > 0) showCtxMenu(cx, cy, items)
    }

    // ---- 平移手势：Space 按住 / 右键 / 中键拖（监听在挂载时就注册，不会漏事件） ----
    interface PanState {
      pointerId: number
      lastX: number
      lastY: number
    }
    const panRef: { current: PanState | null } = { current: null }
    const onPanDown = (e: PointerEvent): void => {
      const isPanButton = e.button === 1 || e.button === 2
      if (!gesture.spaceHeld && !isPanButton) return
      panRef.current = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY }
      const cv = container.querySelector('canvas')
      if (cv) cv.style.cursor = 'grabbing'
      if (isPanButton) document.body.style.userSelect = 'none'
    }
    const onPanMove = (e: PointerEvent): void => {
      const st = panRef.current
      if (!st || st.pointerId !== e.pointerId) return
      const dx = e.clientX - st.lastX
      const dy = e.clientY - st.lastY
      st.lastX = e.clientX
      st.lastY = e.clientY
      if (dx !== 0 || dy !== 0) void graph.translateBy([dx, dy], false)
    }
    const onPanUp = (e: PointerEvent): void => {
      const st = panRef.current
      if (!st || st.pointerId !== e.pointerId) return
      panRef.current = null
      document.body.style.userSelect = ''
      syncCursor()
    }
    container.addEventListener('pointerdown', onPanDown)
    window.addEventListener('pointermove', onPanMove)
    window.addEventListener('pointerup', onPanUp)
    window.addEventListener('pointercancel', onPanUp)

    const rightRef: { current: { x: number; y: number; moved: boolean } | null } = { current: null }
    const onRightDown = (e: PointerEvent): void => {
      if (e.button === 2) rightRef.current = { x: e.clientX, y: e.clientY, moved: false }
    }
    const onRightMove = (e: PointerEvent): void => {
      const st = rightRef.current
      if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 5) st.moved = true
    }
    const onRightUp = (e: PointerEvent): void => {
      const st = rightRef.current
      rightRef.current = null
      if (!st || st.moved) return
      openContextMenu(e.clientX, e.clientY)
    }
    const onCtxMenu = (e: MouseEvent): void => {
      e.preventDefault()
    }
    container.addEventListener('pointerdown', onRightDown)
    window.addEventListener('pointermove', onRightMove)
    window.addEventListener('pointerup', onRightUp)
    container.addEventListener('contextmenu', onCtxMenu)

    // ---- 框选多选（收割 11.md 起；1205/4-6.md：空白处左键直接拖出选区，Shift = 追加到现选区） ----
    let marqueeEl: HTMLDivElement | null = null
    const destroyMarquee = (): void => {
      marqueeEl?.remove()
      marqueeEl = null
    }
    graph.on('canvas:pointerdown', (event: IElementEvent) => {
      if (event.button !== 0) return
      const p = propsRef.current
      if (p.linkingFrom || p.editing || gesture.spaceHeld) return
      const additive = event.shiftKey
      const rect = container.getBoundingClientRect()
      const sx = event.client.x - rect.left
      const sy = event.client.y - rect.top
      let moved = false
      marqueeEl = document.createElement('div')
      marqueeEl.style.cssText =
        'position:absolute;display:none;pointer-events:none;z-index:55;border:1.5px solid #389BFF;background:rgba(56,155,255,0.10);border-radius:2px'
      container.appendChild(marqueeEl)
      const onMove = (e: PointerEvent): void => {
        const x2 = e.clientX - rect.left
        const y2 = e.clientY - rect.top
        if (!moved) {
          // 抖动阈值内不出选区：原地松开 = 普通点击，交给 canvas:click 清选择
          if (Math.hypot(x2 - sx, y2 - sy) < 5) return
          moved = true
          if (marqueeEl) marqueeEl.style.display = 'block'
        }
        if (!marqueeEl) return
        marqueeEl.style.left = `${Math.min(sx, x2)}px`
        marqueeEl.style.top = `${Math.min(sy, y2)}px`
        marqueeEl.style.width = `${Math.abs(x2 - sx)}px`
        marqueeEl.style.height = `${Math.abs(y2 - sy)}px`
      }
      const onUp = (e: PointerEvent): void => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        destroyMarquee()
        if (!moved) return
        const w1 = graph.getCanvasByClient([rect.left + sx, rect.top + sy])
        const w2 = graph.getCanvasByClient([e.clientX, e.clientY])
        const minX = Math.min(w1[0], w2[0])
        const maxX = Math.max(w1[0], w2[0])
        const minY = Math.min(w1[1], w2[1])
        const maxY = Math.max(w1[1], w2[1])
        const picked: string[] = []
        for (const n of nodesRef.current.values()) {
          if (n.x + n.w / 2 >= minX && n.x - n.w / 2 <= maxX && n.y + n.h / 2 >= minY && n.y - n.h / 2 <= maxY) {
            picked.push(n.id)
          }
        }
        propsRef.current.onSetSelection(additive ? [...propsRef.current.selectedIds, ...picked] : picked)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    })

    // ---- 滚轮统一（1205/4-6.md 真机实锤：Ctrl+滚轮缩放时视口漂移 / 触控板捏合不缩放） ----
    // 无修饰键 = 平移；Ctrl / ⌘（触控板捏合由系统合成带 ctrlKey 的 wheel）= 以光标为锚缩放、不平移。
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      // deltaMode：0 像素 / 1 行（约 16px）/ 2 页
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? container.clientHeight : 1
      const dx = e.deltaX * unit
      const dy = e.deltaY * unit
      if (e.ctrlKey || e.metaKey) {
        // 与 G6 zoom-canvas 同一条灵敏度曲线（sensitivity 0.6）
        const ratio = 1 + (Math.max(-50, Math.min(50, -dy)) * 0.6) / 100
        if (ratio !== 1) {
          // 锚点口径是「视口坐标」= 相对画布容器左上角的像素（client − 容器 rect），不是 client 坐标——
          // 传 client 坐标时 x 因容器贴左而为 0、y 整体偏掉顶栏高度（真机实测偏 137px）
          const rect = container.getBoundingClientRect()
          void graph.zoomTo(graph.getZoom() * ratio, false, [e.clientX - rect.left, e.clientY - rect.top])
        }
        return
      }
      void graph.translateBy([-dx, -dy], false)
    }
    container.addEventListener('wheel', onWheel, { passive: false })

    // ---- 联系线双控制手柄拖拽（收割 9.md G-04：实时改弧 + 松手写回 relControls） ----
    graph.on('edge:pointerdown', (event: IElementEvent) => {
      // 只有左键拖控制手柄（右键 / 中键拖 = 平移）
      if (event.button !== 0) return
      const eid = event.target?.id
      if (typeof eid !== 'string' || !eid.startsWith('rel-')) return
      const relId = eid.slice(4)
      if (propsRef.current.selectedRelId !== relId) return
      const [wx, wy] = worldPoint(event)
      const rel = propsRef.current.sheet.relationships?.find((r) => r.id === relId)
      if (!rel) return
      const a = nodesRef.current.get(rel.end1Id)
      const b = nodesRef.current.get(rel.end2Id)
      if (!a || !b) return
      const geo = relGeometry(a, b, getRelControls(propsRef.current.sheet)[relId])
      const which: 'cp1' | 'cp2' | null =
        Math.hypot(wx - geo.c1.x, wy - geo.c1.y) < 14 ? 'cp1' : Math.hypot(wx - geo.c2.x, wy - geo.c2.y) < 14 ? 'cp2' : null
      if (which) relDragRef.current = { relId, which }
    })
    const onWinRelMove = (e: PointerEvent): void => {
      const st = relDragRef.current
      if (!st) return
      const wp = graph.getCanvasByClient([e.clientX, e.clientY])
      const eid = `rel-${st.relId}`
      const data = graph.getEdgeData().find((d) => d.id === eid)
      if (!data) return
      const key = st.which === 'cp1' ? 'c1' : 'c2'
      graph.updateEdgeData([{ ...data, style: { ...data.style, [`${key}x`]: wp[0], [`${key}y`]: wp[1] } }])
    }
    const onWinRelUp = (e: PointerEvent): void => {
      const st = relDragRef.current
      relDragRef.current = null
      if (!st) return
      const rel = propsRef.current.sheet.relationships?.find((r) => r.id === st.relId)
      const a = rel ? nodesRef.current.get(rel.end1Id) : undefined
      const b = rel ? nodesRef.current.get(rel.end2Id) : undefined
      if (!rel || !a || !b) return
      const wp = graph.getCanvasByClient([e.clientX, e.clientY])
      const anchor = st.which === 'cp1' ? a : b
      propsRef.current.onSetRelControl(st.relId, st.which, wp[0] - anchor.x, wp[1] - anchor.y)
    }
    window.addEventListener('pointermove', onWinRelMove)
    window.addEventListener('pointerup', onWinRelUp)

    const reportZoom = (): void => {
      // a pending transform still lands its aftertransform while the graph is being torn
      // down: the camera is gone by then, and a stale instance must not report either
      if (graphRef.current !== graph) return
      let value: number
      try {
        value = graph.getZoom()
      } catch {
        return
      }
      propsRef.current.onZoomChanged(value)
    }
    // 手势缩放走 viewportchange；zoomTo / fitView 这类 API 变换不发它、只发 aftertransform（动画收尾时）
    graph.on('viewportchange', (_event: IViewportEvent) => reportZoom())
    graph.on('aftertransform', () => reportZoom())
    const onZoomTo = (e: Event): void => {
      const z = (e as CustomEvent<number>).detail
      if (typeof z === 'number' && z >= 0.15 && z <= 5) void graph.zoomTo(z)
    }
    window.addEventListener('chamind:zoom-to', onZoomTo)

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
      window.removeEventListener('pointermove', onWinPointerMove)
      window.removeEventListener('pointerup', onWinPointerUp)
      window.removeEventListener('pointermove', onWinRelMove)
      window.removeEventListener('pointerup', onWinRelUp)
      destroyOverlay()
      destroyMarquee()
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', () => {})
      container.removeEventListener('pointerdown', onPanDown)
      window.removeEventListener('pointermove', onPanMove)
      window.removeEventListener('pointerup', onPanUp)
      window.removeEventListener('pointercancel', onPanUp)
      container.removeEventListener('pointerdown', onRightDown)
      window.removeEventListener('pointermove', onRightMove)
      window.removeEventListener('pointerup', onRightUp)
      container.removeEventListener('contextmenu', onCtxMenu)
      container.removeEventListener('wheel', onWheel)
      document.querySelectorAll('.xm-ctx-menu').forEach((n) => n.remove())
      ro.disconnect()
      void graph.destroy()
      // StrictMode 双挂载残留：destroy 异步/失败会在容器里留下死层 canvas 吃掉输入（R48k/R48n 两轮实录）
      container.querySelectorAll('canvas').forEach((c) => c.remove())
      graphRef.current = null
    }
  }, [isTableView, hitBoundary, startOverlayEdit])

  // ---- Space 手势（1205/4-6.md：轻点 = 编辑选中主题，按住拖 = 平移）----
  // 独立 effect：树表视图没有 G6 实例，但 Space 仍不该滚动页面 / 误触残留焦点的 Ribbon 按钮。
  useEffect(() => {
    const lastPointer: [number, number] = [0, 0]
    let anchor: [number, number] | null = null
    const onTrack = (e: PointerEvent): void => {
      lastPointer[0] = e.clientX
      lastPointer[1] = e.clientY
    }
    const onSpaceDown = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return
      if (isEditableTarget(e.target)) return
      e.preventDefault()
      // 焦点残留在 Ribbon 按钮上时，Space 的 keyup 会「点」到那个按钮——先摘掉焦点
      const active = document.activeElement
      if (active instanceof HTMLElement && active !== document.body) active.blur()
      if (!gesture.spaceHeld) {
        gesture.spaceHeld = true
        anchor = [lastPointer[0], lastPointer[1]]
      }
      const cv = containerRef.current?.querySelector('canvas')
      if (cv) cv.style.cursor = 'grab'
    }
    const onSpaceUp = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || !gesture.spaceHeld) return
      gesture.spaceHeld = false
      const dragged = anchor ? Math.hypot(lastPointer[0] - anchor[0], lastPointer[1] - anchor[1]) >= 5 : false
      anchor = null
      const cv = containerRef.current?.querySelector('canvas')
      if (cv) cv.style.cursor = ''
      // 轻点（指针没拖动）= 编辑当前选中主题
      if (!dragged) {
        const p = propsRef.current
        const id = p.selectedIds.length > 0 ? p.selectedIds[p.selectedIds.length - 1]! : null
        if (id && !p.editing && !p.linkingFrom && !e.metaKey && !e.ctrlKey && !e.altKey) p.onStartEdit(id)
      }
    }
    const onBlur = (): void => {
      gesture.spaceHeld = false
      anchor = null
    }
    window.addEventListener('pointermove', onTrack)
    window.addEventListener('keydown', onSpaceDown)
    window.addEventListener('keyup', onSpaceUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('pointermove', onTrack)
      window.removeEventListener('keydown', onSpaceDown)
      window.removeEventListener('keyup', onSpaceUp)
      window.removeEventListener('blur', onBlur)
      gesture.spaceHeld = false
    }
  }, [])

  // 内联编辑高度校正：按 textarea 真实内容高度贴合（折行估计只给初值）
  useLayoutEffect(() => {
    const el = inlineEditorRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${el.scrollHeight}px`
  }, [editDraft, props.editing?.id])

  const commitOverlayEdit = useCallback((): void => {
    const cur = overlayRef.current
    overlayRef.current = null
    setOverlayEditState(null)
    if (cur) propsRef.current.onRenameOverlay(cur.target, cur.value.trim())
  }, [])

  // ---- data sync ----
  useEffect(() => {
    const graph = graphRef.current
    if (!graph || isTableView) return
    // aid 常鲜：挂载期赋值会被双挂载/重挂载时序甩到死实例上
    ;(window as unknown as { __chamindGraph?: Graph }).__chamindGraph = graph
    const numbering = computeNumberingMap(props.sheet.rootTopic)
    const result = computeSheetLayout(props.sheet, (topic, level) => {
      const m = computeTopicMetrics(topic, level, props.sheet, numbering)
      return { w: m.w, h: m.h }
    })
    layoutRef.current = result
    nodesRef.current = result.nodes
    const metricsMap = new Map<string, ReturnType<typeof computeTopicMetrics>>()
    for (const n of result.nodes.values()) {
      metricsMap.set(n.id, computeTopicMetrics(n.topic, n.level, props.sheet, numbering))
    }
    metricsRef.current = metricsMap
    setLayoutTick((t) => t + 1)
    graph.setData(
      buildGraphData(result, props.sheet, props.selectedIds, props.linkingFrom, hoveredId, props.searchQuery ?? '', props.selectedRelId ?? null, sheetConfig.handDrawn, sheetConfig.boundaryShape ?? 'roundedRect', sheetConfig.branchLineStyle, sheetConfig.lineTapering, props.editing?.id ?? null, props.focusRootId ?? null, props.selectedBoundary ?? null),
    )
    void graph.draw().then(() => {
      const container = containerRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      let outside = false
      for (const n of result.nodes.values()) {
        const client = graph.getClientByCanvas([n.x, n.y])
        if (client[0] < rect.left - 40 || client[0] > rect.right + 40 || client[1] < rect.top - 40 || client[1] > rect.bottom + 40) {
          outside = true
          break
        }
      }
      if (outside) void graph.fitCenter()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.sheet, props.revision, props.selectedIds, props.linkingFrom, hoveredId, isTableView, props.searchQuery, props.selectedRelId, sheetConfig.handDrawn, sheetConfig.boundaryShape, props.editing?.id, props.focusRootId, props.selectedBoundary])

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

  /** 编辑框里的 Tab：先提交，再交给 App 决定「新建子主题 / 升一级」（同一个 id，提交不会清掉它） */
  const commitAndTab = useCallback(
    (shift: boolean) => {
      const p = propsRef.current
      if (!p.editing) return
      const id = p.editing.id
      const text = editDraft.trim()
      if (text.length === 0) {
        p.onCancelEdit()
        return
      }
      p.onCommitEdit(id, text)
      p.onEditTab(id, shift)
    },
    [editDraft],
  )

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
      focusNode: (id: string) => {
        const g = graphRef.current
        if (!g) return
        try {
          void g.focusElement(id, { duration: 200 })
        } catch {
          /* element may be momentarily absent during relayout */
        }
      },
      nodeScreenBox,
      getNodeBoxes: () =>
        focusVisibleIds(propsRef.current)
          .map((id) => nodesRef.current.get(id))
          .filter((n): n is PositionedTopic => Boolean(n))
          .map((n) => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.h, level: n.level })),
      revealNode: (id: string) => {
        const g = graphRef.current
        const container = containerRef.current
        const box = nodeScreenBox(id)
        if (!g || !container || !box) return
        const margin = 24
        const out =
          box.left < margin ||
          box.top < margin ||
          box.left + box.width > container.clientWidth - margin ||
          box.top + box.height > container.clientHeight - margin
        if (!out) return
        try {
          void g.focusElement(id, { duration: 200 })
        } catch {
          /* element may be momentarily absent during relayout */
        }
      },
      openOverlayEdit: (target: OverlayRef) => startOverlayEdit(target),
    }),
    [startOverlayEdit],
  )

  // ---- render ----
  if (isTableView) {
    return (
      <div className="chamind-canvas-wrap">
        <TreeTableView
          sheet={props.sheet}
          selectedIds={props.selectedIds}
          onSelect={props.onSelect}
          onCommitTitle={props.onCommitEdit}
          mutateSheet={props.mutateSheet}
          onToggleTodo={props.onToggleTodo}
        />
      </div>
    )
  }

  void layoutTick
  const editBox = props.editing ? nodeScreenBox(props.editing.id) : null
  const editNode = props.editing ? nodesRef.current.get(props.editing.id) : null
  const editMetrics = props.editing ? metricsRef.current.get(props.editing.id) : null
  const editVisual =
    editNode && props.editing
      ? resolveTopicVisual(editNode.topic, editNode.level, editNode.branchIndex, props.sheet, editNode.isDetached ?? false, editNode.isSummary ?? false)
      : null
  const viewW = containerRef.current?.clientWidth ?? 0
  const editorBox =
    editBox && editNode && editMetrics && editVisual
      ? inlineEditorBox({ box: editBox, node: editNode, metrics: editMetrics, visual: editVisual, draft: editDraft, viewW })
      : null

  return (
    <div className="chamind-canvas-wrap">
      {props.linkingFrom ? <div className="chamind-linking-hint">{props.linkingHint}</div> : null}
      <div
        ref={containerRef}
        className={`chamind-canvas${sheetConfig.handDrawn ? ' is-hand-drawn' : ''}`}
        style={{ background: sheetConfig.canvasBg }}
      />
      {props.editing && editVisual && editorBox ? (
        <textarea
          ref={inlineEditorRef}
          className="chamind-inline-editor"
          autoFocus
          value={editDraft}
          onChange={(e) => setEditDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            e.stopPropagation()
            // 输入法合成中的 Enter / Tab / Escape 是给输入法的（确认拼音、翻页…），不是编辑命令——
            // 真机实测合成中按 Enter 收到 key='Enter' 且 isComposing=true，不拦的话中文每确认一个词编辑就结束
            if (e.nativeEvent.isComposing) return
            // Tab 必须拦：不拦的话默认行为把焦点甩到下一个可聚焦元素（检查器页签），编辑被 blur 提交、
            // 新子主题也没建——真机实测「在编辑框里按 Tab 焦点跳到右侧栏」
            if (e.key === 'Tab') {
              e.preventDefault()
              if (editDraft.trim()) commitAndTab(e.shiftKey)
              else props.onCancelEdit()
            } else if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              commitEdit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              props.onCancelEdit()
            }
          }}
          style={{
            left: editorBox.left,
            top: editorBox.top,
            width: editorBox.width,
            height: editorBox.height,
            padding: editorBox.padding,
            fontSize: editorBox.fontSize,
            lineHeight: `${editorBox.lineHeight}px`,
            fontWeight: editVisual.fontWeight,
            fontFamily: editVisual.fontFamily,
            fontStyle: editVisual.italic ? 'italic' : 'normal',
            textAlign: editorBox.textAlign,
            // 修复：背景跟随节点填充色——暗底白字节点（root 等）若配恒白背景会白字白底不可读
            background: (() => {
              const v = editVisual
              return v.fill && v.fill !== 'transparent' && v.fill !== 'none' ? v.fill : '#ffffff'
            })(),
            color: editVisual.textColor,
          }}
        />
      ) : null}
      {overlayEdit ? (
        <input
          className="chamind-inline-editor chamind-overlay-editor"
          autoFocus
          value={overlayEdit.value}
          placeholder={props.overlayPlaceholder}
          onChange={(e) => {
            const cur = overlayRef.current
            if (cur) setOverlayEdit({ ...cur, value: e.target.value })
          }}
          onBlur={commitOverlayEdit}
          onKeyDown={(e) => {
            e.stopPropagation()
            // 输入法合成中的 Enter / Escape 是给输入法的，不是提交 / 取消改名
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              commitOverlayEdit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              overlayRef.current = null
              setOverlayEditState(null)
            }
          }}
          style={
            overlayEdit.target.kind === 'relationship'
              ? { left: overlayEdit.left - 110, top: overlayEdit.top - 14, width: 220, height: 28, fontSize: 11.5, fontWeight: 600, textAlign: 'center' }
              : { left: overlayEdit.left, top: overlayEdit.top, width: 220, height: 22, fontSize: 11.5, fontWeight: 600 }
          }
        />
      ) : null}
    </div>
  )
})

// ---- helpers ---------------------------------------------------------------

function findTitle(sheet: XMindSheet, id: string): string {
  return findTopic(sheet.rootTopic, id)?.title ?? ''
}

// ---- graph data building ---------------------------------------------------

function buildGraphData(
  result: SheetLayoutResult,
  sheet: XMindSheet,
  selectedIds: string[],
  linkingFrom: string | null,
  hoveredId: string | null,
  searchQuery: string,
  selectedRelId: string | null,
  handDrawn: boolean,
  boundaryShape: string,
  branchLineStyle: 'curve' | 'roundedElbow' | 'elbow' | 'straight' | 'bSpline' | 'arc',
  lineTapering: boolean,
  editingId: string | null,
  focusRootId: string | null,
  selectedBoundary: BoundaryRef | null,
): GraphData {
  const selectedSet = new Set(selectedIds)
  const q = searchQuery.trim().toLowerCase()
  const numbering = computeNumberingMap(sheet.rootTopic)
  // 待办汇总整表算一次（按根对象身份记忆），逐节点只做查表
  const todoProgress = computeTodoProgressMap(sheet.rootTopic)

  // 收割 14.md：分支聚焦——只保留 focusRoot 子树（世界坐标不变，视觉收进分支）
  let focusSet: Set<string> | null = null
  if (focusRootId && focusRootId !== sheet.rootTopic.id) {
    const findSubtree = (t: XMindTopic): Set<string> | null => {
      if (t.id === focusRootId) {
        const out = new Set<string>()
        const walk = (x: XMindTopic): void => {
          out.add(x.id)
          for (const c of x.children?.attached ?? []) walk(c)
          for (const c of x.children?.detached ?? []) walk(c)
          for (const c of x.children?.summary ?? []) walk(c)
        }
        walk(t)
        return out
      }
      for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
        const hit = findSubtree(c)
        if (hit) return hit
      }
      return null
    }
    focusSet = findSubtree(sheet.rootTopic)
  }
  const visible = (id: string): boolean => !focusSet || focusSet.has(id)

  const nodes: GraphData['nodes'] = []
  const edges: GraphData['edges'] = []

  // 节点
  for (const n of result.nodes.values()) {
    if (!visible(n.id)) continue
    const metrics = computeTopicMetrics(n.topic, n.level, sheet, numbering)
    const v = resolveTopicVisual(n.topic, n.level, n.branchIndex, sheet, n.isDetached ?? false, n.isSummary ?? false)
    const extras = n.topic as XMindTopic & {
      stickerId?: string
      imageDataUrl?: string
      calloutText?: string
    }
    const todoView = resolveTodoView(n.topic, todoProgress.get(n.id))
    const isEditing = editingId === n.id
    // 搜索命中：标题 / 标签 / 标记（G12：按标记或标签筛选时其余节点暗化）
    const matches = topicMatchesQuery(n.topic, q)
    nodes.push({
      id: n.id,
      type: 'chamind-topic',
      style: {
        x: n.x,
        y: n.y,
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
        underlineText: v.underlineText,
        strikethrough: v.strikethrough,
        textAlign: v.textAlign,
        radius: v.radius,
        lines: metrics.lines,
        lineHeight: metrics.lineHeight,
        leftSlotW: metrics.leftSlotW,
        rightSlotW: metrics.rightSlotW,
        // 盒子的内容内边距（标准文件按角色标定；绘制侧与测量同源）
        padX: metrics.padX,
        padY: metrics.padY,
        imageH: metrics.imageH,
        imageW: metrics.imageW,
        imageDataUrl: resolveImageSource(n.topic.image?.src)?.dataUrl ?? extras.imageDataUrl,
        labelPillH: metrics.labelPillH,
        labelsText: (n.topic.labels ?? []).join(' · ') || undefined,
        stickerId: extras.stickerId,
        markerIds: n.topic.markers?.map((mk) => mk.markerId),
        // 复选框呈现态：自身勾选，或子待办的完成度汇总（父任务没有自己的复选框也显示进度）
        todoEnabled: todoView.state !== 'none',
        todoChecked: todoView.state === 'checked',
        todoState: todoView.state,
        todoRatio: todoView.ratio,
        hasNotes: Boolean(n.topic.notes?.plain?.content),
        hasHref: Boolean(n.topic.href),
        formulaText: formulaOf(n.topic),
        selected: selectedSet.has(n.id) || linkingFrom === n.id,
        hovered: hoveredId === n.id,
        isEditing,
        dimmed: q !== '' && !matches,
        handDrawn,
        hasIncomingUnderline: v.shape === 'underline',
        folded: n.isFolded ?? false,
        hiddenCount: n.hiddenCount ?? 0,
        side: n.side === -1 ? -1 : 1,
        // 折叠 / 快捷加子控件锚点（纵向朝下、括号图朝上、其余随侧），与点击命中同源
        foldAnchor: foldAnchorOf(n),
        hasChildren: (n.topic.children?.attached?.length ?? 0) > 0,
        isRoot: n.level === 0,
      },
    })
  }

  // 边（kind-tagged，端点本层解算）
  for (const e of result.edges) {
    if (!visible(e.sourceId) || !visible(e.targetId)) continue
    const p = result.nodes.get(e.sourceId)
    const c = result.nodes.get(e.targetId)
    if (!p || !c) continue
    const v = resolveTopicVisual(c.topic, c.level, c.branchIndex, sheet, c.isDetached ?? false, c.isSummary ?? false)
    // 端点解算与 SVG 导出 / 缩略图同源（chamind-layout.resolveEdgeEndpoints）
    const { sx, sy, tx, ty, targetUnderlineEndX } = resolveEdgeEndpoints(e, p, c, v.shape)
    const branchLine = resolveBranchLineStyle(p.topic, c.topic, c.level, c.branchIndex, sheet, c.isDetached ?? false, c.isSummary ?? false)
    edges.push({
      id: e.id,
      source: e.sourceId,
      target: e.targetId,
      type: 'chamind-edge',
      style: {
        sx,
        sy,
        tx,
        ty,
        targetUnderlineEndX,
        edgeKind: e.kind,
        ribX: e.ribAnchor?.x,
        ribY: e.ribAnchor?.y,
        tapered: lineTapering && e.kind === 'mindmap' && e.sourceLevel === 0,
        // 颜色 / 线宽 / 线型：子主题显式设置 > 父主题显式设置 > 层级默认（resolveBranchLineStyle）
        lineStyle: branchLine.lineStyle,
        branchColor: branchLine.color,
        branchWidth: branchLine.width,
        dimmed: q !== '' && !topicMatchesQuery(c.topic, q) && !topicMatchesQuery(p.topic, q),
      },
    })
  }

  // decorations（标准主题：外框/概要括号的色、线宽、虚线取 theme 块的角色样式，见 resolveStandardDecoration）
  const stdDecor = (() => {
    const std = standardThemeOf(sheet)
    return std
      ? {
          boundary: resolveStandardDecoration(std, 'boundary'),
          summary: resolveStandardDecoration(std, 'summary'),
        }
      : null
  })()
  for (const d of result.decorations) {
    if (d.ownerId && !visible(d.ownerId)) continue
    const isBrace = d.kind === 'summary-bracket' || d.kind === 'brace-curly'
    const dec = stdDecor ? (isBrace ? stdDecor.summary : d.kind === 'boundary-box' ? stdDecor.boundary : null) : null
    // 气泡标注：填充 / 文字色 / 字号取 calloutTopic 角色（标准文件）或黄色便签（自有主题）。
    // 此前画布侧直接 continue 掉这类 deco——标注只进 SVG 导出、画布上根本不显示（7.md 复审抓到）
    const callout = d.kind === 'callout-bubble' ? resolveCalloutVisual(sheet, result.nodes.get(d.ownerId ?? '')?.level ?? 1, d.branchIndex) : null
    const accent = dec ? dec.color : DECO_COLOR
    nodes.push({
      id: d.id,
      type: 'chamind-deco',
      zIndex: d.kind === 'boundary-box' ? -2 : 1,
      style: {
        x: d.x,
        y: d.y,
        decoKind: d.kind,
        boxW: d.w,
        boxH: d.h,
        pathD: d.pathD,
        color: accent,
        title: d.title,
        side: d.side ?? 1,
        boundaryShape: d.kind === 'boundary-box' ? boundaryShape : undefined,
        selected: d.kind === 'boundary-box' && selectedBoundary?.id === d.id.replace(/^boundary-/, ''),
        ...(callout
          ? { fill: callout.fill, textColor: callout.textColor, fontSize: callout.fontSize, fontWeight: callout.fontWeight }
          : {}),
        ...(d.kind === 'boundary-box' && dec ? { ringWidth: dec.width, ringDash: dec.dash ? [6, 4] : [] } : {}),
        ...(isBrace && dec ? { strokeWidth: dec.width } : {}),
      },
    })
  }

  // 跨分支联系线
  for (const rel of sheet.relationships ?? []) {
    if (!visible(rel.end1Id) || !visible(rel.end2Id)) continue
    const a = result.nodes.get(rel.end1Id)
    const b = result.nodes.get(rel.end2Id)
    if (!a || !b) continue
    // 端点 / 控制点几何与命中、手柄拖拽、就地改名同源（relGeometry）
    // 控制点：正版 controlPoints + 用户拖过的手柄（getRelControls 合并）——与命中 / 拖柄 / SVG 导出同源
    const geo = relGeometry(a, b, getRelControls(sheet)[rel.id])
    const std = standardThemeOf(sheet)
    // 标准文件：色 / 线宽 / 虚线 / 两端箭头取 theme.relationship 角色 + 该联系线自己的样式；自有主题沿用琥珀虚线 + 开口箭头
    const relStyle = std ? resolveStandardRelationship(sheet, std, rel) : null
    edges.push({
      id: `rel-${rel.id}`,
      source: rel.end1Id,
      target: rel.end2Id,
      type: 'chamind-rel',
      zIndex: 3,
      style: {
        sx: geo.p1.x,
        sy: geo.p1.y,
        tx: geo.p2.x,
        ty: geo.p2.y,
        relColor: relStyle?.color,
        ...(relStyle ? { relWidth: relStyle.width, relDash: relStyle.dash, relBeginArrow: relStyle.beginArrow, relEndArrow: relStyle.endArrow } : {}),
        c1x: geo.c1.x,
        c1y: geo.c1.y,
        c2x: geo.c2.x,
        c2y: geo.c2.y,
        relTitle: rel.title,
        selected: selectedRelId === rel.id,
      },
    })
  }

  return { nodes, edges }
}

// ---- 1205/4-6.md 收割的画布侧 helper -----------------------------------------

interface OverlayEdit {
  target: OverlayRef
  value: string
  left: number
  top: number
}

/** 子树全部主题 id（attached / detached / summary 一并递归——概要主题自己也能挂子主题） */
function subtreeIds(t: XMindTopic): string[] {
  const out: string[] = []
  const walk = (x: XMindTopic): void => {
    out.push(x.id)
    for (const c of x.children?.attached ?? []) walk(c)
    for (const c of x.children?.detached ?? []) walk(c)
    for (const c of x.children?.summary ?? []) walk(c)
  }
  walk(t)
  return out
}

/** 当前画布上实际画出来的节点：分支聚焦时只有聚焦子树（与 buildGraphData 的 visible 同口径） */
function focusVisibleIds(p: ChamindCanvasProps): string[] {
  const focusId = p.focusRootId ?? null
  const root = p.sheet.rootTopic
  if (!focusId || focusId === root.id) return subtreeIds(root)
  const start = findTopic(root, focusId)
  return start ? subtreeIds(start) : []
}

/** 边界 id → {parentId, id}：layout 的 decoration 只带 boundary 自身 id，归属主题要回表里找 */
function findBoundaryOwner(root: XMindTopic, boundaryId: string): BoundaryRef | null {
  let found: BoundaryRef | null = null
  const walk = (t: XMindTopic): void => {
    if (found) return
    if (t.boundaries?.some((b) => b.id === boundaryId)) {
      found = { parentId: t.id, id: boundaryId }
      return
    }
    // 概要子树里的主题同样能带外框（它是真实主题）
    for (const list of ['attached', 'detached', 'summary'] as const) {
      for (const c of t.children?.[list] ?? []) walk(c)
    }
  }
  walk(root)
  return found
}

type TopicControlHit = { kind: 'todo' } | { kind: 'marker'; markerId: string } | { kind: 'notes' | 'href' | 'formula' }

/** 节点上的复选框 / 标记 / 角标命中（命中矩形与渲染同源：contentLayoutOfTopic，节点局部坐标） */
function hitTopicControl(
  node: PositionedTopic,
  metrics: TopicBoxLayoutMetrics | undefined,
  wx: number,
  wy: number,
  sheet: XMindSheet,
): TopicControlHit | null {
  if (!metrics) return null
  const v = resolveTopicVisual(node.topic, node.level, node.branchIndex, sheet, node.isDetached ?? false, node.isSummary ?? false)
  const layout = contentLayoutOfTopic(node.topic, metrics, v.shape, node.level === 0)
  const lx = wx - node.x
  const ly = wy - node.y
  const near = (r: SlotRect | null, pad: number): boolean =>
    Boolean(r) && lx >= r!.x - pad && lx <= r!.x + r!.w + pad && ly >= r!.y - pad && ly <= r!.y + r!.h + pad
  if (layout.todo && near(layout.todo, 3)) return { kind: 'todo' }
  for (const c of layout.markerCircles) {
    if (Math.hypot(lx - c.cx, ly - c.cy) <= c.r + 2) return { kind: 'marker', markerId: c.id }
  }
  if (layout.formula && near(layout.formula, 3)) return { kind: 'formula' }
  if (layout.note && near(layout.note, 3)) return { kind: 'notes' }
  if (layout.href && near(layout.href, 3)) return { kind: 'href' }
  return null
}

interface InlineEditorInput {
  box: { left: number; top: number; width: number; height: number; zoom: number }
  node: PositionedTopic
  metrics: TopicBoxLayoutMetrics
  visual: ResolvedTopicVisual
  draft: string
  viewW: number
}

/**
 * 内联编辑框的几何（1205/4-6.md：此前写死成节点盒——追加的长文本看不见）。
 * 字号 = 节点视觉字号 × 缩放；宽度随最长行增长、到上限后折行；高度按折行数给初值，
 * 真实高度由 useLayoutEffect 用 scrollHeight 校正。
 */
function inlineEditorBox(input: InlineEditorInput): {
  left: number
  top: number
  width: number
  height: number
  padding: string
  fontSize: number
  lineHeight: number
  textAlign: 'left' | 'center' | 'right'
} {
  const zoom = input.box.zoom
  const fontSize = Math.max(9, input.visual.fontSize * zoom)
  const lineHeight = input.metrics.lineHeight * zoom
  const layout = contentLayoutOfTopic(input.node.topic, input.metrics, input.visual.shape, input.node.level === 0)
  const padX = layout.padX * zoom
  const measure = (text: string): number => textWidth(text, fontSize, input.visual.fontWeight, input.visual.fontFamily)
  const lines = input.draft.length > 0 ? input.draft.split('\n') : [' ']
  const widest = Math.max(...lines.map(measure))
  const maxWidth = Math.max(160, Math.min(560 * zoom, input.viewW - 16))
  const width = Math.min(maxWidth, Math.max(input.box.width, widest + padX * 2 + 4))
  const innerW = Math.max(40, width - padX * 2)
  // 折行行数：逐字累加宽度（CJK 与拉丁都适用）
  let rows = 0
  for (const line of lines) {
    let used = 0
    rows += 1
    for (const ch of line) {
      const w = measure(ch)
      if (used > 0 && used + w > innerW) {
        rows += 1
        used = 0
      }
      used += w
    }
  }
  const height = Math.max(input.box.height, rows * lineHeight + 6)
  // 水平：居中排版的节点让编辑框对齐节点中心；左对齐的让文字起点不动
  const left = input.visual.textAlign === 'center' ? input.box.left + input.box.width / 2 - width / 2 : input.box.left
  const titleCenterY = input.box.top + (input.node.h / 2 + layout.rowCy) * zoom
  return {
    left: input.viewW > 0 ? Math.max(4, Math.min(left, input.viewW - width - 4)) : left,
    top: Math.max(4, titleCenterY - height / 2),
    width,
    height,
    padding: `3px ${padX}px`,
    fontSize,
    lineHeight,
    textAlign: input.visual.textAlign,
  }
}
