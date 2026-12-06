import { BaseEdge, BaseNode, ExtensionCategory, register } from '@antv/g6'
import type { BaseEdgeStyleProps, BaseNodeStyleProps } from '@antv/g6'
import type { Group } from '@antv/g'
import { Circle, Image as GImage, Line, Path, Rect, Text, type DisplayObject } from '@antv/g'
import type { PathArray } from '@antv/util'
import {
  CALLOUT_FILL,
  CALLOUT_FONT_SIZE,
  CALLOUT_STROKE,
  CALLOUT_TEXT,
  FONT_FAMILY,
  computeTopicContentLayout,
  markerRenderDef,
  findStickerDef,
  hexWithAlpha,
  MAX_DRAWN_MARKERS,
  type BorderLineStyle,
  type BranchLineStyle,
  textWidth,
  type TodoBoxState,
  type TopicShape,
} from './theme'

/** Build crisp SVG path for all 18 XMind shapes centered at (0, bodyOffsetY) */
/** 本地 SVG d 串 → PathArray（覆盖 M/L/C/Q/H/V/Z，足够布局引擎生成的路径） */
export function dStringToPathArray(d: string): PathArray {
  const out: unknown[] = []
  const re = /([MLCQHVZ])([^MLCQHVZ]*)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(d)) !== null) {
    const cmd = m[1]!.toUpperCase()
    const nums = (m[2]!.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    if (cmd === 'M' || cmd === 'L' || cmd === 'T') {
      for (let i = 0; i + 1 < nums.length; i += 2) out.push([cmd, nums[i]!, nums[i + 1]!])
    } else if (cmd === 'H') {
      nums.forEach((x) => out.push(['L', x, 0]))
    } else if (cmd === 'V') {
      nums.forEach((y) => out.push(['L', 0, y]))
    } else if (cmd === 'Q' || cmd === 'S') {
      for (let i = 0; i + 3 < nums.length; i += 4) out.push([cmd, nums[i]!, nums[i + 1]!, nums[i + 2]!, nums[i + 3]!])
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < nums.length; i += 6) out.push(['C', nums[i]!, nums[i + 1]!, nums[i + 2]!, nums[i + 3]!, nums[i + 4]!, nums[i + 5]!])
    } else if (cmd === 'Z') {
      out.push(['Z'])
    }
  }
  return out as unknown as PathArray
}

/** 收割 10.md：d 串平移（矢量标记/贴纸 16×24 viewBox → 节点局部坐标；Path 无 x/y style 可用） */
export function offsetPathD(d: string, dx: number, dy: number): string {
  const arr = dStringToPathArray(d)
  return arr
    .map((seg) => {
      const cmd = seg[0] as string
      if (cmd === 'Z') return 'Z'
      const nums = (seg as unknown as number[]).slice(1) as number[]
      if (cmd === 'H') return `H ${(nums[0]! + dx).toFixed(2)}`
      if (cmd === 'V') return `V ${(nums[0]! + dy).toFixed(2)}`
      const pts: string[] = []
      for (let i = 0; i < nums.length; i += 2) pts.push(`${(nums[i]! + dx).toFixed(2)} ${(nums[i + 1]! + dy).toFixed(2)}`)
      return `${cmd} ${pts.join(' ')}`
    })
    .join(' ')
}

export function buildShapePath(shape: TopicShape, w: number, h: number, r: number): string {
  const hw = w / 2
  const hh = h / 2
  switch (shape) {
    case 'rect':
      return `M ${-hw} ${-hh} H ${hw} V ${hh} H ${-hw} Z`
    case 'roundedRect':
    case 'capsule': {
      const cr = Math.min(shape === 'capsule' ? hh : r, hw, hh)
      return `M ${-hw + cr} ${-hh} H ${hw - cr} A ${cr} ${cr} 0 0 1 ${hw} ${-hh + cr} V ${hh - cr} A ${cr} ${cr} 0 0 1 ${hw - cr} ${hh} H ${-hw + cr} A ${cr} ${cr} 0 0 1 ${-hw} ${hh - cr} V ${-hh + cr} A ${cr} ${cr} 0 0 1 ${-hw + cr} ${-hh} Z`
    }
    case 'ellipse':
    case 'circle':
      return `M ${-hw} 0 A ${hw} ${hh} 0 1 0 ${hw} 0 A ${hw} ${hh} 0 1 0 ${-hw} 0 Z`
    case 'diamond':
      return `M 0 ${-hh} L ${hw} 0 L 0 ${hh} L ${-hw} 0 Z`
    case 'parallelogram': {
      const sk = Math.min(14, hw * 0.22)
      return `M ${-hw + sk} ${-hh} L ${hw} ${-hh} L ${hw - sk} ${hh} L ${-hw} ${hh} Z`
    }
    case 'trapezoid': {
      const sk = Math.min(14, hw * 0.2)
      return `M ${-hw + sk} ${-hh} L ${hw - sk} ${-hh} L ${hw} ${hh} L ${-hw} ${hh} Z`
    }
    case 'hexagon': {
      const cut = Math.min(16, hw * 0.25)
      return `M ${-hw + cut} ${-hh} H ${hw - cut} L ${hw} 0 L ${hw - cut} ${hh} H ${-hw + cut} L ${-hw} 0 Z`
    }
    case 'octagon': {
      const cx = Math.min(12, hw * 0.22)
      const cy = Math.min(10, hh * 0.28)
      return `M ${-hw + cx} ${-hh} H ${hw - cx} L ${hw} ${-hh + cy} V ${hh - cy} L ${hw - cx} ${hh} H ${-hw + cx} L ${-hw} ${hh - cy} V ${-hh + cy} Z`
    }
    case 'shield': {
      const tip = Math.min(18, hw * 0.28)
      return `M ${-hw} ${-hh} H ${hw - tip} L ${hw} 0 L ${hw - tip} ${hh} H ${-hw} Z`
    }
    case 'arrowRight': {
      const tip = Math.min(18, hw * 0.28)
      return `M ${-hw} ${-hh + 3} H ${hw - tip} V ${-hh} L ${hw} 0 L ${hw - tip} ${hh} V ${hh - 3} H ${-hw} Z`
    }
    case 'arrowLeft': {
      const tip = Math.min(18, hw * 0.28)
      return `M ${hw} ${-hh + 3} H ${-hw + tip} V ${-hh} L ${-hw} 0 L ${-hw + tip} ${hh} V ${hh - 3} H ${hw} Z`
    }
    case 'bracketBox': {
      const arm = 8
      return `M ${-hw + arm} ${-hh} H ${-hw} V ${hh} H ${-hw + arm} M ${hw - arm} ${-hh} H ${hw} V ${hh} H ${hw - arm}`
    }
    case 'callout': {
      const bodyBot = hh - 8
      const cr = 6
      return `M ${-hw + cr} ${-hh} H ${hw - cr} A ${cr} ${cr} 0 0 1 ${hw} ${-hh + cr} V ${bodyBot - cr} A ${cr} ${cr} 0 0 1 ${hw - cr} ${bodyBot} H -4 L -12 ${hh} L -12 ${bodyBot} H ${-hw + cr} A ${cr} ${cr} 0 0 1 ${-hw} ${bodyBot - cr} V ${-hh + cr} A ${cr} ${cr} 0 0 1 ${-hw + cr} ${-hh} Z`
    }
    case 'cloud': {
      return [
        `M ${-hw * 0.65} ${hh * 0.72}`,
        `C ${-hw * 1.05} ${hh * 0.72} ${-hw * 1.08} ${-hh * 0.15} ${-hw * 0.72} ${-hh * 0.32}`,
        `C ${-hw * 0.68} ${-hh * 0.96} ${-hw * 0.08} ${-hh * 1.05} ${hw * 0.08} ${-hh * 0.68}`,
        `C ${hw * 0.45} ${-hh * 1.02} ${hw * 0.92} ${-hh * 0.65} ${hw * 0.8} ${-hh * 0.12}`,
        `C ${hw * 1.08} ${hh * 0.12} ${hw * 0.98} ${hh * 0.72} ${hw * 0.58} ${hh * 0.72}`,
        `Z`,
      ].join(' ')
    }
    default:
      return ''
  }
}

/** 确定性伪随机（mulberry32）：同一节点每次重绘走同一条抖动路径，不闪 */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/**
 * 手绘骨架的「抖动轮廓」（1205/2.md）：圆角矩形 / 椭圆轮廓等距采样后逐点加 ±amp 抖动，
 * 输出闭合折线。文字不参与抖动，保持锐利。只处理采样得动的形状，其余返回 null。
 */
function buildRoughOutlinePath(shape: TopicShape, w: number, h: number, r: number, seed: number, amp: number): string | null {
  const hw = w / 2 - 1.2
  const hh = h / 2 - 1.2
  if (hw < 6 || hh < 4) return null
  const rnd = seededRandom(seed)
  const pts: Array<[number, number]> = []
  const push = (x: number, y: number): void => {
    pts.push([x + (rnd() - 0.5) * 2 * amp, y + (rnd() - 0.5) * 2 * amp])
  }
  // 沿直线段采样（不含起点，起点由上一段收尾）
  const seg = (x1: number, y1: number, x2: number, y2: number): void => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 13))
    for (let i = 1; i <= n; i++) push(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n)
  }
  const arc = (cx: number, cy: number, cr: number, a0: number, a1: number): void => {
    for (let i = 1; i <= 3; i++) {
      const a = a0 + ((a1 - a0) * i) / 3
      push(cx + cr * Math.cos(a), cy + cr * Math.sin(a))
    }
  }
  if (shape === 'roundedRect' || shape === 'rect' || shape === 'capsule') {
    const cr = shape === 'capsule' ? hh : shape === 'rect' ? 1.5 : Math.min(r, hw, hh)
    push(-hw + cr, -hh)
    seg(-hw + cr, -hh, hw - cr, -hh)
    arc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0)
    seg(hw, -hh + cr, hw, hh - cr)
    arc(hw - cr, hh - cr, cr, 0, Math.PI / 2)
    seg(hw - cr, hh, -hw + cr, hh)
    arc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI)
    seg(-hw, hh - cr, -hw, -hh + cr)
    arc(-hw + cr, -hh + cr, cr, Math.PI, (Math.PI * 3) / 2)
  } else if (shape === 'ellipse' || shape === 'circle') {
    const n = 28
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      push(hw * Math.cos(a), hh * Math.sin(a))
    }
  } else {
    return null
  }
  const f = (v: number): string => String(Math.round(v * 10) / 10)
  return `${pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${f(x)} ${f(y)}`).join(' ')} Z`
}

/** 第二遍轻描可平移的形状（路径只含 M/L/C/H/V/Z；带圆弧 A 的 callout 不参与） */
const SKETCH_OFFSETABLE: ReadonlySet<TopicShape> = new Set(['parallelogram', 'trapezoid', 'hexagon', 'octagon', 'shield', 'arrowRight', 'arrowLeft', 'cloud'])

/**
 * 手绘骨架的描边路径对：[主描, 轻描]。非手绘 / 括框返回 null——调用方走普通单描。
 * 1205/2.md 真机缺陷：旧实现是「淡彩底 + 斜线阴影」，看上去发灰发脏，且沿用实心填充的
 * 白字判断导致淡底上的字读不出来。改为纸面涂鸦：不填色、分支色双描、墨色文字。
 */
function buildSketchStrokes(shape: TopicShape, w: number, h: number, r: number, seed: number): { main: string; echo: string } | null {
  if (shape === 'underline' || shape === 'none' || shape === 'bracketBox') return null
  const main = buildRoughOutlinePath(shape, w, h, r, seed, 0.9)
  const echo = buildRoughOutlinePath(shape, w, h, r, seed + 7919, 1.25)
  if (main && echo) return { main, echo }
  const clean = buildShapePath(shape, w, h, r)
  if (!SKETCH_OFFSETABLE.has(shape)) return null
  return { main: clean, echo: offsetPathD(clean, 0.9, -0.7) }
}

/** 节点图片相框的留白（画布与 SVG 导出同一个值）：图片本体是矩形，g 的 Image 不支持圆角裁剪 */
export const IMAGE_FRAME = 2

export interface TopicNodeAttrs extends BaseNodeStyleProps {
  topicW: number
  topicH: number
  shapeKind: TopicShape
  fillColor: string
  textColor: string
  borderColor: string
  borderStyle: BorderLineStyle
  borderWidth: number
  branchColor: string
  fontSize: number
  fontWeight: number
  fontFamily: string
  italic?: boolean
  underlineText?: boolean
  strikethrough?: boolean
  textAlign?: 'left' | 'center' | 'right'
  radius: number
  lines: string[]
  lineHeight: number
  leftSlotW: number
  rightSlotW: number
  imageH: number
  /** 图片显示宽（1205/4-6.md #10：标准 image.src 通道按真实宽高比算出；旧字段缺位时按 0.66 比） */
  imageW?: number
  imageDataUrl?: string
  labelPillH: number
  /** 盒子的内容内边距（computeTopicMetrics 同源；标准文件按角色标定，自有主题沿用既有口径） */
  padX?: number
  padY?: number
  labelsText?: string
  stickerId?: string
  markerIds?: string[]
  todoEnabled?: boolean
  todoChecked?: boolean
  /** 复选框呈现态（1205/4-6.md #01：父任务按子待办完成度显示 unchecked / partial / checked） */
  todoState?: TodoBoxState
  /** partial 时的完成比例 0~1 */
  todoRatio?: number
  hasNotes?: boolean
  hasHref?: boolean
  /** 收割 10.md：公式徽标（LaTeX 源串存在即渲染 ƒx 徽章） */
  formulaText?: string
  selected?: boolean
  hovered?: boolean
  isEditing?: boolean
  dimmed?: boolean
  handDrawn?: boolean
  hasIncomingUnderline?: boolean
  hasChildren?: boolean
  folded?: boolean
  hiddenCount?: number
  side?: number
  /** 折叠锚点朝向（纵向结构='down'）；1205/1.md Bug③ */
  foldAnchor?: FoldAnchor
  isRoot?: boolean
}

/** 收割 9.md G-01：+ 号/折叠钮外置坐标单一事实源（渲染与画布命中测试共用） */
export type FoldAnchor = 'right' | 'left' | 'down' | 'above'

export interface TopicControlOffsets {
  dir: 1 | -1
  quickAdd: { x: number; y: number }
  /** 已折叠的数字圆章（点击展开） */
  foldBadge: { x: number; y: number } | null
  /** 未折叠、悬停出现的「−」钮（点击折叠；收割 1205/1.md Bug③） */
  foldBtn: { x: number; y: number } | null
}

export function getTopicControlOffsets(opts: {
  w: number
  h?: number
  side?: number
  /** 纵向结构（组织图/竖向时间轴）折叠锚点朝下 */
  anchor?: FoldAnchor
  folded?: boolean
  hiddenCount?: number
  /** 有子主题才出现折叠钮 */
  foldable?: boolean
}): TopicControlOffsets {
  const dir: 1 | -1 = (opts.side ?? 1) < 0 ? -1 : 1
  const hw = opts.w / 2
  const hh = (opts.h ?? 0) / 2
  const isFolded = Boolean(opts.folded && (opts.hiddenCount ?? 0) > 0)
  if (opts.anchor === 'down') {
    const yNear = hh + 13
    const yFar = hh + 33
    return {
      dir,
      quickAdd: { x: 0, y: isFolded ? yFar : yNear },
      foldBadge: isFolded ? { x: 0, y: yNear } : null,
      foldBtn: !isFolded && opts.foldable ? { x: 0, y: yFar } : null,
    }
  }
  if (opts.anchor === 'above') {
    // 括号图（1205/2.md）：侧向的 +/− 正好压住花括号中点——挪到节点右上角外侧
    const y = -(hh + 13)
    return {
      dir,
      quickAdd: { x: hw - 11, y },
      foldBadge: isFolded ? { x: hw - 33, y } : null,
      foldBtn: !isFolded && opts.foldable ? { x: hw - 33, y } : null,
    }
  }
  return {
    dir,
    quickAdd: { x: dir * (hw + (isFolded ? 33 : 13)), y: 0 },
    foldBadge: isFolded ? { x: dir * (hw + 13), y: 0 } : null,
    foldBtn: !isFolded && opts.foldable ? { x: dir * (hw + 33), y: 0 } : null,
  }
}

/** 扇形路径（自 12 点顺时针，ratio 0~1）：待办「部分完成」态的框内进度 */
export function pieSectorPath(cx: number, cy: number, r: number, ratio: number): string {
  const clamped = Math.max(0.04, Math.min(0.96, Number.isFinite(ratio) ? ratio : 0))
  const angle = clamped * Math.PI * 2 - Math.PI / 2
  const x = cx + r * Math.cos(angle)
  const y = cy + r * Math.sin(angle)
  const largeArc = clamped > 0.5 ? 1 : 0
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`
}

export class TopicNode extends BaseNode<TopicNodeAttrs> {
  static style = {
    fill: 'transparent',
    label: false,
    icon: false,
    badge: false,
    port: false,
    halo: false,
  }

  protected drawKeyShape(attributes: Required<TopicNodeAttrs>, container: Group): DisplayObject | undefined {
    const w = attributes.topicW
    const h = attributes.topicH
    const hw = w / 2
    const hh = h / 2
    const shape = attributes.shapeKind
    const dash =
      attributes.borderStyle === 'dashed'
        ? [5, 3]
        : attributes.borderStyle === 'dotted'
          ? [2, 2]
          : undefined
    const bw = attributes.borderStyle === 'none' ? 0 : attributes.borderWidth
    const nodeOpacity = attributes.dimmed ? 0.2 : 1

    // LAYER 0: Invisible G6 hit-box
    const _keyBox = this.upsert(
      'key',
      Rect,
      {
        x: -hw,
        y: -hh,
        width: w,
        height: h,
        radius: 6,
        fill: 'rgba(0,0,0,0.001)',
        stroke: 'transparent',
        lineWidth: 0,
        zIndex: 0,
      },
      container,
    )

    // LAYER 1: Outer Hover / XMind Double-Layer Focus Halo (never occludes inner box or text)
    const padHalo = 3.5
    if (attributes.selected || attributes.hovered) {
      this.upsert(
        'focus-halo',
        Rect,
        {
          x: -hw - padHalo,
          y: -hh - padHalo,
          width: w + padHalo * 2,
          height: h + padHalo * 2,
          radius: (shape === 'capsule' ? hh : attributes.radius) + padHalo,
          fill: 'none',
          stroke: attributes.selected ? '#389BFF' : '#94C8FF',
          lineWidth: attributes.selected ? 2 : 1.5,
          pointerEvents: 'none',
          zIndex: 1,
        },
        container,
      )
    } else {
      this.upsert('focus-halo', Rect, false, container)
    }

    // LAYER 2 & 3: Visible Shape Background + Optional Sketch Hachure
    if (shape === 'underline' || shape === 'none') {
      this.upsert('body-path', Path, false, container)
      this.upsert('sketch-stroke2', Path, false, container)
      // Only draw local underline if not already seamlessly drawn by incoming TopicEdge
      if (shape === 'underline' && !attributes.hasIncomingUnderline) {
        this.upsert(
          'underline-bar',
          Line,
          {
            x1: -hw,
            y1: hh,
            x2: hw,
            y2: hh,
            stroke: attributes.branchColor,
            lineWidth: 2,
            lineCap: 'round',
            opacity: nodeOpacity,
            pointerEvents: 'none',
            zIndex: 2,
          },
          container,
        )
      } else {
        this.upsert('underline-bar', Line, false, container)
      }
    } else {
      this.upsert('underline-bar', Line, false, container)
      const pathD = buildShapePath(shape, w, h, attributes.radius)
      const isBracket = shape === 'bracketBox'
      // 手绘骨架：抖动主描 + 轻描回声（纸面涂鸦）。填充/描边/字色全由 resolveTopicVisual 决定
      const strokes = attributes.handDrawn && !isBracket
        ? buildSketchStrokes(shape, w, h, attributes.radius, hashSeed(`${attributes.lines.join('\n')}|${w}x${h}`))
        : null
      this.upsert(
        'body-path',
        Path,
        {
          d: strokes?.main ?? pathD,
          fill: isBracket ? 'none' : attributes.fillColor,
          stroke: isBracket ? attributes.borderColor : bw > 0 ? attributes.borderColor : 'transparent',
          lineWidth: isBracket ? 1.8 : bw,
          lineDash: dash,
          shadowColor: attributes.isRoot ? 'rgba(15, 23, 42, 0.14)' : 'transparent',
          shadowBlur: attributes.isRoot && attributes.fillColor !== 'transparent' ? 14 : 0,
          shadowOffsetY: attributes.isRoot && attributes.fillColor !== 'transparent' ? 4 : 0,
          opacity: nodeOpacity,
          pointerEvents: 'none',
          zIndex: 2,
        },
        container,
      )
      if (strokes) {
        this.upsert(
          'sketch-stroke2',
          Path,
          {
            d: strokes.echo,
            fill: 'none',
            stroke: attributes.borderColor,
            lineWidth: 1,
            opacity: 0.4 * nodeOpacity,
            pointerEvents: 'none',
            zIndex: 3,
          },
          container,
        )
      } else {
        this.upsert('sketch-stroke2', Path, false, container)
      }
    }

    // Content slots: one source of truth shared by canvas drawing, SVG export and canvas
    // hit-testing (theme.computeTopicContentLayout). 1205/4-6.md：待办进度框、图片真实宽高、
    // 下划线与删除线并存都落在这份几何上——此前画布与导出各抄一份游标公式
    const todoState: TodoBoxState = attributes.todoState ?? (attributes.todoEnabled ? (attributes.todoChecked ? 'checked' : 'unchecked') : 'none')
    const L = computeTopicContentLayout({
      w,
      h,
      shape,
      isRoot: Boolean(attributes.isRoot),
      imageW: attributes.imageW ?? 0,
      imageH: attributes.imageH,
      labelPillH: attributes.labelPillH,
      hasSticker: Boolean(findStickerDef(attributes.stickerId)),
      todo: { state: todoState, ratio: attributes.todoRatio ?? (todoState === 'checked' ? 1 : 0), done: 0, total: 0 },
      markers: attributes.markerIds ?? [],
      hasHref: Boolean(attributes.hasHref),
      hasNotes: Boolean(attributes.hasNotes),
      hasFormula: Boolean(attributes.formulaText),
      padX: attributes.padX,
      padY: attributes.padY,
    })
    const calloutShiftY = L.calloutShiftY
    const mainRowCenterY = L.rowCy

    // LAYER 5: Embedded image（标准 topic.image，dataURL 由 App 从归档成员解析）
    if (L.image && attributes.imageDataUrl) {
      // 白色相框：图片直接压在彩色填充上显得闷，也让图片从节点底色里浮出来
      this.upsert(
        'topic-image-frame',
        Rect,
        {
          x: L.image.x - IMAGE_FRAME,
          y: L.image.y - IMAGE_FRAME,
          width: L.image.w + IMAGE_FRAME * 2,
          height: L.image.h + IMAGE_FRAME * 2,
          radius: 3,
          fill: '#FFFFFF',
          stroke: hexWithAlpha('#000000', '14'),
          lineWidth: 1,
          opacity: nodeOpacity,
          pointerEvents: 'none',
          zIndex: 4,
        },
        container,
      )
      this.upsert(
        'topic-image',
        GImage,
        {
          x: L.image.x,
          y: L.image.y,
          width: L.image.w,
          height: L.image.h,
          src: attributes.imageDataUrl,
          opacity: nodeOpacity,
          pointerEvents: 'none',
          zIndex: 5,
        },
        container,
      )
    } else {
      this.upsert('topic-image-frame', Rect, false, container)
      this.upsert('topic-image', GImage, false, container)
    }

    // LAYER 8: Sticker, Task Checkbox, Markers & Right Badges
    const sticker = findStickerDef(attributes.stickerId)
    if (sticker && L.sticker) {
      const sx = L.sticker.x
      const sy = L.sticker.y
      this.upsert(
        'sticker-bg',
        Rect,
        { x: sx, y: sy, width: 24, height: 24, radius: 6, fill: sticker.bg, opacity: nodeOpacity, pointerEvents: 'none', zIndex: 8 },
        container,
      )
      if (sticker.svgPath) {
        // 收割 10.md：24×24 矢量贴纸（XMindIcons 合并源）
        this.upsert('sticker-glyph', Text, false, container)
        this.upsert(
          'sticker-path',
          Path,
          {
            d: offsetPathD(sticker.svgPath, sx, sy),
            fill: 'none',
            stroke: sticker.accent ?? '#4E5969',
            lineWidth: 1.7,
            lineCap: 'round',
            lineJoin: 'round',
            opacity: nodeOpacity,
            pointerEvents: 'none',
            zIndex: 9,
          },
          container,
        )
      } else {
        this.upsert('sticker-path', Path, false, container)
        this.upsert(
          'sticker-glyph',
          Text,
          {
            x: sx + 12,
            y: mainRowCenterY,
            text: sticker.glyph,
            fontSize: 15,
            textAlign: 'center',
            textBaseline: 'middle',
            opacity: nodeOpacity,
            pointerEvents: 'none',
            zIndex: 9,
          },
          container,
        )
      }
    } else {
      // 三个槽位都要回收：原先「无贴纸」分支漏清 sticker-path，摘掉矢量贴纸后线稿留在节点上
      this.upsert('sticker-bg', Rect, false, container)
      this.upsert('sticker-glyph', Text, false, container)
      this.upsert('sticker-path', Path, false, container)
    }

    // Task checkbox：未完成 / 已完成 / 部分完成（框内扇形 = 子待办完成比例）
    if (L.todo) {
      const tx = L.todo.x
      const ty = L.todo.y
      const finished = todoState === 'checked'
      this.upsert(
        'todo-box',
        Rect,
        {
          x: tx,
          y: ty,
          width: 15,
          height: 15,
          radius: 3.5,
          fill: finished ? '#18B663' : '#FFFFFF',
          stroke: finished ? '#18B663' : '#86909C',
          lineWidth: 1.5,
          cursor: 'pointer',
          opacity: nodeOpacity,
          zIndex: 8,
        },
        container,
      )
      this.upsert(
        'todo-tick',
        Path,
        finished
          ? {
              d: `M ${tx + 3.5} ${ty + 7.5} L ${tx + 6.5} ${ty + 10.5} L ${tx + 11.8} ${ty + 4.5}`,
              stroke: '#FFFFFF',
              lineWidth: 1.8,
              fill: 'none',
              pointerEvents: 'none',
              zIndex: 9,
            }
          : false,
        container,
      )
      this.upsert(
        'todo-pie',
        Path,
        todoState === 'partial'
          ? { d: pieSectorPath(tx + 7.5, ty + 7.5, 5.4, attributes.todoRatio ?? 0), fill: '#18B663', opacity: nodeOpacity, pointerEvents: 'none', zIndex: 9 }
          : false,
        container,
      )
    } else {
      this.upsert('todo-box', Rect, false, container)
      this.upsert('todo-tick', Path, false, container)
      this.upsert('todo-pie', Path, false, container)
    }

    const markerSlots = L.markerCircles
    for (let i = 0; i < MAX_DRAWN_MARKERS; i++) {
      const slot = markerSlots[i]
      const mDef = slot ? markerRenderDef(slot.id) : undefined
      if (slot && mDef) {
        const cx = slot.cx
        this.upsert(
          `mk-c-${i}`,
          Circle,
          { cx, cy: mainRowCenterY, r: 8, fill: mDef.bg, opacity: nodeOpacity, pointerEvents: 'none', zIndex: 8 },
          container,
        )
        if (mDef.svgPath) {
          // 收割 10.md：16×16 矢量路径（闭合路径填充、开放路径描边）
          const closed = /z\s*$/i.test(mDef.svgPath)
          this.upsert(
            `mk-t-${i}`,
            Path,
            {
              d: offsetPathD(mDef.svgPath, cx - 8, mainRowCenterY - 8),
              fill: closed ? mDef.fg : 'none',
              stroke: mDef.fg,
              lineWidth: 1.4,
              lineCap: 'round',
              lineJoin: 'round',
              opacity: nodeOpacity,
              pointerEvents: 'none',
              zIndex: 9,
            },
            container,
          )
        } else {
          this.upsert(
            `mk-t-${i}`,
            Text,
            {
              x: cx,
              y: mainRowCenterY,
              text: mDef.glyph,
              fill: mDef.fg,
              fontSize: 10,
              fontWeight: 700,
              fontFamily: FONT_FAMILY,
              textAlign: 'center',
              textBaseline: 'middle',
              opacity: nodeOpacity,
              pointerEvents: 'none',
              zIndex: 9,
            },
            container,
          )
        }
      } else {
        this.upsert(`mk-c-${i}`, Circle, false, container)
        this.upsert(`mk-t-${i}`, Text, false, container)
      }
    }

    if (L.href) {
      this.upsert(
        'href-badge',
        Text,
        {
          x: L.href.x + 8,
          y: mainRowCenterY,
          text: '🔗',
          fontSize: 11,
          textAlign: 'center',
          textBaseline: 'middle',
          cursor: 'pointer',
          opacity: nodeOpacity,
          zIndex: 8,
        },
        container,
      )
    } else {
      this.upsert('href-badge', Text, false, container)
    }

    if (L.note) {
      this.upsert(
        'note-badge',
        Rect,
        {
          x: L.note.x,
          y: L.note.y,
          width: 12,
          height: 13,
          radius: 2,
          fill: hexWithAlpha(attributes.textColor, '22'),
          stroke: attributes.textColor,
          lineWidth: 1.1,
          cursor: 'pointer',
          opacity: nodeOpacity,
          zIndex: 8,
        },
        container,
      )
    } else {
      this.upsert('note-badge', Rect, false, container)
    }

    // LAYER 11.5: Formula badge（收割 10.md：ƒx 紫底胶囊）
    if (L.formula) {
      this.upsert(
        'formula-badge',
        Rect,
        {
          x: L.formula.x,
          y: L.formula.y,
          width: 20,
          height: 14,
          radius: 4,
          fill: hexWithAlpha('#7C3AED', '1A'),
          stroke: '#7C3AED',
          lineWidth: 1.1,
          cursor: 'pointer',
          opacity: nodeOpacity,
          zIndex: 8,
        },
        container,
      )
      this.upsert(
        'formula-badge-t',
        Text,
        {
          x: L.formula.x + 10,
          y: mainRowCenterY,
          text: 'ƒx',
          fill: '#7C3AED',
          fontSize: 9,
          fontWeight: 700,
          fontFamily: FONT_FAMILY,
          textAlign: 'center',
          textBaseline: 'middle',
          opacity: nodeOpacity,
          pointerEvents: 'none',
          zIndex: 9,
        },
        container,
      )
    } else {
      this.upsert('formula-badge', Rect, false, container)
      this.upsert('formula-badge-t', Text, false, container)
    }

    // LAYER 12: Multi-line Sharp Topic Text (ALWAYS above all shapes, hidden during inline edit)
    const lines = attributes.lines?.length ? attributes.lines : [' ']
    const totalTextH = lines.length * attributes.lineHeight
    const slotLeft = L.slotLeft
    const slotRight = L.slotRight
    const slotCenterX = (slotLeft + slotRight) / 2
    const align = attributes.textAlign ?? 'center'
    const textAnchorX = align === 'left' ? slotLeft : align === 'right' ? slotRight : slotCenterX
    const slotW = Math.max(0, slotRight - slotLeft)

    for (let i = 0; i < 6; i++) {
      if (i < lines.length && !attributes.isEditing) {
        const ly = mainRowCenterY - totalTextH / 2 + (i + 0.5) * attributes.lineHeight
        this.upsert(
          `title-line-${i}`,
          Text,
          {
            x: textAnchorX,
            y: ly,
            text: lines[i]!,
            fill: attributes.textColor,
            fontSize: attributes.fontSize,
            fontWeight: attributes.fontWeight,
            fontFamily: attributes.fontFamily,
            fontStyle: attributes.italic ? 'italic' : 'normal',
            textAlign: align,
            textBaseline: 'middle',
            opacity: nodeOpacity,
            pointerEvents: 'none',
            zIndex: 12,
          },
          container,
        )
        // 删除线 / 下划线各画各的，长度贴文字（原先二者只能二选一，且贯通整个槽位）
        const lineW = lines[i]!.trim() ? Math.min(slotW, textWidth(lines[i]!, attributes.fontSize, attributes.fontWeight, attributes.fontFamily)) : 0
        const decoX1 = align === 'left' ? slotLeft : align === 'right' ? slotRight - lineW : slotCenterX - lineW / 2
        const decoX2 = decoX1 + lineW
        this.upsert(
          `title-deco-${i}`,
          Line,
          attributes.strikethrough && lineW > 0
            ? { x1: decoX1, y1: ly, x2: decoX2, y2: ly, stroke: attributes.textColor, lineWidth: 1.2, opacity: 0.85 * nodeOpacity, pointerEvents: 'none', zIndex: 13 }
            : false,
          container,
        )
        const underY = ly + attributes.fontSize * 0.56
        this.upsert(
          `title-under-${i}`,
          Line,
          attributes.underlineText && lineW > 0
            ? { x1: decoX1, y1: underY, x2: decoX2, y2: underY, stroke: attributes.textColor, lineWidth: 1.1, opacity: 0.9 * nodeOpacity, pointerEvents: 'none', zIndex: 13 }
            : false,
          container,
        )
      } else {
        this.upsert(`title-line-${i}`, Text, false, container)
        this.upsert(`title-deco-${i}`, Line, false, container)
        this.upsert(`title-under-${i}`, Line, false, container)
      }
    }

    // Bottom Labels Capsule
    if (attributes.labelsText && attributes.labelPillH > 0) {
      const pillY = hh - attributes.labelPillH + 2 + calloutShiftY
      const pillW = Math.min(w - 16, attributes.labelsText.length * 8 + 18)
      this.upsert(
        'label-pill-bg',
        Rect,
        {
          x: -pillW / 2,
          y: pillY,
          width: pillW,
          height: 16,
          radius: 8,
          fill: hexWithAlpha(attributes.branchColor, '20'),
          pointerEvents: 'none',
          zIndex: 8,
        },
        container,
      )
      this.upsert(
        'label-pill-txt',
        Text,
        {
          x: 0,
          y: pillY + 8,
          text: attributes.labelsText,
          fill: attributes.branchColor,
          fontSize: 10,
          fontWeight: 500,
          fontFamily: FONT_FAMILY,
          textAlign: 'center',
          textBaseline: 'middle',
          pointerEvents: 'none',
          zIndex: 9,
        },
        container,
      )
    } else {
      this.upsert('label-pill-bg', Rect, false, container)
      this.upsert('label-pill-txt', Text, false, container)
    }

    // LAYER 20: Folded Count Badge / Hover Quick-Add (+) / Hover Fold (−) / Hover Bridge / Resize Grips
    // 收割 9.md G-01：桥接层防断触；1205/1.md Bug③：未折叠主题悬停出「−」钮 + 纵向结构锚点朝下
    const ctrl = getTopicControlOffsets({
      w: attributes.topicW,
      h: h,
      side: attributes.side,
      anchor: attributes.foldAnchor,
      folded: attributes.folded,
      hiddenCount: attributes.hiddenCount,
      foldable: attributes.hasChildren,
    })
    const anchor = attributes.foldAnchor ?? 'right'
    // 'down' / 'above' 的偏移已含纵向分量；横向锚点遇下划线形要把控件让到下划线以下
    const outY = anchor === 'right' || anchor === 'left' ? (shape === 'underline' ? hh : 0) : 0
    const showControls = (attributes.hovered || attributes.selected) && !attributes.isEditing
    // 防断触桥：下=节点下方整条；上=右上角外侧；横向=节点外侧 48px 带
    const bridgeRect =
      anchor === 'down'
        ? { x: -Math.max(hw, 18), y: hh - 2, width: Math.max(w, 36), height: 48 }
        : anchor === 'above'
          ? { x: hw - 54, y: -hh - 38, width: 60, height: 44 }
          : { x: ctrl.dir > 0 ? hw - 2 : -hw - 46, y: -Math.max(hh, 18), width: 48, height: Math.max(h, 36) }

    if (showControls || ctrl.foldBadge !== null) {
      this.upsert(
        'hover-bridge',
        Rect,
        {
          ...bridgeRect,
          fill: 'rgba(0,0,0,0.001)',
          stroke: 'transparent',
          lineWidth: 0,
          zIndex: 15,
        },
        container,
      )
    } else {
      this.upsert('hover-bridge', Rect, false, container)
    }

    if (ctrl.foldBadge !== null) {
      this.upsert(
        'fold-circle',
        Circle,
        { cx: ctrl.foldBadge.x, cy: outY + ctrl.foldBadge.y, r: 9, fill: '#FFFFFF', stroke: attributes.branchColor, lineWidth: 1.5, cursor: 'pointer', zIndex: 20 },
        container,
      )
      this.upsert(
        'fold-num',
        Text,
        {
          x: ctrl.foldBadge.x,
          y: outY + ctrl.foldBadge.y,
          text: String(attributes.hiddenCount ?? 0),
          fill: attributes.branchColor,
          fontSize: 10,
          fontWeight: 700,
          fontFamily: FONT_FAMILY,
          textAlign: 'center',
          textBaseline: 'middle',
          pointerEvents: 'none',
          zIndex: 21,
        },
        container,
      )
    } else {
      this.upsert('fold-circle', Circle, false, container)
      this.upsert('fold-num', Text, false, container)
    }

    if (ctrl.foldBtn !== null && showControls) {
      this.upsert(
        'fold-btn-circle',
        Circle,
        { cx: ctrl.foldBtn.x, cy: outY + ctrl.foldBtn.y, r: 8, fill: '#FFFFFF', stroke: attributes.branchColor, lineWidth: 1.5, cursor: 'pointer', zIndex: 20 },
        container,
      )
      this.upsert(
        'fold-btn-line',
        Path,
        {
          fill: 'none',
          d: `M ${ctrl.foldBtn.x - 3.5} ${outY + ctrl.foldBtn.y} H ${ctrl.foldBtn.x + 3.5}`,
          stroke: attributes.branchColor,
          lineWidth: 1.5,
          pointerEvents: 'none',
          zIndex: 21,
        },
        container,
      )
    } else {
      this.upsert('fold-btn-circle', Circle, false, container)
      this.upsert('fold-btn-line', Path, false, container)
    }

    if (showControls) {
      this.upsert(
        'quick-add-c',
        Circle,
        { cx: ctrl.quickAdd.x, cy: outY + ctrl.quickAdd.y, r: 8, fill: '#1A6AFF', stroke: '#FFFFFF', lineWidth: 1.5, cursor: 'pointer', zIndex: 20 },
        container,
      )
      this.upsert(
        'quick-add-p',
        Path,
        {
          fill: 'none',
          d: `M ${ctrl.quickAdd.x - 3.5} ${outY + ctrl.quickAdd.y} H ${ctrl.quickAdd.x + 3.5} M ${ctrl.quickAdd.x} ${outY + ctrl.quickAdd.y - 3.5} V ${outY + ctrl.quickAdd.y + 3.5}`,
          stroke: '#FFFFFF',
          lineWidth: 1.5,
          pointerEvents: 'none',
          zIndex: 21,
        },
        container,
      )
    } else {
      this.upsert('quick-add-c', Circle, false, container)
      this.upsert('quick-add-p', Path, false, container)
    }

    if (attributes.selected && !attributes.isEditing) {
      this.upsert(
        'resize-r',
        Rect,
        {
          x: hw + 1.5,
          y: -7,
          width: 4,
          height: 14,
          radius: 2,
          fill: '#389BFF',
          stroke: '#FFFFFF',
          lineWidth: 1,
          cursor: 'ew-resize',
          zIndex: 22,
        },
        container,
      )
    } else {
      this.upsert('resize-r', Rect, false, container)
    }

    return undefined
  }
}

/** Sample 24-segment normal-offset closed polygon along cubic Bezier for buttery XMind trunk tapering */
function buildTaperedCubicPolygon(
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x3: number,
  y3: number,
  wStart: number,
  wEnd: number,
): string {
  const steps = 22
  const upper: string[] = []
  const lower: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const mt = 1 - t
    const px = mt ** 3 * x0 + 3 * mt ** 2 * t * cx1 + 3 * mt * t ** 2 * cx2 + t ** 3 * x3
    const py = mt ** 3 * y0 + 3 * mt ** 2 * t * cy1 + 3 * mt * t ** 2 * cy2 + t ** 3 * y3
    const tx = 3 * mt ** 2 * (cx1 - x0) + 6 * mt * t * (cx2 - cx1) + 3 * t ** 2 * (x3 - cx2)
    const ty = 3 * mt ** 2 * (cy1 - y0) + 6 * mt * t * (cy2 - cy1) + 3 * t ** 2 * (y3 - cy2)
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len
    const ny = tx / len
    const hw = (wStart + (wEnd - wStart) * t) / 2
    upper.push(`${(px + nx * hw).toFixed(1)} ${(py + ny * hw).toFixed(1)}`)
    lower.unshift(`${(px - nx * hw).toFixed(1)} ${(py - ny * hw).toFixed(1)}`)
  }
  return `M ${upper[0]} L ${upper.slice(1).join(' L ')} L ${lower.join(' L ')} Z`
}

/** 外框 6 形态轮廓（收割 7.md：+scallop 扇贝/bracket 方括/polygon 凸包） */
export function buildBoundaryOutlinePath(shape: string, w: number, h: number): string {
  const hw = w / 2
  const hh = h / 2
  if (shape === 'cloud') {
    const bumps = Math.max(4, Math.round(w / 34))
    const stepX = w / bumps
    let d = `M ${-hw} ${hh - 7}`
    d += ` Q ${-hw - 8} 0 ${-hw + 5} ${-hh + 7}`
    for (let i = 0; i < bumps; i++) {
      const x1 = -hw + 5 + i * stepX
      const x2 = i === bumps - 1 ? hw - 5 : -hw + 5 + (i + 1) * stepX
      const mx = (x1 + x2) / 2
      d += ` Q ${mx} ${-hh - 8} ${x2} ${-hh + 5}`
    }
    d += ` Q ${hw + 8} 0 ${hw - 5} ${hh - 5}`
    for (let i = bumps - 1; i >= 0; i--) {
      const x2 = i === 0 ? -hw : -hw + i * stepX
      const x1 = -hw + (i + 1) * stepX
      const mx = (x1 + x2) / 2
      d += ` Q ${mx} ${hh + 8} ${x2} ${hh - 5}`
    }
    return `${d} Z`
  }
  if (shape === 'wave') {
    const cols = Math.max(4, Math.round(w / 24))
    const dx = w / cols
    let d = `M ${-hw} ${-hh + 6}`
    for (let i = 0; i < cols; i++) {
      const x1 = -hw + i * dx + dx / 2
      const x2 = -hw + (i + 1) * dx
      d += ` Q ${x1} ${-hh - 5} ${x2} ${-hh + 6}`
    }
    d += ` V ${hh - 6}`
    for (let i = cols - 1; i >= 0; i--) {
      const x1 = -hw + i * dx + dx / 2
      const x2 = -hw + i * dx
      d += ` Q ${x1} ${hh + 5} ${x2} ${hh - 6}`
    }
    return `${d} Z`
  }
  if (shape === 'scallop') {
    // 扇贝边框：四边半圆凸起（收割 7.md buildScallopRectPath）
    const step = 18
    const amp = 5
    let d = `M ${-hw} ${-hh}`
    for (let cx = -hw; cx < hw; cx += step) {
      const nx = Math.min(hw, cx + step)
      d += ` Q ${(cx + nx) / 2} ${-hh - amp} ${nx} ${-hh}`
    }
    for (let cy = -hh; cy < hh; cy += step) {
      const ny = Math.min(hh, cy + step)
      d += ` Q ${hw + amp} ${(cy + ny) / 2} ${hw} ${ny}`
    }
    for (let cx = hw; cx > -hw; cx -= step) {
      const nx = Math.max(-hw, cx - step)
      d += ` Q ${(cx + nx) / 2} ${hh + amp} ${nx} ${hh}`
    }
    for (let cy = hh; cy > -hh; cy -= step) {
      const ny = Math.max(-hh, cy - step)
      d += ` Q ${-hw - amp} ${(cy + ny) / 2} ${-hw} ${ny}`
    }
    return `${d} Z`
  }
  if (shape === 'polygon') {
    // 凸包六边形轮廓
    const cut = Math.min(16, hw * 0.25)
    return `M ${-hw + cut} ${-hh} H ${hw - cut} L ${hw} 0 L ${hw - cut} ${hh} H ${-hw + cut} L ${-hw} 0 Z`
  }
  if (shape === 'bracket') {
    const arm = Math.min(10, hw * 0.2)
    return `M ${-hw + arm} ${-hh} H ${-hw} V ${hh} H ${-hw + arm} M ${hw - arm} ${-hh} H ${hw} V ${hh} H ${hw - arm}`
  }
  return ''
}

export interface DecorationNodeAttrs extends BaseNodeStyleProps {
  decoKind: 'boundary-box' | 'brace-curly' | 'summary-bracket' | 'fish-spine' | 'timeline-spine' | 'callout-bubble'
  boxW: number
  boxH: number
  pathD?: string
  color: string
  title?: string
  side?: number
  boundaryShape?: string
  /** 外框被选中（1205/4-6.md：外框可选中→改名/删除）：实线高亮描边 */
  selected?: boolean
  /** 标准主题（正版 theme 块）的装饰线宽 / 虚线；缺省走自带常量 */
  ringWidth?: number
  ringDash?: number[]
  strokeWidth?: number
  /** 气泡标注的填充 / 文字色 / 字号 / 字重（标准主题 calloutTopic 角色）；缺省走自带的黄色便签观感 */
  fill?: string
  textColor?: string
  fontSize?: number
  fontWeight?: number
}

/**
 * 外框标题药丸的几何（节点局部坐标，原点 = 外框中心）。
 * 渲染与画布命中测试共用——两边各写一份必然漂移。
 */
export function boundaryPillRect(
  boxW: number,
  boxH: number,
  title: string | undefined,
): { x: number; y: number; w: number; h: number } | null {
  if (!title) return null
  return { x: -boxW / 2 + 10, y: -boxH / 2 - 10, w: Math.max(48, title.length * 12 + 18), h: 20 }
}

/** 外框选中描边色（与画布选中态主蓝一致） */
const SELECTED_BOUNDARY_COLOR = '#1A6AFF'

export class DecorationNode extends BaseNode<DecorationNodeAttrs> {
  static style = { fill: 'transparent', label: false, halo: false }

  protected drawKeyShape(attr: Required<DecorationNodeAttrs>, container: Group): DisplayObject | undefined {
    const hw = attr.boxW / 2
    const hh = attr.boxH / 2
    if (attr.decoKind === 'boundary-box') {
      // 收割 7.md：6 形态外框轮廓（scallop 扇贝/bracket 方括/polygon 凸包为本轮新增）
      const outlineD = buildBoundaryOutlinePath(attr.boundaryShape ?? 'roundedRect', attr.boxW, attr.boxH)
      const isOutline = attr.boundaryShape !== 'roundedRect'
      const ringStroke = attr.selected ? SELECTED_BOUNDARY_COLOR : attr.color
      // 实线用空数组而不是 undefined：attr(undefined) 未必清得掉旧虚线
      const ringDash: number[] = attr.selected ? [] : attr.ringDash ? [...attr.ringDash] : [...BOUNDARY_RING_DASH]
      const ringWidth = attr.selected ? 2.4 : (attr.ringWidth ?? BOUNDARY_RING_WIDTH)
      const _box = this.upsert(
        'bnd-rect',
        Rect,
        {
          x: -hw,
          y: -hh,
          width: attr.boxW,
          height: attr.boxH,
          radius: 10,
          fill: hexWithAlpha(attr.color, '10'),
          stroke: ringStroke,
          lineWidth: ringWidth,
          lineDash: ringDash,
          pointerEvents: 'stroke',
          zIndex: 0,
          opacity: isOutline ? 0 : 1,
        },
        container,
      )
      void _box
      if (isOutline) {
        this.upsert(
          'bnd-outline',
          Path,
          {
            d: outlineD,
            fill: hexWithAlpha(attr.color, '10'),
            stroke: ringStroke,
            lineWidth: ringWidth,
            lineDash: ringDash,
            pointerEvents: 'stroke',
            zIndex: 0,
          },
          container,
        )
      } else {
        this.upsert('bnd-outline', Path, false, container)
      }
      if (attr.title) {
        const pill = boundaryPillRect(attr.boxW, attr.boxH, attr.title)
        const pillW = pill?.w ?? 48
        this.upsert(
          'bnd-pill',
          Rect,
          { x: -hw + 10, y: -hh - 10, width: pillW, height: 20, radius: 5, fill: attr.color, cursor: 'pointer', zIndex: 2 },
          container,
        )
        this.upsert(
          'bnd-txt',
          Text,
          {
            x: -hw + 10 + pillW / 2,
            y: -hh,
            text: attr.title,
            fill: '#FFFFFF',
            fontSize: 11,
            fontWeight: 600,
            fontFamily: FONT_FAMILY,
            textAlign: 'center',
            textBaseline: 'middle',
            pointerEvents: 'none',
            zIndex: 3,
          },
          container,
        )
      } else {
        this.upsert('bnd-pill', Rect, false, container)
        this.upsert('bnd-txt', Text, false, container)
      }
      return undefined
    }

    if (attr.decoKind === 'callout-bubble') {
      this.upsert(
        'callout-p',
        Path,
        {
          d: buildShapePath('callout', attr.boxW, attr.boxH, 6),
          fill: attr.fill ?? CALLOUT_FILL,
          // 描边色：标准主题下与填充同色（气泡是实心块，不另描一圈）；自带观感是琥珀描边
          stroke: attr.fill ? attr.fill : CALLOUT_STROKE,
          lineWidth: 1.4,
          cursor: 'pointer',
          zIndex: 1,
        },
        container,
      )
      this.upsert(
        'callout-t',
        Text,
        {
          x: 0,
          y: -4,
          text: attr.title ?? '',
          fill: attr.textColor ?? CALLOUT_TEXT,
          fontSize: attr.fontSize ?? CALLOUT_FONT_SIZE,
          fontWeight: attr.fontWeight ?? 500,
          fontFamily: FONT_FAMILY,
          textAlign: 'center',
          textBaseline: 'middle',
          pointerEvents: 'none',
          zIndex: 2,
        },
        container,
      )
      return undefined
    }

    if (attr.decoKind === 'fish-spine') {
      const dir = attr.side ?? 1
      const endX = dir * attr.boxW
      return this.upsert(
        'fish-p',
        Path,
        {
          d: `M 0 0 L ${endX} 0 M ${endX} 0 L ${endX + dir * 14} -11 L ${endX + dir * 9} 0 L ${endX + dir * 14} 11 Z`,
          fill: attr.color,
          stroke: attr.color,
          lineWidth: 2.6,
          lineCap: 'round',
          pointerEvents: 'none',
        },
        container,
      )
    }

    if (attr.decoKind === 'timeline-spine') {
      return this.upsert(
        'tl-rect',
        Rect,
        { x: 0, y: 0, width: attr.boxW, height: attr.boxH, radius: 2, fill: attr.color, pointerEvents: 'none' },
        container,
      )
    }

    return this.upsert(
      'curly',
      Path,
      {
        d: attr.pathD ?? 'M 0 0',
        fill: 'none',
        stroke: attr.color,
        lineWidth: attr.strokeWidth ?? BRACE_LINE_WIDTH,
        lineCap: 'round',
        lineJoin: 'round',
        pointerEvents: 'none',
      },
      container,
    )
  }
}

export interface TopicEdgeAttrs extends BaseEdgeStyleProps {
  sx: number
  sy: number
  tx: number
  ty: number
  targetUnderlineEndX?: number
  lineStyle: BranchLineStyle
  edgeKind: string
  ribX?: number
  ribY?: number
  tapered?: boolean
  branchColor: string
  branchWidth: number
  dimmed?: boolean
}

export type TopicEdgePathInput = Pick<
  TopicEdgeAttrs,
  'sx' | 'sy' | 'tx' | 'ty' | 'targetUnderlineEndX' | 'lineStyle' | 'edgeKind' | 'ribX' | 'ribY' | 'tapered'
>

/**
 * 主题连线路径 d 串（画布 / SVG 导出 / 缩略图共用；端点由 chamind-layout.resolveEdgeEndpoints 解算）。
 * 1205/2.md 之前导出侧另写了一份简化版：折线一律画成贝塞尔、树图画成斜线、锥形画成填充线
 */
export function buildTopicEdgePath(attributes: TopicEdgePathInput): string {
    const { sx, sy, tx, ty, lineStyle, edgeKind, ribX, ribY, targetUnderlineEndX } = attributes
    const tail = targetUnderlineEndX !== undefined ? ` L ${targetUnderlineEndX} ${ty}` : ''

    if (edgeKind === 'fishbone-rib' && ribX !== undefined && ribY !== undefined) {
      return `M ${ribX} ${ribY} L ${tx} ${ty}${tail}`
    }
    if (edgeKind === 'fishbone-sub' && ribX !== undefined && ribY !== undefined) {
      return `M ${ribX} ${ribY} L ${tx} ${ty}${tail}`
    }
    if (edgeKind === 'timeline' && ribX !== undefined && ribY !== undefined) {
      return `M ${ribX} ${ribY} L ${tx} ${ty}${tail}`
    }
    if (edgeKind === 'tree') {
      const r = Math.min(6, Math.abs(ty - sy) / 2, Math.abs(tx - sx) / 2)
      const dx = tx >= sx ? 1 : -1
      return `M ${sx} ${sy} L ${sx} ${ty - r} Q ${sx} ${ty} ${sx + dx * r} ${ty} L ${tx} ${ty}${tail}`
    }
    if (edgeKind === 'orgchart') {
      const midY = (sy + ty) / 2
      const r = Math.min(6, Math.abs(tx - sx) / 2, Math.abs(ty - sy) / 4)
      const dx = tx >= sx ? 1 : -1
      const dy = ty >= sy ? 1 : -1
      if (Math.abs(tx - sx) < 2) return `M ${sx} ${sy} L ${tx} ${ty}`
      return `M ${sx} ${sy} L ${sx} ${midY - dy * r} Q ${sx} ${midY} ${sx + dx * r} ${midY} L ${tx - dx * r} ${midY} Q ${tx} ${midY} ${tx} ${midY + dy * r} L ${tx} ${ty}`
    }

    const dx = tx - sx
    if (lineStyle === 'elbow') {
      const stem = sx + Math.sign(dx || 1) * 16
      return `M ${sx} ${sy} L ${stem} ${sy} L ${stem} ${ty} L ${tx} ${ty}${tail}`
    }
    if (lineStyle === 'roundedElbow') {
      const dir = Math.sign(dx || 1)
      const stem = sx + dir * 16
      const dy = ty - sy
      if (Math.abs(dy) < 3) return `M ${sx} ${sy} L ${tx} ${ty}${tail}`
      const r = Math.min(7, Math.abs(dy) / 2, Math.abs(tx - stem) / 2)
      const sySign = Math.sign(dy)
      return `M ${sx} ${sy} L ${stem} ${sy} L ${stem} ${ty - sySign * r} Q ${stem} ${ty} ${stem + dir * r} ${ty} L ${tx} ${ty}${tail}`
    }
    if (lineStyle === 'straight') {
      const stem = sx + Math.sign(dx || 1) * 14
      return `M ${sx} ${sy} L ${stem} ${sy} L ${tx} ${ty}${tail}`
    }
    if (lineStyle === 'arc') {
      return `M ${sx} ${sy} Q ${sx} ${ty} ${tx} ${ty}${tail}`
    }

    const cx1 = sx + dx * 0.46
    const cy1 = sy
    const cx2 = sx + dx * 0.52
    const cy2 = ty
    if (attributes.tapered) {
      return buildTaperedCubicPolygon(sx, sy, cx1, cy1, cx2, cy2, tx, ty, 6.4, 2)
    }
    return `M ${sx} ${sy} C ${cx1} ${cy1} ${cx2} ${cy2} ${tx} ${ty}${tail}`
}

export class TopicEdge extends BaseEdge {
  protected getKeyPath(attributes: Required<TopicEdgeAttrs>): PathArray {
    return dStringToPathArray(buildTopicEdgePath(attributes))
  }

  protected drawKeyShape(attributes: Required<TopicEdgeAttrs>, container: Group): Path {
    const isTaper = Boolean(attributes.tapered && attributes.lineStyle === 'curve' && attributes.edgeKind === 'mindmap')
    const _edgeP = this.upsert(
      'edge-key',
      Path,
      {
        d: this.getKeyPath(attributes),
        fill: isTaper ? attributes.branchColor : 'none',
        stroke: attributes.branchColor,
        lineWidth: isTaper ? 0.6 : attributes.branchWidth,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: attributes.dimmed ? 0.18 : 1,
        pointerEvents: 'none',
      },
      container,
    )
    // Seamless underline tail when root->main is tapered and child is underline
    if (isTaper && attributes.targetUnderlineEndX !== undefined) {
      this.upsert(
        'taper-tail',
        Line,
        {
          x1: attributes.tx,
          y1: attributes.ty,
          x2: attributes.targetUnderlineEndX,
          y2: attributes.ty,
          stroke: attributes.branchColor,
          lineWidth: 2,
          lineCap: 'round',
          opacity: attributes.dimmed ? 0.18 : 1,
          pointerEvents: 'none',
        },
        container,
      )
    } else {
      this.upsert('taper-tail', Line, false, container)
    }
    if (attributes.edgeKind === 'timeline' && attributes.ribX !== undefined && attributes.ribY !== undefined) {
      this.upsert(
        'tl-dot',
        Circle,
        { cx: attributes.ribX, cy: attributes.ribY, r: 4.5, fill: '#FFFFFF', stroke: attributes.branchColor, lineWidth: 2.2 },
        container,
      )
    } else {
      this.upsert('tl-dot', Circle, false, container)
    }
    return _edgeP as Path
  }
}

export interface RelationshipEdgeAttrs extends BaseEdgeStyleProps {
  sx: number
  sy: number
  tx: number
  ty: number
  c1x: number
  c1y: number
  c2x: number
  c2y: number
  relTitle?: string
  selected?: boolean
  /** 标准主题（正版 theme 块）的联系线颜色；缺省琥珀 REL_COLOR */
  relColor?: string
  /** 标准主题的线宽 / 是否虚线；缺省 1.8 虚线（自带观感） */
  relWidth?: number
  relDash?: boolean
  /** 两端的箭头形（官方 arrow-begin-class / arrow-end-class）；缺省起点无、终点开口 V（自带观感） */
  relBeginArrow?: RelArrowKind
  relEndArrow?: RelArrowKind
}

/** 联系线箭头形：官方 arrowShape 类别归并后的五档 + 无 */
export type RelArrowKind = 'none' | 'triangle' | 'openArrow' | 'diamond' | 'dot' | 'stealth'



// ---- 联系线观感：画布 RelationshipEdge 与 SVG 导出 / 缩略图共用（各写一份必然漂移）----

/** 联系线曲线色（未选中态；选中态见 REL_SELECTED_COLOR） */
export const REL_COLOR = '#F59E0B'
export const REL_SELECTED_COLOR = '#1A6AFF'
export const REL_LABEL_BG = '#FFFBEB'
export const REL_LABEL_TEXT = '#B45309'

/** 联系线曲线的四对端点 / 控制点（世界坐标） */
export interface RelCurveInput {
  sx: number
  sy: number
  c1x: number
  c1y: number
  c2x: number
  c2y: number
  tx: number
  ty: number
}

/** 三次贝塞尔路径串（世界坐标） */
export function relCurvePath(g: RelCurveInput): string {
  return `M ${g.sx} ${g.sy} C ${g.c1x} ${g.c1y} ${g.c2x} ${g.c2y} ${g.tx} ${g.ty}`
}

/** 开口 V 形箭头（沿切线方向；长 9、张角 ±0.45rad）——自带观感，也是官方 open-arrow 类别 */
export function relArrowPath(tx: number, ty: number, c2x: number, c2y: number): string {
  const ang = Math.atan2(ty - c2y, tx - c2x)
  const al = 9
  return `M ${tx - al * Math.cos(ang - 0.45)} ${ty - al * Math.sin(ang - 0.45)} L ${tx} ${ty} L ${tx - al * Math.cos(ang + 0.45)} ${ty - al * Math.sin(ang + 0.45)}`
}

const f1 = (n: number): string => String(Math.round(n * 100) / 100)

/**
 * 任意一端的箭头路径：尖端在 (tipX, tipY)，来向取控制点 (fromX, fromY) → 尖端。
 * 开口 V 是描边路径（fill none）；三角 / 实心镖 / 菱形 / 圆点是实心路径——画布与 SVG 导出共用。
 */
export function relArrowHeadPath(kind: RelArrowKind, tipX: number, tipY: number, fromX: number, fromY: number): string {
  if (kind === 'none') return ''
  const ang = Math.atan2(tipY - fromY, tipX - fromX)
  if (kind === 'openArrow') return relArrowPath(tipX, tipY, fromX, fromY)
  const at = (back: number, side: number): string => `${f1(tipX - back * Math.cos(ang) + side * Math.sin(ang))} ${f1(tipY - back * Math.sin(ang) - side * Math.cos(ang))}`
  switch (kind) {
    case 'diamond':
      return `M ${tipX} ${tipY} L ${at(5, 4.2)} L ${at(10, 0)} L ${at(5, -4.2)} Z`
    case 'dot':
      return `M ${at(0, 4)} A 4 4 0 1 0 ${at(0, -4)} A 4 4 0 1 0 ${at(0, 4)} Z`
    case 'stealth':
      return `M ${tipX} ${tipY} L ${at(11, 5)} L ${at(7.5, 0)} L ${at(11, -5)} Z`
    default:
      // triangle（官方缺省）
      return `M ${tipX} ${tipY} L ${at(10, 4.6)} L ${at(10, -4.6)} Z`
  }
}

/** 这档箭头是描边路径还是实心路径 */
export function relArrowIsFilled(kind: RelArrowKind): boolean {
  return kind !== 'none' && kind !== 'openArrow'
}

/** 中点标签药丸（t = 0.5 处，宽随字数） */
export function relLabelBox(mx: number, my: number, title: string): { x: number; y: number; w: number; h: number } {
  const pw = Math.max(40, title.length * 12 + 16)
  return { x: mx - pw / 2, y: my - 10, w: pw, h: 20 }
}

// ---- 装饰件默认色（括线 / 概要括号 / 外框环 / 时间轴脊 / 鱼骨刺）：画布与 SVG 导出共用 ----
export const DECO_COLOR = '#64748B'
/** 括线类（花括号 / 概要括号）线宽 */
export const BRACE_LINE_WIDTH = 1.8
/** 外框环：线宽 / 虚线节距（选中态见 SELECTED_BOUNDARY_COLOR，选中后 2.4 实线） */
export const BOUNDARY_RING_WIDTH = 1.6
export const BOUNDARY_RING_DASH: [number, number] = [6, 4]

export class RelationshipEdge extends BaseEdge {
  protected getKeyPath(a: Required<RelationshipEdgeAttrs>): PathArray {
    return dStringToPathArray(relCurvePath(a))
  }

  protected drawKeyShape(a: Required<RelationshipEdgeAttrs>, container: Group) {
    const color = a.selected ? REL_SELECTED_COLOR : (a.relColor ?? REL_COLOR)
    const beginArrow = a.relBeginArrow ?? 'none'
    const endArrow = a.relEndArrow ?? 'openArrow'
    // 收割 9.md G-04 前置：14px 透明命中带——1.6px 虚线难以点中（R48e 已知缺陷），选中/拖柄全靠它
    const _hit = this.upsert(
      'rel-hit',
      Path,
      {
        d: this.getKeyPath(a),
        fill: 'none',
        stroke: 'rgba(0,0,0,0.001)',
        lineWidth: 14,
        pointerEvents: 'stroke',
        cursor: 'pointer',
      },
      container,
    )
    void _hit
    const _curve = this.upsert(
      'rel-curve',
      Path,
      {
        d: this.getKeyPath(a),
        fill: 'none',
        stroke: color,
        // 标准主题的线宽 / 虚线来自 theme.relationship 角色；缺省 1.8 虚线（自带观感）
        lineWidth: a.selected ? Math.max(2.2, a.relWidth ?? 0) : (a.relWidth ?? 1.8),
        lineDash: (a.relDash ?? true) ? [5, 4] : [],
        cursor: 'pointer',
        pointerEvents: 'none',
      },
      container,
    )
    // 两端箭头：官方 arrow-begin-class / arrow-end-class（真实文件：起点 none、终点 triangle）
    const drawArrow = (key: string, kind: RelArrowKind, tipX: number, tipY: number, fromX: number, fromY: number): void => {
      const d = relArrowHeadPath(kind, tipX, tipY, fromX, fromY)
      if (d === '') {
        this.upsert(key, Path, false, container)
        return
      }
      const filled = relArrowIsFilled(kind)
      this.upsert(
        key,
        Path,
        {
          d,
          fill: filled ? color : 'none',
          stroke: filled ? 'none' : color,
          lineWidth: 2,
          lineJoin: 'round',
          pointerEvents: 'none',
        },
        container,
      )
    }
    drawArrow('rel-arrow', endArrow, a.tx, a.ty, a.c2x, a.c2y)
    drawArrow('rel-arrow-begin', beginArrow, a.sx, a.sy, a.c1x, a.c1y)
    // Midpoint label
    const mx = 0.125 * a.sx + 0.375 * a.c1x + 0.375 * a.c2x + 0.125 * a.tx
    const my = 0.125 * a.sy + 0.375 * a.c1y + 0.375 * a.c2y + 0.125 * a.ty
    if (a.relTitle) {
      const box = relLabelBox(mx, my, a.relTitle)
      // 标准主题色下标签药丸同色系淡底；缺省琥珀药丸
      const lblBg = a.relColor ? hexWithAlpha(a.relColor, '1A') : REL_LABEL_BG
      const lblTx = a.relColor ?? REL_LABEL_TEXT
      this.upsert('rel-lbl-bg', Rect, { x: box.x, y: box.y, width: box.w, height: box.h, radius: 10, fill: lblBg, stroke: color, lineWidth: 1.2 }, container)
      this.upsert('rel-lbl-t', Text, { x: mx, y: my, text: a.relTitle, fill: lblTx, fontSize: 11, fontWeight: 600, fontFamily: FONT_FAMILY, textAlign: 'center', textBaseline: 'middle' }, container)
    } else {
      this.upsert('rel-lbl-bg', Rect, false, container)
      this.upsert('rel-lbl-t', Text, false, container)
    }
    // Dual interactive Bezier handles when selected
    if (a.selected) {
      this.upsert('h1-stem', Line, { x1: a.sx, y1: a.sy, x2: a.c1x, y2: a.c1y, stroke: '#94A3B8', lineDash: [3, 3], lineWidth: 1 }, container)
      this.upsert('h2-stem', Line, { x1: a.tx, y1: a.ty, x2: a.c2x, y2: a.c2y, stroke: '#94A3B8', lineDash: [3, 3], lineWidth: 1 }, container)
      this.upsert('h1-knob', Circle, { cx: a.c1x, cy: a.c1y, r: 5.5, fill: '#FACC15', stroke: '#1A6AFF', lineWidth: 1.8, cursor: 'grab' }, container)
      this.upsert('h2-knob', Circle, { cx: a.c2x, cy: a.c2y, r: 5.5, fill: '#FACC15', stroke: '#1A6AFF', lineWidth: 1.8, cursor: 'grab' }, container)
    } else {
      this.upsert('h1-stem', Line, false, container)
      this.upsert('h2-stem', Line, false, container)
      this.upsert('h1-knob', Circle, false, container)
      this.upsert('h2-knob', Circle, false, container)
    }
    return undefined
  }
}

let registered = false
export function ensureChamindElementsRegistered(): void {
  if (registered) return
  register(ExtensionCategory.NODE, 'chamind-topic', TopicNode)
  register(ExtensionCategory.NODE, 'chamind-deco', DecorationNode)
  register(ExtensionCategory.EDGE, 'chamind-edge', TopicEdge)
  register(ExtensionCategory.EDGE, 'chamind-rel', RelationshipEdge)
  registered = true
}

