import { parseRootBranchLayout, relationshipControlOffsets } from '@chaoffice/chamind-core'
import type { Measure, XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
import { calloutBubbleBox, calloutTextOf, getSheetConfig, resolveCalloutVisual, type TopicShape } from './theme'

export interface PositionedTopic {
  id: string
  topic: XMindTopic
  x: number
  y: number
  w: number
  h: number
  level: number
  branchIndex: number
  side: 1 | -1
  structureKind: string
  isDetached?: boolean
  isSummary?: boolean
  isFolded?: boolean
  hiddenCount?: number
  parentId?: string
}

export interface LayoutEdge {
  id: string
  sourceId: string
  targetId: string
  sourceLevel: number
  side: 1 | -1
  kind: 'mindmap' | 'logic' | 'brace' | 'orgchart' | 'tree' | 'fishbone-rib' | 'fishbone-sub' | 'timeline'
  ribAnchor?: { x: number; y: number }
  /** 缩进树专用：本条连线的竖干起点（首子=父底，其余=上一个兄弟的中线），竖干按分支分段着色 */
  treeTopY?: number
}

export interface LayoutDecoration {
  id: string
  kind: 'brace-curly' | 'fish-spine' | 'timeline-spine' | 'summary-bracket' | 'boundary-box' | 'callout-bubble'
  x: number
  y: number
  w: number
  h: number
  pathD?: string
  side?: 1 | -1
  branchIndex: number
  title?: string
  ownerId?: string
}

export interface SheetLayoutResult {
  nodes: Map<string, PositionedTopic>
  edges: LayoutEdge[]
  decorations: LayoutDecoration[]
}

function classifyStructure(cls?: string): { kind: string; dir: 1 | -1 | 0 } {
  const s = cls ?? 'org.xmind.ui.map.unbalanced'
  if (s.includes('logic.left')) return { kind: 'logic', dir: -1 }
  if (s.includes('logic')) return { kind: 'logic', dir: 1 }
  if (s.includes('brace.left')) return { kind: 'brace', dir: -1 }
  if (s.includes('brace')) return { kind: 'brace', dir: 1 }
  if (s.includes('org-chart.up')) return { kind: 'orgchart', dir: -1 }
  if (s.includes('org-chart')) return { kind: 'orgchart', dir: 1 }
  if (s.includes('tree.left')) return { kind: 'tree', dir: -1 }
  if (s.includes('tree')) return { kind: 'tree', dir: 1 }
  if (s.includes('fishbone.right')) return { kind: 'fishbone', dir: -1 }
  if (s.includes('fishbone')) return { kind: 'fishbone', dir: 1 }
  if (s.includes('timeline.vertical')) return { kind: 'timeline-v', dir: 1 }
  if (s.includes('timeline')) return { kind: 'timeline-h', dir: 1 }
  return { kind: 'mindmap', dir: 0 }
}

function countDescendants(t: XMindTopic): number {
  const ch = t.children?.attached ?? []
  return ch.reduce((acc, c) => acc + 1 + countDescendants(c), 0)
}

/**
 * 花括号路径（节点局部坐标）。x = 上下括钩所在列，括尖朝 dir 方向伸出 width。
 * 1205/2.md 真机缺陷：旧实现总宽写死 14px——括住 3~4 个分支（200px+ 高）时看上去
 * 就是一条细直线，只有两端一点小钩
 */
function curlyBracePath(x: number, yTop: number, yBot: number, dir: 1 | -1, width = 22): string {
  const mid = (yTop + yBot) / 2
  const h = Math.abs(yBot - yTop)
  const w = Math.max(12, Math.min(width, h * 0.9))
  const stem = x + dir * w * 0.58
  const r = Math.min(9, h / 4, w * 0.34)
  const r2 = Math.min(8, h / 4, w * 0.42)
  return [
    `M ${x} ${yTop}`,
    `Q ${stem} ${yTop} ${stem} ${yTop + r}`,
    `L ${stem} ${mid - r2}`,
    `Q ${stem} ${mid} ${x + dir * w} ${mid}`,
    `Q ${stem} ${mid} ${stem} ${mid + r2}`,
    `L ${stem} ${yBot - r}`,
    `Q ${stem} ${yBot} ${x} ${yBot}`,
  ].join(' ')
}

export interface EdgeEndpoints {
  sx: number
  sy: number
  tx: number
  ty: number
  /** 下划线形子主题：连线贯通到下划线右端的 x（无则不画贯通段） */
  targetUnderlineEndX?: number
}

/**
 * 连线端点本层解算——画布 / SVG 导出 / 缩略图的单一事实源。
 * 1205/2.md 之前画布与导出各写一份且已漂移（导出的树图是斜线、折线一律画成曲线）。
 */
// ---- 联系线几何（单一事实源：画布数据 / 命中 / 手柄拖拽 / 就地改名都从这里取） ----

/** 用户拖过的控制点偏移（chamindConfig.relControls[relId]），相对各自端点 */
export interface RelControlOffset {
  dx: number
  dy: number
}
export type RelControls = Record<string, { cp1?: RelControlOffset; cp2?: RelControlOffset }>

/**
 * 联系线的控制点偏移——画布 / SVG 导出 / 命中 / 手柄拖拽共用：
 * 先取正版的 `relationship.controlPoints`（官方 SDK：两个键 '0' / '1'，各是相对**各自端点中心**的偏移，
 * 此前完全不读，正版调好弧度的联系线打开即打回默认拱形），再叠用户在 chaMind 里拖过的手柄（逐端覆盖）。
 */
export function getRelControls(sheet: XMindSheet): RelControls {
  const out: RelControls = {}
  for (const rel of sheet.relationships ?? []) {
    const cp = relationshipControlOffsets(rel)
    if (cp.cp1 || cp.cp2) out[rel.id] = cp
  }
  const user = (sheet as unknown as { chamindConfig?: { relControls?: RelControls } }).chamindConfig?.relControls ?? {}
  for (const [id, v] of Object.entries(user)) out[id] = { ...out[id], ...v }
  return out
}

export interface RelGeometry {
  /** 端点（两主题中心）与两个控制点，世界坐标 */
  p1: { x: number; y: number }
  p2: { x: number; y: number }
  c1: { x: number; y: number }
  c2: { x: number; y: number }
}

/**
 * 默认控制点按端点相对位置自适应。
 * 竖向排列的主题（上下相邻的同级分支——联系线最常见的两端）控制点往侧面弯出去：否则这条线正好
 * 竖着从两个节点中心穿过、大半被节点盖住，点不中也就选不中（真机实测，只有露出节点的两小段可点）。
 * 横向为主的排列走对称拱形：两端控制点各朝对方收 1/4 水平距、同时上抬。
 * （1205 第一遍审查目检：此前第二个控制点写成「终点 + 0.75·dx」，越过终点一大截，曲线是歪的，
 *   中点落进终点节点的框里——联系线的标签药丸整块压在节点下面。）
 */
function defaultRelControls(
  a: { x: number; y: number; w?: number; h?: number },
  b: { x: number; y: number; w?: number; h?: number },
): { cp1: RelControlOffset; cp2: RelControlOffset } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (Math.abs(dy) <= Math.abs(dx)) {
    // 中点上浮 = 0.75 × 抬升量：要盖过较高那个节点的半高，再给标签药丸（半高 10）留出余量
    const lift = (Math.max(a.h ?? 40, b.h ?? 40) / 2 + 30) / 0.75
    return { cp1: { dx: dx * 0.25, dy: -lift }, cp2: { dx: -dx * 0.25, dy: -lift } }
  }
  // 朝分支外侧弯（右支朝右、左支朝左；跨中线取两端平均 x 的方向）
  const side = (a.x + b.x) / 2 >= 0 ? 1 : -1
  // 中点偏移 = 0.75k：要露出较宽的那个节点再留 20px
  const reach = (Math.max(a.w ?? 120, b.w ?? 120) / 2 + 20) / 0.75
  const k = Math.max(90, Math.min(reach, Math.abs(dy) * 1.4 + 40, 260))
  return { cp1: { dx: side * k, dy: dy * 0.25 }, cp2: { dx: side * k, dy: -dy * 0.25 } }
}

export function relGeometry(
  a: { x: number; y: number; w?: number; h?: number },
  b: { x: number; y: number; w?: number; h?: number },
  cfg?: { cp1?: RelControlOffset; cp2?: RelControlOffset },
): RelGeometry {
  const fallback = defaultRelControls(a, b)
  const cp1 = cfg?.cp1 ?? fallback.cp1
  const cp2 = cfg?.cp2 ?? fallback.cp2
  return {
    p1: { x: a.x, y: a.y },
    p2: { x: b.x, y: b.y },
    c1: { x: a.x + cp1.dx, y: a.y + cp1.dy },
    c2: { x: b.x + cp2.dx, y: b.y + cp2.dy },
  }
}

/** 三次贝塞尔上 t 处的点（t ∈ 0..1） */
export function pointOnRel(geo: RelGeometry, t: number): [number, number] {
  const u = 1 - t
  return [
    u * u * u * geo.p1.x + 3 * u * u * t * geo.c1.x + 3 * u * t * t * geo.c2.x + t * t * t * geo.p2.x,
    u * u * u * geo.p1.y + 3 * u * u * t * geo.c1.y + 3 * u * t * t * geo.c2.y + t * t * t * geo.p2.y,
  ]
}

/** 联系线中点（标签 / 就地改名输入框的位置） */
export function relMidpoint(geo: RelGeometry): [number, number] {
  return pointOnRel(geo, 0.5)
}

export function resolveEdgeEndpoints(e: LayoutEdge, p: PositionedTopic, c: PositionedTopic, targetShape: TopicShape): EdgeEndpoints {
  const side = e.side
  const isUnderlineTarget = targetShape === 'underline'
  let sx = p.x
  let sy = p.y
  let tx = c.x
  let ty = c.y
  let targetUnderlineEndX: number | undefined
  if (e.kind === 'mindmap' || e.kind === 'logic' || e.kind === 'brace') {
    sx = p.x + side * (p.w / 2)
    sy = p.y
    if (isUnderlineTarget) {
      tx = c.x - side * (c.w / 2)
      ty = c.y + c.h / 2 - 1
      targetUnderlineEndX = c.x + side * (c.w / 2)
    } else {
      tx = c.x - side * (c.w / 2)
      ty = c.y
    }
  } else if (e.kind === 'orgchart') {
    const down = c.y > p.y
    sx = p.x
    sy = p.y + (down ? p.h / 2 : -p.h / 2)
    tx = c.x
    ty = c.y + (down ? -c.h / 2 : c.h / 2)
  } else if (e.kind === 'tree') {
    // 缩进树：竖干走「父外侧 + 12」，再横进子节点外侧中点。1205/2.md 真机缺陷：旧实现竖干
    // 在父中线右 8px、横段终点是子节点顶边中点——竖干从后面所有分支框和子主题身上穿过
    sx = p.x - side * (p.w / 2) + side * 12
    sy = e.treeTopY ?? p.y + p.h / 2
    tx = c.x - side * (c.w / 2)
    ty = isUnderlineTarget ? c.y + c.h / 2 - 1 : c.y
    if (isUnderlineTarget) targetUnderlineEndX = c.x + side * (c.w / 2)
  } else if (e.kind === 'fishbone-rib' || e.kind === 'fishbone-sub' || e.kind === 'timeline') {
    sx = e.ribAnchor?.x ?? p.x
    sy = e.ribAnchor?.y ?? p.y
    if (e.kind === 'timeline' && Math.abs(sy - c.y) > 1) {
      // 横向时间轴：刻度竖直落到里程碑的近端中点（旧实现斜拉到里程碑左缘）
      tx = sx
      ty = c.y + (c.y < sy ? c.h / 2 : -c.h / 2)
    } else {
      tx = c.x + (sx > c.x ? c.w / 2 : -c.w / 2)
      ty = c.y
    }
  }
  return { sx, sy, tx, ty, targetUnderlineEndX }
}

/** 纵向结构：子主题向下展开，折叠 / 快捷加子控件锚点朝下 */
export const VERTICAL_FOLD_KINDS: ReadonlySet<string> = new Set(['orgchart', 'timeline-v', 'treetable', 'spreadsheet'])

/**
 * 折叠 / 快捷加子控件的锚点朝向（渲染与命中测试共用）：
 * 纵向结构朝下；括号图里带未折叠子主题的节点朝上（侧向控件会压住花括号，1205/2.md）；其余随分支侧
 */
export function foldAnchorOf(n: Pick<PositionedTopic, 'structureKind' | 'side' | 'isFolded' | 'topic'>): 'down' | 'above' | 'right' | 'left' {
  if (VERTICAL_FOLD_KINDS.has(n.structureKind)) return 'down'
  if (n.structureKind === 'brace' && !n.isFolded && (n.topic.children?.attached?.length ?? 0) > 0) return 'above'
  return n.side === -1 ? 'left' : 'right'
}

export function computeSheetLayout(sheet: XMindSheet, measure: Measure): SheetLayoutResult {
  const nodes = new Map<string, PositionedTopic>()
  const edges: LayoutEdge[] = []
  const decorations: LayoutDecoration[] = []

  // 收割 11.md：分支间距三档（紧凑 0.78 / 适中 1 / 宽松 1.26）
  const density = getSheetConfig(sheet).spacingDensity ?? 'normal'
  const gapScale = density === 'compact' ? 0.78 : density === 'spacious' ? 1.26 : 1

  const root = sheet.rootTopic
  const rootDim = measure(root, 0)
  const rootSpec = classifyStructure(root.structureClass)

  // Pass 1: Measure subtree heights for horizontal tree structures
  const subH = new Map<string, number>()
  const calcH = (t: XMindTopic, level: number): number => {
    const dim = measure(t, level)
    const folded = t.branch === 'folded'
    const attached = folded ? [] : (t.children?.attached ?? [])
    if (attached.length === 0) {
      subH.set(t.id, dim.h)
      return dim.h
    }
    const vGap = (level === 0 ? 24 : 12) * gapScale
    const childrenH = attached.reduce((s, c) => s + calcH(c, level + 1), 0) + vGap * (attached.length - 1)
    const total = Math.max(dim.h, childrenH)
    subH.set(t.id, total)
    return total
  }
  calcH(root, 0)

  const registerNode = (p: PositionedTopic): void => {
    // Pixel-grid snap to eliminate blurry sub-pixel strokes on canvas
    p.x = Math.round(p.x)
    p.y = Math.round(p.y)
    nodes.set(p.id, p)
    // 气泡标注：正版的 children.callout 子主题（兼容早期的 calloutText 字段）。盒子尺寸按 calloutTopic 角色的字号量，
    // 尾巴尖落在被标注主题上沿上方 4px
    const calloutText = calloutTextOf(p.topic)
    if (calloutText) {
      const box = calloutBubbleBox(calloutText, resolveCalloutVisual(sheet, p.level, p.branchIndex))
      decorations.push({
        id: `callout-${p.id}`,
        kind: 'callout-bubble',
        x: p.x,
        y: p.y - p.h / 2 - box.h + 4,
        w: box.w,
        h: box.h,
        branchIndex: p.branchIndex,
        title: calloutText,
        ownerId: p.id,
      })
    }
  }

  // Recursive horizontal subtree placer (MindMap / Logic / Brace)
  const placeHorizontalChildren = (
    parent: PositionedTopic,
    children: XMindTopic[],
    side: 1 | -1,
    kind: 'mindmap' | 'logic' | 'brace',
    fixedBranchIdx?: number,
  ): void => {
    if (children.length === 0) return
    const hGap = (parent.level === 0 ? (kind === 'brace' ? 46 : 58) : kind === 'brace' ? 38 : 40) * gapScale
    const vGap = (parent.level === 0 ? 24 : 12) * gapScale
    const totalH = children.reduce((s, c) => s + (subH.get(c.id) ?? 36), 0) + vGap * (children.length - 1)
    let cursorY = parent.y - totalH / 2

    const childNodes: PositionedTopic[] = []
    children.forEach((child, idx) => {
      const bIdx = fixedBranchIdx ?? idx
      const dim = measure(child, parent.level + 1)
      const bandH = subH.get(child.id) ?? dim.h
      const cy = cursorY + bandH / 2
      const cx = parent.x + side * (parent.w / 2 + hGap + dim.w / 2)
      const childSpec = child.structureClass ? classifyStructure(child.structureClass) : null
      const nextKind = (childSpec?.kind as 'mindmap' | 'logic' | 'brace') ?? kind
      const folded = child.branch === 'folded'
      const pNode: PositionedTopic = {
        id: child.id,
        topic: child,
        x: cx,
        y: cy,
        w: dim.w,
        h: dim.h,
        level: parent.level + 1,
        branchIndex: bIdx,
        side,
        structureKind: nextKind,
        isFolded: folded,
        hiddenCount: folded ? countDescendants(child) : 0,
        parentId: parent.id,
      }
      registerNode(pNode)
      childNodes.push(pNode)
      if (kind !== 'brace') {
        edges.push({
          id: `e-${parent.id}-${child.id}`,
          sourceId: parent.id,
          targetId: child.id,
          sourceLevel: parent.level,
          side,
          kind,
        })
      }
      if (!folded) {
        layoutSubtreeByStructure(pNode, child.children?.attached ?? [], side, nextKind, bIdx)
      }
      cursorY += bandH + vGap
    })

    if (kind === 'brace' && childNodes.length > 0) {
      const first = childNodes[0]!
      const last = childNodes[childNodes.length - 1]!
      // 原点 = 父节点外缘：括尖离父约 16px，括钩离子节点 8px
      const braceX = parent.x + side * (parent.w / 2)
      const braceCy = (first.y + last.y) / 2
      const hookX = (side === 1 ? 1 : -1) * (hGap - 8)
      decorations.push({
        id: `brace-${parent.id}-${side}`,
        kind: 'brace-curly',
        x: braceX,
        y: braceCy,
        w: hGap,
        h: Math.max(24, last.y - first.y + last.h * 0.5),
        // 收割 12/13.md 修复：pathD 必须是节点局部坐标（deco 已被 translate(x,y)，世界坐标会二次偏移飞向右上角）
        pathD: curlyBracePath(
          hookX,
          first.y - first.h * 0.35 - braceCy,
          last.y + last.h * 0.35 - braceCy,
          -side as 1 | -1,
        ),
        side,
        branchIndex: parent.branchIndex,
      })
    }

    placeSummariesAndBoundaries(parent, childNodes, side)
  }

  // Indented Tree layout (org.xmind.ui.tree.right / left)
  const placeIndentedTree = (parent: PositionedTopic, children: XMindTopic[], side: 1 | -1, bIdxBase?: number): number => {
    let curY = parent.y + parent.h / 2 + 14
    // 竖干起点：首子从父底起，其余从上一个兄弟的中线起——竖干按分支分段，各画各的颜色
    let prevCy = parent.y + parent.h / 2
    children.forEach((child, idx) => {
      const bIdx = bIdxBase ?? idx
      const dim = measure(child, parent.level + 1)
      const cx = parent.x + side * 28 + side * ((dim.w - parent.w) / 2)
      const cy = curY + dim.h / 2
      const folded = child.branch === 'folded'
      const pNode: PositionedTopic = {
        id: child.id,
        topic: child,
        x: cx,
        y: cy,
        w: dim.w,
        h: dim.h,
        level: parent.level + 1,
        branchIndex: bIdx,
        side,
        structureKind: 'tree',
        isFolded: folded,
        hiddenCount: folded ? countDescendants(child) : 0,
        parentId: parent.id,
      }
      registerNode(pNode)
      edges.push({
        id: `e-${parent.id}-${child.id}`,
        sourceId: parent.id,
        targetId: child.id,
        sourceLevel: parent.level,
        side,
        kind: 'tree',
        treeTopY: prevCy,
      })
      prevCy = cy
      curY = cy + dim.h / 2 + 10
      if (!folded && (child.children?.attached?.length ?? 0) > 0) {
        curY = placeIndentedTree(pNode, child.children!.attached!, side, bIdx) + 8
      }
    })
    return curY
  }

  // Org Chart layout (down / up)
  const calcSubW = (t: XMindTopic, level: number): number => {
    const dim = measure(t, level)
    const ch = t.branch === 'folded' ? [] : (t.children?.attached ?? [])
    if (ch.length === 0) return dim.w
    return Math.max(dim.w, ch.reduce((s, c) => s + calcSubW(c, level + 1), 0) + 22 * (ch.length - 1))
  }

  const placeOrgChart = (parent: PositionedTopic, children: XMindTopic[], vDir: 1 | -1, bIdxBase?: number): void => {
    if (children.length === 0) return
    const widths = children.map((c) => calcSubW(c, parent.level + 1))
    const totalW = widths.reduce((a, b) => a + b, 0) + 22 * (children.length - 1)
    let curX = parent.x - totalW / 2
    children.forEach((child, idx) => {
      const bIdx = bIdxBase ?? idx
      const dim = measure(child, parent.level + 1)
      const slotW = widths[idx]!
      const cx = curX + slotW / 2
      const cy = parent.y + vDir * (parent.h / 2 + 48 + dim.h / 2)
      const folded = child.branch === 'folded'
      const pNode: PositionedTopic = {
        id: child.id,
        topic: child,
        x: cx,
        y: cy,
        w: dim.w,
        h: dim.h,
        level: parent.level + 1,
        branchIndex: bIdx,
        side: vDir,
        structureKind: 'orgchart',
        isFolded: folded,
        hiddenCount: folded ? countDescendants(child) : 0,
        parentId: parent.id,
      }
      registerNode(pNode)
      edges.push({
        id: `e-${parent.id}-${child.id}`,
        sourceId: parent.id,
        targetId: child.id,
        sourceLevel: parent.level,
        side: vDir,
        kind: 'orgchart',
      })
      if (!folded) placeOrgChart(pNode, child.children?.attached ?? [], vDir, bIdx)
      curX += slotW + 22
    })
  }

  // 一个主题的子树自该主题起在水平方向伸出多远（按 placeHorizontalChildren 的 40px 层距估算）。
  // 鱼骨小骨 / 横向时间轴用它决定下一组退多远，带下级的分支才不会撞上后面同侧的分支
  const extentH = (t: XMindTopic, level: number): number => {
    const kids = t.branch === 'folded' ? [] : (t.children?.attached ?? [])
    const w = measure(t, level).w
    return kids.length === 0 ? w : w + 40 * gapScale + Math.max(...kids.map((k) => extentH(k, level + 1)))
  }

  // Authentic Ishikawa 55° Fishbone layout
  const placeFishbone = (rootNode: PositionedTopic, mains: XMindTopic[], dir: 1 | -1): void => {
    const tan55 = Math.tan((55 * Math.PI) / 180)
    let spineCursor = rootNode.x + dir * (rootNode.w / 2 + 64)
    // 当前这一对（上 / 下）小骨的最大水平伸出：决定下一对小骨的骨根退多远
    let pairReach = 0
    mains.forEach((main, idx) => {
      const isTop = idx % 2 === 0
      const vSign = isTop ? -1 : 1
      const subs = main.branch === 'folded' ? [] : (main.children?.attached ?? [])
      const mDim = measure(main, 1)
      const spineJoinX = spineCursor
      // 小骨上的子主题自骨根向外排，每段占自己子树带的高度（带下级的段更高），互不压盖
      const slots: Array<{ sub: XMindTopic; w: number; h: number; absY: number }> = []
      let cursor = 34 * gapScale
      let reach = 0
      for (const sub of subs) {
        const sDim = measure(sub, 2)
        const bandH = Math.max(sDim.h, subH.get(sub.id) ?? sDim.h)
        const absY = cursor + bandH / 2
        slots.push({ sub, w: sDim.w, h: sDim.h, absY })
        reach = Math.max(reach, absY / tan55 + 22 + extentH(sub, 2))
        cursor = absY + bandH / 2 + 14 * gapScale
      }
      const ribHeight = Math.max(56, cursor)
      reach = Math.max(reach, ribHeight / tan55 + mDim.w / 2)
      const ribTipX = spineJoinX + dir * (ribHeight / tan55)
      const ribTipY = rootNode.y + vSign * (ribHeight + mDim.h / 2)

      const mNode: PositionedTopic = {
        id: main.id,
        topic: main,
        x: ribTipX,
        y: ribTipY,
        w: mDim.w,
        h: mDim.h,
        level: 1,
        branchIndex: idx,
        side: dir,
        structureKind: 'fishbone',
        isFolded: main.branch === 'folded',
        hiddenCount: main.branch === 'folded' ? countDescendants(main) : 0,
        parentId: rootNode.id,
      }
      registerNode(mNode)
      edges.push({
        id: `e-rib-${main.id}`,
        sourceId: rootNode.id,
        targetId: main.id,
        sourceLevel: 0,
        side: dir,
        kind: 'fishbone-rib',
        ribAnchor: { x: spineJoinX, y: rootNode.y },
      })

      for (const { sub, w, h, absY } of slots) {
        const sy = rootNode.y + vSign * absY
        const ribAtY = spineJoinX + dir * (absY / tan55)
        const sx = ribAtY + dir * (22 + w / 2)
        const sNode: PositionedTopic = {
          id: sub.id,
          topic: sub,
          x: sx,
          y: sy,
          w,
          h,
          level: 2,
          branchIndex: idx,
          side: dir,
          structureKind: 'fishbone',
          parentId: main.id,
        }
        registerNode(sNode)
        edges.push({
          id: `e-fsub-${sub.id}`,
          sourceId: main.id,
          targetId: sub.id,
          sourceLevel: 1,
          side: dir,
          kind: 'fishbone-sub',
          ribAnchor: { x: ribAtY, y: sy },
        })
        // 1205/2.md 真机缺陷：小骨之下还有层级时（旧实现只摆到第 2 层），更深的子主题数据还在、
        // 但整块不渲染——继续沿骨向横向排出去
        if (sub.branch !== 'folded' && (sub.children?.attached?.length ?? 0) > 0) {
          placeHorizontalChildren(sNode, sub.children!.attached!, dir, 'logic', idx)
        }
      }

      pairReach = Math.max(pairReach, reach)
      if (idx % 2 === 1 || idx === mains.length - 1) {
        spineCursor += dir * Math.max(155, mDim.w + 70, pairReach + 44)
        pairReach = 0
      }
    })

    const spineEnd = spineCursor + dir * 36
    decorations.push({
      id: `fish-spine-${rootNode.id}`,
      kind: 'fish-spine',
      x: rootNode.x + dir * (rootNode.w / 2),
      y: rootNode.y,
      w: Math.abs(spineEnd - (rootNode.x + dir * (rootNode.w / 2))),
      h: 28,
      side: dir,
      branchIndex: 0,
    })
  }

  // Alternating Milestone Timeline layout
  const placeTimeline = (rootNode: PositionedTopic, mains: XMindTopic[], vertical: boolean): void => {
    let cursor = vertical ? rootNode.y + rootNode.h / 2 + 54 * gapScale : rootNode.x + rootNode.w / 2 + 64 * gapScale
    // 轴在最后一个里程碑之后只多伸一小截（1205/2.md 真机缺陷：旧实现按「下一个里程碑位」留长尾）
    let lastCenter = vertical ? rootNode.y + rootNode.h / 2 : rootNode.x + rootNode.w / 2
    let lastHalf = 0
    // 横向时间轴：同侧里程碑隔一个出现，步长要让开前一个同侧里程碑向右伸出的子树
    let pairReach = 0
    // 纵向时间轴：各侧上一个里程碑的子树带下缘——同侧下一个里程碑要让开它
    const sameSideBottom: [number, number] = [Number.NaN, Number.NaN]
    mains.forEach((main, idx) => {
      const mDim = measure(main, 1)
      const alt: 1 | -1 = idx % 2 === 0 ? -1 : 1
      const folded = main.branch === 'folded'
      // 横向时间轴的子树带以里程碑为中心上下展开：带比里程碑离轴还高时会跨过时间轴跑到另一侧
      //（1205/2.md 真机复现）——里程碑离轴距离按带高给足，子树始终留在自己这一侧
      const bandH = folded ? mDim.h : (subH.get(main.id) ?? mDim.h)
      // 纵向：带高差大时「上一个带高 + 24」的步长不够让开（矮带后面跟一个高带，两条带上下相压）——
      // 本带中心必须落在上一个同侧带的下缘之外
      const prevBottom = sameSideBottom[alt === 1 ? 0 : 1]!
      const myCursor = Number.isFinite(prevBottom) ? Math.max(cursor, prevBottom + bandH / 2 + 24) : cursor
      const mx = vertical ? rootNode.x + alt * (48 + mDim.w / 2) : cursor + mDim.w / 2
      const my = vertical ? myCursor : rootNode.y + alt * Math.max(52 + mDim.h / 2, bandH / 2 + 14)
      lastCenter = vertical ? my : mx
      lastHalf = vertical ? mDim.h / 2 : mDim.w / 2
      const mNode: PositionedTopic = {
        id: main.id,
        topic: main,
        x: mx,
        y: my,
        w: mDim.w,
        h: mDim.h,
        level: 1,
        branchIndex: idx,
        side: vertical ? alt : 1,
        structureKind: 'timeline',
        isFolded: folded,
        hiddenCount: folded ? countDescendants(main) : 0,
        parentId: rootNode.id,
      }
      registerNode(mNode)
      edges.push({
        id: `e-tl-${main.id}`,
        sourceId: rootNode.id,
        targetId: main.id,
        sourceLevel: 0,
        side: alt,
        kind: 'timeline',
        ribAnchor: vertical ? { x: rootNode.x, y: my } : { x: mx, y: rootNode.y },
      })
      if (!folded && (main.children?.attached?.length ?? 0) > 0) {
        placeHorizontalChildren(mNode, main.children!.attached!, vertical ? alt : 1, 'logic', idx)
      }
      if (vertical) {
        sameSideBottom[alt === 1 ? 0 : 1] = my + bandH / 2
        cursor = Math.max(cursor, my) + Math.max(76, bandH + 24)
      } else {
        // cursor 是里程碑的左缘：伸出量从左缘量到子树右缘。此前从中心量（w/2）——同侧下一个里程碑的左缘
        // 比前一个的子树右缘还差 w/2 − 30，里程碑较宽或子树较深时后者的标签压住前者的子主题
        //（R48x 真机抓到：7 层子主题链的末端被下一个同侧里程碑盖住）
        pairReach = Math.max(pairReach, mDim.w + 40 * gapScale + Math.max(0, ...(folded ? [] : (main.children?.attached ?? []).map((k) => extentH(k, 2)))))
        cursor += Math.max(150, mDim.w + 68, (pairReach + 30) / 2)
      }
    })

    const rootEdge = vertical ? rootNode.y + rootNode.h / 2 : rootNode.x + rootNode.w / 2
    const spineLen = Math.max(80, lastCenter - rootEdge + lastHalf + 26)
    decorations.push({
      id: `tl-spine-${rootNode.id}`,
      kind: 'timeline-spine',
      x: vertical ? rootNode.x : rootNode.x + rootNode.w / 2,
      y: vertical ? rootNode.y + rootNode.h / 2 : rootNode.y,
      w: vertical ? 4 : spineLen,
      h: vertical ? spineLen : 4,
      side: 1,
      branchIndex: 0,
    })
  }

  function layoutSubtreeByStructure(
    parent: PositionedTopic,
    children: XMindTopic[],
    side: 1 | -1,
    kind: string,
    bIdx?: number,
  ): void {
    if (children.length === 0) return
    if (kind === 'orgchart') placeOrgChart(parent, children, 1, bIdx)
    else if (kind === 'tree') placeIndentedTree(parent, children, side, bIdx)
    else if (kind === 'brace') placeHorizontalChildren(parent, children, side, 'brace', bIdx)
    else if (kind === 'logic') placeHorizontalChildren(parent, children, side, 'logic', bIdx)
    else placeHorizontalChildren(parent, children, side, 'mindmap', bIdx)
  }

  function subtreeBounds(startNode: PositionedTopic): { minX: number; minY: number; maxX: number; maxY: number } {
    let minX = startNode.x - startNode.w / 2
    let maxX = startNode.x + startNode.w / 2
    let minY = startNode.y - startNode.h / 2
    let maxY = startNode.y + startNode.h / 2
    const visit = (t: XMindTopic): void => {
      const p = nodes.get(t.id)
      if (p) {
        minX = Math.min(minX, p.x - p.w / 2)
        maxX = Math.max(maxX, p.x + p.w / 2)
        minY = Math.min(minY, p.y - p.h / 2)
        maxY = Math.max(maxY, p.y + p.h / 2)
      }
      if (t.branch !== 'folded') (t.children?.attached ?? []).forEach(visit)
    }
    visit(startNode.topic)
    return { minX, minY, maxX, maxY }
  }

  function parseRange(rangeStr?: string): [number, number] | null {
    // master = 覆盖全部子主题（只有 7.md 提到这个取值、无一手样本；按语义兼容）
    if (rangeStr === 'master') return [0, Number.MAX_SAFE_INTEGER]
    const m = /^\((\d+),(\d+)\)$/.exec(rangeStr ?? '')
    return m ? [Number(m[1]), Number(m[2])] : null
  }

  function placeSummariesAndBoundaries(parent: PositionedTopic, childList: PositionedTopic[], side: 1 | -1): void {
    for (const b of parent.topic.boundaries ?? []) {
      const rg = parseRange(b.range)
      if (!rg) continue
      const slice = childList.slice(rg[0], rg[1] + 1)
      if (slice.length === 0) continue
      const boxes = slice.map(subtreeBounds)
      const minX = Math.min(...boxes.map((x) => x.minX)) - 12
      const maxX = Math.max(...boxes.map((x) => x.maxX)) + 12
      // Extra top padding when boundary has a title pill so it NEVER overlaps inner topic text
      const topExtra = b.title ? 24 : 10
      const minY = Math.min(...boxes.map((x) => x.minY)) - topExtra
      const maxY = Math.max(...boxes.map((x) => x.maxY)) + 10
      decorations.push({
        id: `boundary-${b.id}`,
        kind: 'boundary-box',
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        w: maxX - minX,
        h: maxY - minY,
        branchIndex: slice[0]!.branchIndex,
        title: b.title,
        ownerId: b.id,
      })
    }

    const summaryTopics = parent.topic.children?.summary ?? []
    for (const sum of parent.topic.summaries ?? []) {
      const rg = parseRange(sum.range)
      const sumTopic = summaryTopics.find((t) => t.id === sum.topicId)
      if (!rg || !sumTopic) continue
      const slice = childList.slice(rg[0], rg[1] + 1)
      if (slice.length === 0) continue
      const boxes = slice.map(subtreeBounds)
      const edgeX = side === 1 ? Math.max(...boxes.map((x) => x.maxX)) + 10 : Math.min(...boxes.map((x) => x.minX)) - 10
      const minY = Math.min(...boxes.map((x) => x.minY)) + 4
      const maxY = Math.max(...boxes.map((x) => x.maxY)) - 4
      const midY = (minY + maxY) / 2
      decorations.push({
        id: `sum-brace-${sum.id}`,
        kind: 'summary-bracket',
        x: edgeX,
        y: midY,
        w: 16,
        h: Math.max(20, maxY - minY),
        // 收割 12/13.md 修复：局部坐标（edgeX 即 deco 原点 → 局部 x=0）
        pathD: curlyBracePath(0, minY - midY, maxY - midY, side),
        side,
        branchIndex: slice[0]!.branchIndex,
      })
      const sDim = measure(sumTopic, parent.level + 2)
      const sumFolded = sumTopic.branch === 'folded'
      registerNode({
        id: sumTopic.id,
        topic: sumTopic,
        x: edgeX + side * (22 + sDim.w / 2),
        y: midY,
        w: sDim.w,
        h: sDim.h,
        level: parent.level + 2,
        branchIndex: slice[0]!.branchIndex,
        side,
        structureKind: 'logic',
        isSummary: true,
        isFolded: sumFolded,
        hiddenCount: sumFolded ? countDescendants(sumTopic) : 0,
        parentId: parent.id,
      })
      // 概要主题是真实主题，它的子树朝分支外侧照常展开（XMind 同款：概要上按 Tab 挂子主题）。
      // 此前只登记概要节点本身——子主题进了数据却不在画布上（1205/4-6.md #07 第一遍审查补）
      const sumNode = nodes.get(sumTopic.id)!
      calcH(sumTopic, parent.level + 2)
      placeHorizontalChildren(sumNode, sumFolded ? [] : (sumTopic.children?.attached ?? []), side, 'logic', slice[0]!.branchIndex)
    }
  }

  // Place Root Topic at (0, 0)
  const rootPos: PositionedTopic = {
    id: root.id,
    topic: root,
    x: 0,
    y: 0,
    w: rootDim.w,
    h: rootDim.h,
    level: 0,
    branchIndex: 0,
    side: 1,
    structureKind: rootSpec.kind,
    isFolded: root.branch === 'folded',
  }
  registerNode(rootPos)

  const mains = root.branch === 'folded' ? [] : (root.children?.attached ?? [])
  if (rootSpec.kind === 'mindmap') {
    const rightMains: Array<{ t: XMindTopic; idx: number }> = []
    const leftMains: Array<{ t: XMindTopic; idx: number }> = []
    // 右侧分支数：unbalanced 的 right-number 扩展（官方 SDK dumper 样例即此格式）优先，缺省对半
    const rootLayout = parseRootBranchLayout(sheet)
    const rightN = rootLayout.rightCount ?? Math.ceil(mains.length / 2)
    mains.forEach((m, i) => {
      if (i < rightN) rightMains.push({ t: m, idx: i })
      else leftMains.push({ t: m, idx: i })
    })
    // 顺时针导图（正版 map.clockwise）：左半区自下而上续钟序——文件序 3,4 在左侧显示为 4 上 3 下
    // （真实文件缩略图实测）。只对 clockwise 生效；自家模板/新建图的原有排布不动。
    if (rootLayout.clockwise) leftMains.reverse()
    // Preserve global branchIndex for rainbow color palette continuity
    const placeSide = (items: Array<{ t: XMindTopic; idx: number }>, side: 1 | -1): PositionedTopic[] => {
      if (items.length === 0) return []
      const vGap = 26 * gapScale
      const total = items.reduce((s, it) => s + (subH.get(it.t.id) ?? 40), 0) + vGap * (items.length - 1)
      let cy = -total / 2
      const placed: PositionedTopic[] = []
      for (const { t, idx } of items) {
        const dim = measure(t, 1)
        const band = subH.get(t.id) ?? dim.h
        const y = cy + band / 2
        const x = side * (rootPos.w / 2 + 62 + dim.w / 2)
        const childSpec = t.structureClass ? classifyStructure(t.structureClass) : null
        const folded = t.branch === 'folded'
        const pNode: PositionedTopic = {
          id: t.id,
          topic: t,
          x,
          y,
          w: dim.w,
          h: dim.h,
          level: 1,
          branchIndex: idx,
          side,
          structureKind: childSpec?.kind ?? 'mindmap',
          isFolded: folded,
          hiddenCount: folded ? countDescendants(t) : 0,
          parentId: root.id,
        }
        registerNode(pNode)
        placed.push(pNode)
        edges.push({ id: `e-${root.id}-${t.id}`, sourceId: root.id, targetId: t.id, sourceLevel: 0, side, kind: 'mindmap' })
        if (!folded) {
          layoutSubtreeByStructure(pNode, t.children?.attached ?? [], side, childSpec?.kind ?? 'mindmap', idx)
        }
        cy += band + vGap
      }
      return placed
    }
    const rightPlaced = placeSide(rightMains, 1)
    const leftPlaced = placeSide(leftMains, -1)
    // LOCAL 修正（收割 6.md 引擎 bug）：概要/外框 range 是 root 全局子索引，
    // 双面 mindmap 必须在两侧 placed 合并后统一切片，否则跨界 range 被静默跳过
    placeSummariesAndBoundaries(rootPos, [...rightPlaced, ...leftPlaced], 1)
  } else if (rootSpec.kind === 'logic') {
    placeHorizontalChildren(rootPos, mains, (rootSpec.dir || 1) as 1 | -1, 'logic')
  } else if (rootSpec.kind === 'brace') {
    placeHorizontalChildren(rootPos, mains, (rootSpec.dir || 1) as 1 | -1, 'brace')
  } else if (rootSpec.kind === 'orgchart') {
    placeOrgChart(rootPos, mains, (rootSpec.dir || 1) as 1 | -1)
  } else if (rootSpec.kind === 'tree') {
    placeIndentedTree(rootPos, mains, (rootSpec.dir || 1) as 1 | -1)
  } else if (rootSpec.kind === 'fishbone') {
    placeFishbone(rootPos, mains, (rootSpec.dir || 1) as 1 | -1)
  } else if (rootSpec.kind === 'timeline-h') {
    placeTimeline(rootPos, mains, false)
  } else if (rootSpec.kind === 'timeline-v') {
    placeTimeline(rootPos, mains, true)
  }

  // Detached Floating Topics
  ;(root.children?.detached ?? []).forEach((ft, idx) => {
    const fDim = measure(ft, 1)
    const fx = ft.position?.x ?? 260 + idx * 40
    const fy = ft.position?.y ?? -180 - idx * 54
    const fNode: PositionedTopic = {
      id: ft.id,
      topic: ft,
      x: fx,
      y: fy,
      w: fDim.w,
      h: fDim.h,
      level: 1,
      branchIndex: idx + 2,
      side: fx >= 0 ? 1 : -1,
      structureKind: 'mindmap',
      isDetached: true,
    }
    registerNode(fNode)
    if (ft.branch !== 'folded' && (ft.children?.attached?.length ?? 0) > 0) {
      placeHorizontalChildren(fNode, ft.children!.attached!, fx >= 0 ? 1 : -1, 'mindmap', idx + 2)
    }
  })

  return { nodes, edges, decorations }
}

