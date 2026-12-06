// src/xmind/standard-theme.ts
// 「标准主题级联」：解析正版 XMind 写进 content.json 的 `sheet.theme` 块（角色样式 + 彩虹色板），
// 给没有显式选用 chaMind 主题的表提供逐级视觉默认值。嫁接进渲染层的 resolveTopicVisual，不废弃自有样式协议。
//
// 一手依据：官方 SDK（xmindltd/xmind-sdk-js model.ts / themes/*.json）+ 一份真实 XMind 24.01 产出文件
// （中心主题.xmind）自带缩略图的像素级实测标定（比例尺 1.77 缩略图像素 / 世界像素，由自由主题坐标定出）：
//   - 一级分支底色 = map.properties['multi-line-colors'] 第 i 色；
//   - 子主题底色 = 分支色 20% 叠画布底色，**所有层级同一档**（8 级深链逐块取色全是 #FED9D8）；
//   - 子主题文字 = 分支色加深（拟合：HSV 亮度 ×0.4、饱和度 ×1.25；红 #F9423A → 实测 #620703）；
//   - `fo:color: inherited` 的文字色按 WCAG 亮度二选一（拟合阈值 0.32：红 0.243 → 白字、绿 0.374 → 墨色字）；
//   - 字号 "30pt / 18pt / 14pt" 就是 30 / 18 / 14 世界像素（见 XMIND_PT_TO_PX）；
//   - 连线归属父节点：central line-class = curve 3pt，main/sub = roundedElbow 2pt；
//   - `svg:fill` 缺省即无底（官方 business / snowbrush 主题的 subTopic 都没有这个键，正版里子主题是纯文字），
//     写 `inherited` 才取分支色（一级 100%、子级 20% 淡底）。

import type { XMindRelationship, XMindSheet, XMindTopic } from '../types'

/**
 * XMind 主题里的 "18pt" 就是 18 个世界像素，不是 CSS 的 4/3 px。同一份缩略图上三处独立实测：
 * 字号（自由主题「自由主题」4 字墨迹宽 54.2 世界像素 → 每字 13.55 ≈ 14pt；中心 4 字 117.5 → 每字 29.4 ≈ 30pt）、
 * 线宽（2pt 的子分支线约 3.1 缩略图像素 ≈ 1.75 世界像素，按 4/3 折算是 2.67 → 对不上）、
 * 以及 7.md 自己的说法（"18pt 对应 18 世界像素"）。
 */
export const XMIND_PT_TO_PX = 1

const ROLE_KEYS = [
  'map',
  'centralTopic',
  'mainTopic',
  'subTopic',
  'floatingTopic',
  'centralFloatingTopic',
  'summaryTopic',
  'calloutTopic',
  'importantTopic',
  'minorTopic',
  'expiredTopic',
  'boundary',
  'summary',
  'relationship',
] as const

/** 命名角色之外，官方主题还能带 `level3` … `levelN`（snowbrush 主题就有 level3）：对同层级及更深主题生效 */
export type StandardRole = (typeof ROLE_KEYS)[number] | (string & {})

export interface StandardThemeSpec {
  /** map.properties['multi-line-colors']（空格分隔 hex）——一级分支彩虹色板 */
  multiLine: string[]
  /** map.properties['color-list']（六槽基底色；槽 0 = 对比墨色） */
  colorList: string[]
  /** 对比墨色 = colorList[0]，缺省 #000229 */
  ink: string
  /** map 的 svg:fill（画布底色；只收十六进制，其余原样放行我们自己的默认） */
  canvasBg: string | null
  /** map 的 line-tapered !== 'none'（官方两套内置主题都显式写 tapered，真实文件显式写 none） */
  lineTapered: boolean
  /** 各角色样式的原始属性（键名保持官方写法；已并入 styles[] 引用条目） */
  roles: Record<string, Record<string, string>>
}

const HEX = /^#[0-9a-fA-F]{6}$/

function propsOf(entry: unknown): Record<string, string> | null {
  if (typeof entry !== 'object' || entry === null) return null
  const props = (entry as { properties?: unknown }).properties
  if (typeof props !== 'object' || props === null) return null
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(props as Record<string, unknown>)) {
    if (typeof v === 'string') out[k] = v
  }
  return Object.keys(out).length > 0 ? out : null
}

function splitColorList(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(/\s+/)
    .map((c) => c.trim())
    .filter((c) => HEX.test(c))
}

// ---- styles[] 引用层（表级样式条目） -----------------------------------------------------------------------
// 官方 SDK 的 Style 模型是 { id, type, properties }；主题角色与主题都可以只带 id / styleId、属性放进表级
// `styles: [{ id, type, properties }]` 数组（官方 themes/*.json 的角色就是 styleId + 内联属性并存）。
// 1205/5.md 起 chaMind 自己落盘也写这个形态（见 compat.ts），读的时候两处都要认。

// 按 styles 数组对象缓存，不按表：编辑器的配方会对草稿对象先读后写，草稿随后原样成为状态——
// 按表缓存的结论会跟着草稿进入已提交状态（渲染层 standardThemeOf 踩过同一个坑）。口径同彼处：缓存键 = 结论所依赖的对象本身
const sheetStylesCache = new WeakMap<object, Map<string, Record<string, string>>>()

/** 表级样式条目 `styles: [{ id, type, properties }]`：id → 属性（按 styles 数组对象缓存） */
export function sheetStyleProperties(sheet: XMindSheet): Map<string, Record<string, string>> {
  const styles = (sheet as { styles?: unknown }).styles
  if (!Array.isArray(styles)) return new Map()
  let map = sheetStylesCache.get(styles)
  if (map) return map
  map = new Map()
  for (const entry of styles) {
    if (typeof entry !== 'object' || entry === null) continue
    const id = (entry as { id?: unknown }).id
    const props = propsOf(entry)
    if (typeof id === 'string' && props) map.set(id, props)
  }
  sheetStylesCache.set(styles, map)
  return map
}

/**
 * 解析一个样式引用：先取 `styles[]` 里被引用的条目，再叠上内联 `properties`。
 * 内联属性永远最优先；`styleId` 与「只有 id 没有属性」的引用都按 id 查表。
 */
export function resolveStyleProperties(
  sheet: XMindSheet,
  style: unknown,
  styleId?: unknown,
): Record<string, string> | null {
  const entry = typeof style === 'object' && style !== null ? (style as { id?: unknown; styleId?: unknown; properties?: unknown }) : undefined
  const inline = propsOf(style)
  const refId =
    typeof styleId === 'string'
      ? styleId
      : typeof entry?.styleId === 'string'
        ? entry.styleId
        : !inline && typeof entry?.id === 'string'
          ? entry.id
          : undefined
  const referenced = refId !== undefined ? sheetStyleProperties(sheet).get(refId) : undefined
  if (referenced && inline) return { ...referenced, ...inline }
  return referenced ?? inline ?? null
}

/** 主题自带的标准样式（`styleId` 引用的条目 + 内联 `style.properties`，官方级联里最具体的一层） */
export function topicStandardStyle(sheet: XMindSheet, topic: XMindTopic): Record<string, string> | null {
  const t = topic as { styleId?: unknown; style?: unknown }
  return resolveStyleProperties(sheet, t.style, t.styleId)
}

/** 是否走标准主题：表上没有显式选用 chaMind 主题（只存了标签色 / 演说配置 / 联系线手柄这类局部设置不算） */
function usesChamindTheme(sheet: XMindSheet): boolean {
  const cfg = (sheet as { chamindConfig?: unknown }).chamindConfig
  return typeof cfg === 'object' && cfg !== null && typeof (cfg as { themeId?: unknown }).themeId === 'string'
}

/**
 * 解析表上的标准主题块。门槛：表没有显式选用 chaMind 主题（那是我们自己的外观协议，优先）且 theme 块里
 * 有中心/主题/子题三个角色之一——手写的残缺 theme 不至于把整个画布带偏。
 * 纯函数、不改入参。
 */
export function parseStandardTheme(sheet: XMindSheet): StandardThemeSpec | null {
  if (usesChamindTheme(sheet)) return null
  const theme = (sheet as { theme?: unknown }).theme
  if (typeof theme !== 'object' || theme === null) return null
  const roles: Record<string, Record<string, string>> = {}
  const themeRec = theme as Record<string, unknown>
  const entryOf = (key: string): unknown => themeRec[key]
  for (const key of Object.keys(themeRec)) {
    const props = resolveStyleProperties(sheet, entryOf(key))
    if (props) roles[key] = props
  }
  if (!roles.centralTopic && !roles.mainTopic && !roles.subTopic) return null
  // 表级 style（SDK Sheet 模型的 `style`）盖在 map 角色之上
  const map = { ...(roles.map ?? {}), ...(resolveStyleProperties(sheet, (sheet as { style?: unknown }).style) ?? {}) }
  const colorList = splitColorList(map['color-list'])
  const canvasRaw = map['svg:fill']
  return {
    multiLine: splitColorList(map['multi-line-colors']),
    colorList,
    ink: colorList[0] ?? '#000229',
    canvasBg: canvasRaw && HEX.test(canvasRaw) ? canvasRaw : null,
    lineTapered: map['line-tapered'] !== 'none',
    roles,
  }
}

// ---- 色彩与长度工具（导出供测试对账） ------------------------------------------------

export function hexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '').slice(0, 6)
  return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]
}

export function rgbHex(r: number, g: number, b: number): string {
  // 大写输出：与仓库全大写 hex 书写口径一致（#FED9D8 而非 #fed9d8）
  const cl = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).toUpperCase().padStart(2, '0')
  return `#${cl(r)}${cl(g)}${cl(b)}`
}

/** 前景按权重 t 混入底色（t = 前景权重；XMind 的 20% 淡底即 t=0.2 叠白） */
export function mixHex(fg: string, bg: string, t: number): string {
  const a = hexRgb(fg)
  const b = hexRgb(bg)
  return rgbHex(a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t), a[2] * t + b[2] * (1 - t))
}

/** WCAG 相对亮度 */
export function wcagLuminance(hex: string): number {
  const lin = (v: number): number => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  const [r, g, b] = hexRgb(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** 深色文字：分支色加深。拟合自真实文件（红 → #620703）：HSV 亮度 ×0.4、饱和度 ×1.25 */
export function darkenInkHex(hex: string): string {
  const [r, g, b] = hexRgb(hex)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const v = max / 255
  const s = max === 0 ? 0 : (max - min) / max
  const nv = v * 0.4
  const ns = Math.min(1, s * 1.25)
  const c = nv * 255
  const m = c * (1 - ns)
  if (max === min) return rgbHex(c, c, c)
  const d = c - m
  const rn = (r - min) / (max - min)
  const gn = (g - min) / (max - min)
  const bn = (b - min) / (max - min)
  return rgbHex(m + d * rn, m + d * gn, m + d * bn)
}

/** "18pt" / "2px" / "0" → 世界像素；inherited/none/非法 → fallback */
export function parseXMindLengthPx(raw: string | undefined, fallback: number): number {
  if (!raw || raw === 'inherited' || raw === 'none') return fallback
  const m = /^([0-9.]+)\s*(pt|px)?$/.exec(raw.trim())
  if (!m) return fallback
  const n = Number(m[1])
  if (!Number.isFinite(n)) return fallback
  return n
}

export type StandardShape = 'roundedRect' | 'rect' | 'ellipse' | 'underline' | 'diamond' | 'circle' | 'parallelogram'

/** 官方 shape-class → 我们的形状 id；没有可靠对应物的形状返回 null（调用方用层级默认） */
export function mapShapeClass(raw: string | undefined): StandardShape | null {
  const tail = raw?.split('.').pop()
  switch (tail) {
    case 'roundedRect':
      return 'roundedRect'
    case 'rect':
      return 'rect'
    case 'ellipse':
    case 'ellipserect':
      return 'ellipse'
    case 'underline':
      return 'underline'
    case 'diamond':
      return 'diamond'
    case 'circle':
      return 'circle'
    case 'parallelogram':
      return 'parallelogram'
    default:
      return null
  }
}

/** 第一个有定义的值（保留 `inherited` 关键字——填充要区分「继承分支色」与「整条链上都没有」） */
function pickDefined(sources: Array<Record<string, string> | undefined>, key: string): string | undefined {
  for (const src of sources) {
    const v = src?.[key]
    if (v !== undefined) return v
  }
  return undefined
}

function pickNonInherited(sources: Array<Record<string, string> | undefined>, key: string): string | undefined {
  for (const src of sources) {
    const v = src?.[key]
    if (v !== undefined && v !== 'inherited') return v
  }
  return undefined
}

/** 权重：子层级淡底 20%（真实文件 8 级深链实测同一档） */
const SUB_TINT = 0.2

/**
 * 盒子几何按角色标定（单位 = 字号 em；真实缩略图逐块实测后按 1.42 行高折算）：
 * 中心 177.4×69.5 @30px、一级 121×43.5 @18px、子级 63.3×30.5 @14px、自由 78×40.1 @14px
 * （中心按真机实测的 124px 文字推进宽度回调到 0.89em：canvas measureText 的字距略宽于缩略图墨迹）。
 */
const ROLE_BOX: Record<string, { padX: number; padY: number; radius: number; font: number }> = {
  centralTopic: { padX: 0.89, padY: 0.45, radius: 9.5, font: 30 },
  mainTopic: { padX: 0.95, padY: 0.5, radius: 9.5, font: 18 },
  floatingTopic: { padX: 0.785, padY: 0.72, radius: 7, font: 14 },
  centralFloatingTopic: { padX: 0.785, padY: 0.72, radius: 7, font: 14 },
  calloutTopic: { padX: 0.785, padY: 0.72, radius: 7, font: 14 },
}
const DEFAULT_ROLE_BOX = { padX: 0.35, padY: 0.38, radius: 7, font: 14 }

/** `levelN` 角色：对第 N 层及更深主题生效，更深层的更具体角色盖住浅的（level4 盖 level3） */
function levelRoleProps(spec: StandardThemeSpec, role: string, level: number): Record<string, string> | undefined {
  if (role !== 'subTopic' || level < 3) return undefined
  const isLevelRole = (key: string): boolean => /^level\d+$/.test(key)
  const applicable = Object.keys(spec.roles)
    .filter((k) => isLevelRole(k) && Number(k.slice(5)) <= level)
    .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
  if (applicable.length === 0) return undefined
  return Object.assign({}, ...applicable.map((k) => spec.roles[k]!)) as Record<string, string>
}

export interface StandardVisual {
  role: StandardRole
  shape: StandardShape
  fill: string
  textColor: string
  borderStyle: 'none' | 'solid' | 'dash' | 'dot'
  borderWidth: number
  /** 显式的边框色（border-line-color）；null = 跟随分支色 */
  borderColor: string | null
  /** 该分支的基色（子主题继承一级分支的彩虹色；SVG 导出与连线同源） */
  branchBase: string
  fontSize: number
  fontWeight: 400 | 500 | 600 | 700
  fontFamily: string | null
  textAlign: 'left' | 'center' | 'right'
  italic: boolean
  underline: boolean
  lineThrough: boolean
  /** 父节点主导的出线样式（本角色的 line-class / line-width / line-color） */
  outLineClass: 'curve' | 'elbow' | 'roundedElbow' | 'straight' | null
  outLineWidth: number
  outLineColor: string | null
  /** 盒子内边距与圆角（世界像素） */
  padX: number
  padY: number
  radius: number
  darkCanvas: boolean
}

const FALLBACK_FONT_STACK = "'PingFang SC', 'Microsoft YaHei', sans-serif"
const FALLBACK_PALETTE = ['#F9423A', '#F6A04D', '#F3D321', '#00BC7B', '#486AFF', '#4D49BE']

/**
 * 逐级视觉解算。`inline` 是主题自带的标准样式（styleId 引用的条目 + `style.properties`，官方级联里最具体的一层），
 * 盖在语义角色与层级角色之上；渲染层的 chamindStyle（我们自己的协议）在调用侧再盖一层。
 */
export function resolveStandardVisual(
  spec: StandardThemeSpec,
  params: {
    role: StandardRole
    level: number
    branchIndex: number
    /** 主题自带的标准样式（topicStandardStyle） */
    inline?: Record<string, string> | null
    /** 语义快捷样式（topic.class 引用的 important/minor/expired 角色，盖在普通角色之上） */
    semantic?: 'importantTopic' | 'minorTopic' | 'expiredTopic'
  },
): StandardVisual {
  const { role, level, branchIndex } = params
  const semanticProps = params.semantic ? spec.roles[params.semantic] : undefined
  const levelProps = levelRoleProps(spec, role, level)
  const roleProps = spec.roles[role]
  const inline = params.inline ?? undefined
  const sources = [inline, semanticProps, levelProps, roleProps]
  const canvasBg = spec.canvasBg ?? '#FFFFFF'
  const dark = wcagLuminance(canvasBg) < 0.18
  const box = ROLE_BOX[role] ?? DEFAULT_ROLE_BOX

  // 形状：官方 shape-class 优先，缺省圆角矩形（真实文件子主题显式声明 roundedRect——
  // 我们自家新图的「深层下划线」审美只属于 chamindConfig 协议，不套在标准文件上）
  const shape = mapShapeClass(pickNonInherited(sources, 'shape-class')) ?? 'roundedRect'

  // 分支基色：有彩虹色板就按分支序号取色（中心/自由/概要用角色自己的显式填充）；
  // 没有色板的单色主题（官方 business）退到角色链上的 line-color
  // 注意不能用 pickNonInherited：它会跳过 `inherited`，而这里恰恰要区分三种情形——
  // 具体色（显式）/ inherited（取分支色：一级 100%、子级 20% 淡底）/ 整条链上都没有（正版不画底）
  const explicitFill = pickDefined(sources, 'svg:fill')
  const palette = spec.multiLine.length > 0 ? spec.multiLine : null
  const monoBase = pickNonInherited([inline, levelProps, roleProps, spec.roles.mainTopic, spec.roles.centralTopic], 'line-color')
  const branchBase =
    role === 'centralTopic'
      ? explicitFill ?? spec.ink
      : role === 'floatingTopic' || role === 'centralFloatingTopic'
        ? explicitFill ?? '#EEEBEE'
        : role === 'summaryTopic'
          ? pickNonInherited([inline, semanticProps, spec.roles.summaryTopic], 'border-line-color') ?? spec.ink
          : palette
            ? palette[Math.max(0, branchIndex) % palette.length]!
            : monoBase ?? spec.ink

  const fillPattern = pickNonInherited(sources, 'fill-pattern')
  // 概要实体：角色没给显式实心底时一律透明底 + 描边（真实文件 summaryTopic 是 fill-pattern:none）——
  // 不落进子主题的 20% 淡底分支（合成文件缺 summaryTopic 角色时曾渲染成 #CCCCD4 色块，真机抓到）
  const summaryUntinted = role === 'summaryTopic' && (explicitFill === undefined || explicitFill === 'inherited')
  const fillNone = fillPattern === 'none' || shape === 'underline' || explicitFill === 'none' || summaryUntinted
  // 显式填充（语义快捷样式 important/minor 的实心底、或用户在正版里单点过色）优先于层级淡底
  const explicitSolid = !fillNone && explicitFill !== undefined && explicitFill !== 'inherited'
  const inheritedFill = explicitFill === 'inherited'
  const lightText = dark ? '#F3F4F6' : spec.ink
  let fill: string
  let textColor: string = lightText
  if (fillNone) {
    fill = 'transparent'
    textColor = lightText
  } else if (explicitSolid) {
    fill = explicitFill
  } else if (inheritedFill) {
    fill = level >= 2 ? mixHex(branchBase, canvasBg, dark ? SUB_TINT * 1.6 : SUB_TINT) : branchBase
  } else {
    // `svg:fill` 整条链上都没有：正版不画底（官方 business / snowbrush 的子主题就是纯文字）
    fill = 'transparent'
    textColor = lightText
  }
  // 文字色：显式 > 自动。淡底的子主题用加深的分支色（真实文件实测），其余按底色亮度二选一
  const explicitColor = pickNonInherited(sources, 'fo:color')
  if (explicitColor) textColor = explicitColor
  else if (fill !== 'transparent') {
    if (inheritedFill && level >= 2) textColor = dark ? mixHex(branchBase, '#FFFFFF', 0.55) : darkenInkHex(branchBase)
    else textColor = wcagLuminance(fill) > 0.32 ? lightText : '#FFFFFF'
  }

  const rawBorderWidth = pickNonInherited(sources, 'border-line-width')
  // 概要角色只声明描边色不声明宽度（真实文件如此）：缺省给细描边，其余角色 0 = 无边框
  const borderWidth = rawBorderWidth ? parseXMindLengthPx(rawBorderWidth, 0) : role === 'summaryTopic' ? 1.5 : 0
  const rawBorderPattern = pickNonInherited(sources, 'border-line-pattern')
  const borderStyle: StandardVisual['borderStyle'] =
    borderWidth <= 0 || rawBorderPattern === 'none'
      ? 'none'
      : rawBorderPattern?.includes('dash')
        ? 'dash'
        : rawBorderPattern?.includes('dot')
          ? 'dot'
          : 'solid'
  const rawBorderColor = pickNonInherited(sources, 'border-line-color')

  const rawFont = pickNonInherited(sources, 'fo:font-family')
  const fontSize = parseXMindLengthPx(pickNonInherited(sources, 'fo:font-size'), box.font)
  const rawWeight = pickNonInherited(sources, 'fo:font-weight')
  const fontWeight: StandardVisual['fontWeight'] =
    rawWeight === 'bold' ? 700 : rawWeight === 'normal' ? 400 : rawWeight === '500' ? 500 : rawWeight === '600' ? 600 : role === 'centralTopic' ? 600 : role === 'mainTopic' ? 500 : 400
  const rawAlign = pickNonInherited(sources, 'fo:text-align')
  const textAlign = rawAlign === 'left' || rawAlign === 'right' || rawAlign === 'center' ? rawAlign : role === 'centralTopic' ? 'center' : 'left'
  const rawDecoration = pickNonInherited(sources, 'fo:text-decoration') ?? ''

  // 父节点主导的出线样式：连线画在「父角色」的 line-* 上（central=curve，main/sub=roundedElbow）。
  // bight（官方 snowbrush 主题在用）是贴着节点起收的弧线，我们用 curve 表达
  const outLineClass = ((): StandardVisual['outLineClass'] => {
    const raw = pickNonInherited([inline, levelProps, roleProps], 'line-class')
    const tail = raw?.split('.').pop()
    if (tail === 'curve' || tail === 'bight') return 'curve'
    if (tail === 'roundedElbow') return 'roundedElbow'
    if (tail === 'elbow') return 'elbow'
    if (tail === 'straight') return 'straight'
    return null
  })()
  const outLineWidth = parseXMindLengthPx(pickNonInherited([inline, levelProps, roleProps], 'line-width'), level === 0 ? 3 : 2)
  const rawLineColor = pickNonInherited([inline, levelProps, roleProps], 'line-color')
  const outLineColor = rawLineColor ?? null

  return {
    role,
    shape,
    fill,
    textColor,
    borderStyle,
    borderWidth,
    borderColor: borderStyle === 'none' ? null : rawBorderColor ?? null,
    branchBase,
    fontSize,
    fontWeight,
    fontFamily: rawFont ? `${rawFont.replace(/^['"]|['"]$/g, '')}, ${FALLBACK_FONT_STACK}` : null,
    textAlign,
    italic: pickNonInherited(sources, 'fo:font-style') === 'italic',
    underline: /(^|\s)underline(\s|$)/.test(rawDecoration),
    lineThrough: rawDecoration.includes('line-through'),
    outLineClass,
    outLineWidth,
    outLineColor,
    padX: box.padX * fontSize,
    padY: box.padY * fontSize,
    radius: box.radius,
    darkCanvas: dark,
  }
}

export interface StandardDecorStyle {
  color: string
  width: number
  dash: boolean
  fill: string | null
}

/** 外框 / 概要括号的装饰样式（真实文件：外框 2 dash、概要 2pt 实线） */
export function resolveStandardDecoration(spec: StandardThemeSpec, kind: 'boundary' | 'summary'): StandardDecorStyle {
  const props = spec.roles[kind]
  const color = (props && pickNonInherited([props], 'line-color')) || spec.ink
  const width = parseXMindLengthPx(props?.['line-width'], 2)
  const pattern = props?.['line-pattern']
  return {
    color,
    width,
    dash: pattern === 'dash',
    fill: props && HEX.test(props['svg:fill'] ?? '') ? props['svg:fill']! : null,
  }
}

/** 官方 arrowShape 类别 → 我们能画的箭头形；画不出的归到最接近的一档 */
export type StandardArrowClass = 'none' | 'triangle' | 'openArrow' | 'diamond' | 'dot' | 'stealth'

/** 官方 arrow-class → 箭头形（缺省 / inherited → fallback） */
export function mapArrowClass(raw: string | undefined, fallback: StandardArrowClass = 'triangle'): StandardArrowClass {
  if (!raw || raw === 'inherited') return fallback
  const tail = raw.split('.').pop() ?? ''
  if (tail === 'none') return 'none'
  if (tail === 'triangle') return 'triangle'
  if (tail.includes('open')) return 'openArrow'
  if (tail.includes('diamond')) return 'diamond'
  if (tail.includes('dot') || tail.includes('circle')) return 'dot'
  if (tail.includes('stealth')) return 'stealth'
  return 'triangle'
}

export interface StandardRelStyle {
  color: string
  width: number
  dash: boolean
  beginArrow: StandardArrowClass
  endArrow: StandardArrowClass
  /** 标签字号（世界像素） */
  fontSize: number
}

/**
 * 联系线样式：theme.relationship 角色 ← 该联系线自己的样式（styleId 引用的条目 + 内联 style.properties）。
 * 真实文件：2px 虚线 #000229、起点无箭头、终点三角。
 */
export function resolveStandardRelationship(sheet: XMindSheet, spec: StandardThemeSpec, rel?: XMindRelationship): StandardRelStyle {
  const own = rel ? (resolveStyleProperties(sheet, (rel as { style?: unknown }).style, (rel as { styleId?: unknown }).styleId) ?? undefined) : undefined
  const role = spec.roles.relationship
  const sources = [own, role]
  const color = pickNonInherited(sources, 'line-color') ?? spec.ink
  const width = parseXMindLengthPx(pickNonInherited(sources, 'line-width'), 2)
  const pattern = pickNonInherited(sources, 'line-pattern')
  return {
    color,
    width,
    dash: pattern === 'dash',
    beginArrow: mapArrowClass(pickNonInherited(sources, 'arrow-begin-class'), 'none'),
    endArrow: mapArrowClass(pickNonInherited(sources, 'arrow-end-class'), 'triangle'),
    fontSize: parseXMindLengthPx(pickNonInherited(sources, 'fo:font-size'), 13),
  }
}

/** 官方 controlPoints：两个键 '0' / '1'，各是相对**各自端点中心**的偏移 */
export function relationshipControlOffsets(rel: XMindRelationship): { cp1?: { dx: number; dy: number }; cp2?: { dx: number; dy: number } } {
  const cp = rel.controlPoints
  const out: { cp1?: { dx: number; dy: number }; cp2?: { dx: number; dy: number } } = {}
  const a = cp?.['0']
  const b = cp?.['1']
  if (a && Number.isFinite(a.x) && Number.isFinite(a.y)) out.cp1 = { dx: a.x, dy: a.y }
  if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) out.cp2 = { dx: b.x, dy: b.y }
  return out
}

export interface RootBranchLayout {
  /** org.xmind.ui.map.clockwise：右半区自上而下、左半区自下而上 */
  clockwise: boolean
  /** unbalanced 的 right-number 扩展（正数 = 右侧分支数；负数/缺省 = 自动对半） */
  rightCount: number | null
}

/** 结构与 extensions 里的 right-number（官方 SDK dumper 样例即此格式） */
export function parseRootBranchLayout(sheet: XMindSheet): RootBranchLayout {
  const structureClass = sheet.rootTopic.structureClass ?? ''
  let rightCount: number | null = null
  for (const ext of sheet.rootTopic.extensions ?? []) {
    if (ext.provider !== 'org.xmind.ui.map.unbalanced') continue
    const raw = (ext.content as { 'right-number'?: unknown } | undefined)?.['right-number']
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN
    if (Number.isFinite(n) && n > 0) rightCount = Math.floor(n)
  }
  return { clockwise: structureClass.includes('map.clockwise'), rightCount }
}

// ---- 落盘方向：chaMind 主题 → 标准 theme 块（根因 8 / G11） ------------------------------------------------
// chaMind 自己的外观存在 chamindConfig / chamindStyle 里，正版 XMind 不认。1205/5.md 起主题级样式已经投影成
// styles[] + styleId；这里补表级：把一张表实际生效的外观（填充 / 文字色 / 字号 / 形状 / 连线）写进 `sheet.theme`
// 的角色属性——正版打开时至少配色、字号、线型是一致的。只写能表达的键，角色原有的未知属性与 id 原样保留。

export interface ThemeProjectionRole {
  fill?: string
  textColor?: string
  fontSize?: number
  fontWeight?: number
  fontFamily?: string
  textAlign?: string
  shape?: string
  borderStyle?: string
  borderWidth?: number
  /** 边框色；'inherited' = 正版按分支色取 */
  borderColor?: string
  /** 分支线的线型 / 线宽，设在该分支的起点（父）角色上 */
  lineClass?: string
  lineWidth?: number
}

export interface ThemeProjectionSpec {
  canvasBg?: string
  /** 一级分支色板（空 = 不写） */
  multiLineColors?: string[]
  lineTapered?: boolean
  roles?: Partial<Record<'centralTopic' | 'mainTopic' | 'subTopic' | 'floatingTopic' | 'summaryTopic', ThemeProjectionRole>>
}

const PROJECTION_SHAPE: Record<string, string> = {
  roundedRect: 'org.xmind.topicShape.roundedRect',
  rect: 'org.xmind.topicShape.rect',
  ellipse: 'org.xmind.topicShape.ellipse',
  underline: 'org.xmind.topicShape.underline',
  diamond: 'org.xmind.topicShape.diamond',
  parallelogram: 'org.xmind.topicShape.parallelogram',
}
const PROJECTION_LINE: Record<string, string> = {
  curve: 'org.xmind.branchConnection.curve',
  elbow: 'org.xmind.branchConnection.elbow',
  roundedElbow: 'org.xmind.branchConnection.roundedElbow',
  straight: 'org.xmind.branchConnection.straight',
}
const PROJECTION_BORDER: Record<string, string> = { solid: 'solid', dashed: 'dash', dotted: 'dot' }

const pt = (n: number): string => `${Math.round(n * 100) / 100}pt`

/** 确定性 24 位十六进制 id（与正版 style id 同形；同一张表反复保存字节稳定） */
function stableHexId(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9747b28c
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i)
    h2 ^= text.charCodeAt(i)
    h1 = Math.imul(h1, 16777619) >>> 0
    h2 = Math.imul(h2, 16777619) >>> 0
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + (h1 ^ h2).toString(16).padStart(8, '0')).slice(0, 24)
}

const isHexColor = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)

/**
 * 把一张表的外观规格写进 `sheet.theme`（纯函数，返回新表，不改入参）。
 * 角色条目原样保留 id / type / 未涉及的属性；缺的角色按确定性 id 新建。spec 里没给的键一律不动。
 */
export function projectStandardTheme(sheet: XMindSheet, spec: ThemeProjectionSpec): XMindSheet {
  const out = structuredClone(sheet)
  const theme = (out.theme ?? {}) as Record<string, unknown>
  const roleEntry = (role: string): Record<string, unknown> => {
    const cur = theme[role]
    // 已有的条目原样用（正版写出的角色只有 id + properties，不替它补 type）；缺的按确定性 id 新建
    if (cur && typeof cur === 'object') return cur as Record<string, unknown>
    const entry: Record<string, unknown> = { id: stableHexId(`chamind:theme:${sheet.id}:${role}`), type: role === 'map' ? 'map' : 'topic' }
    theme[role] = entry
    return entry
  }
  const setProps = (entry: Record<string, unknown>, patch: Record<string, unknown>): void => {
    entry.properties = { ...((entry.properties as Record<string, unknown> | undefined) ?? {}), ...patch }
  }

  for (const [role, r] of Object.entries(spec.roles ?? {}) as Array<[string, ThemeProjectionRole | undefined]>) {
    if (!r) continue
    const patch: Record<string, unknown> = {}
    if (r.fill !== undefined) {
      patch['svg:fill'] = r.fill === 'transparent' || r.fill === 'none' ? 'none' : r.fill
      patch['fill-pattern'] = r.fill === 'transparent' || r.fill === 'none' ? 'none' : 'solid'
    }
    if (r.textColor !== undefined) patch['fo:color'] = r.textColor
    if (r.fontSize !== undefined) patch['fo:font-size'] = pt(r.fontSize)
    if (r.fontWeight !== undefined) patch['fo:font-weight'] = r.fontWeight >= 700 ? 'bold' : r.fontWeight <= 400 ? 'normal' : String(r.fontWeight)
    if (r.fontFamily !== undefined) patch['fo:font-family'] = r.fontFamily
    if (r.textAlign !== undefined) patch['fo:text-align'] = r.textAlign
    if (r.shape !== undefined && PROJECTION_SHAPE[r.shape]) patch['shape-class'] = PROJECTION_SHAPE[r.shape]
    if (r.borderColor !== undefined) patch['border-line-color'] = r.borderColor
    if (r.borderStyle === 'none') {
      patch['border-line-width'] = '0'
    } else if (r.borderStyle !== undefined) {
      patch['border-line-width'] = pt(r.borderWidth ?? 1)
      patch['border-line-pattern'] = PROJECTION_BORDER[r.borderStyle] ?? 'solid'
    }
    if (r.lineClass !== undefined && PROJECTION_LINE[r.lineClass]) patch['line-class'] = PROJECTION_LINE[r.lineClass]
    if (r.lineWidth !== undefined) patch['line-width'] = pt(r.lineWidth)
    setProps(roleEntry(role), patch)
  }

  const mapPatch: Record<string, unknown> = {}
  if (isHexColor(spec.canvasBg)) mapPatch['svg:fill'] = spec.canvasBg.toUpperCase()
  // color-list（六槽基底色，槽 0 是对比墨色）各槽语义没有一手依据——只写彩虹色板，color-list 不碰
  if (spec.multiLineColors && spec.multiLineColors.length > 0) {
    mapPatch['multi-line-colors'] = spec.multiLineColors.map((c) => c.toUpperCase()).join(' ')
  }
  if (spec.lineTapered !== undefined) mapPatch['line-tapered'] = spec.lineTapered ? 'tapered' : 'none'
  if (Object.keys(mapPatch).length > 0) setProps(roleEntry('map'), mapPatch)
  out.theme = theme
  return out
}
