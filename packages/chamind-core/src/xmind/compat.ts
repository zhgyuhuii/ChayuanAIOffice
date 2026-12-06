// src/xmind/compat.ts
// 落盘前的「标准样式投影」：把编辑器自己的主题样式同步成正版 XMind 认得的样式结构。
//
// 背景（1205/5.md #14）：chaMind 的主题样式存在主题对象的非标准键 `chamindStyle` 里，保存时原样写出。
// 正版 XMind 不认识这个键——在 chaMind 里调好的填充色 / 字号 / 形状，用正版打开全部回到默认外观。
//
// 正版（Zen / 2020+，content.json）的样式结构是表级 `styles: [{ id, type, properties }]` 数组，
// 主题上用 `styleId` 引用；表级 `theme` 各档内联 `properties` + `styleId`。键名与取值格式见官方 SDK
// （xmindltd/xmind-sdk-js：src/common/model.ts 的 Style 模型、src/common/themes/*.json 的真实主题）。
//
// 本模块是纯函数、不改动入参：
// - 只动输出副本里的 `styles` / 主题 `styleId` / `markers[].markerId`，其余字段一字不碰；
// - 样式条目 id 由属性内容散列得出——同一份文档反复保存，输出字节稳定；
// - 上一轮自己生成的条目每轮先回收再重算（登记在 chamindConfig.compatStyles），不会越存越多；
// - 某主题的样式被重置后，它的 `styleId` 还原成生成之前的值（原本没有就删键）。

import type { XMindSheet, XMindTopic } from '../types'

export interface CompatStyleEntry {
  id: string
  type: string
  properties: Record<string, unknown>
}

/** 编辑器主题样式的结构子集（渲染层的 ChamindTopicStyle 直接可赋值）；值不在表里的字段不映射 */
export interface EditorTopicStyle {
  shape?: string
  fill?: string
  borderColor?: string
  borderStyle?: string
  borderWidth?: number
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  italic?: boolean
  underlineText?: boolean
  strikethrough?: boolean
  textAlign?: string
  textColor?: string
  branchLineStyle?: string
  branchColor?: string
  branchWidth?: number
}

/**
 * 形状类名。roundedRect / underline 在官方 SDK 主题文件里直接出现；rect / ellipse 是 XMind 自 8 起的
 * 公开形状 id（未在本轮用正版验证）。其余形状（胶囊 / 云朵 / 盾形 / 六边形…）正版没有对应物，不写。
 */
const SHAPE_CLASS: Record<string, string> = {
  roundedRect: 'org.xmind.topicShape.roundedRect',
  rect: 'org.xmind.topicShape.rect',
  ellipse: 'org.xmind.topicShape.ellipse',
  underline: 'org.xmind.topicShape.underline',
}

/** 分支连线类名。roundedElbow 在官方 SDK 主题文件里直接出现；curve / elbow / straight 为 XMind 公开连线 id */
const LINE_CLASS: Record<string, string> = {
  curve: 'org.xmind.branchConnection.curve',
  elbow: 'org.xmind.branchConnection.elbow',
  roundedElbow: 'org.xmind.branchConnection.roundedElbow',
  straight: 'org.xmind.branchConnection.straight',
}

/** 线型：solid / dot 在官方 SDK 主题文件里直接出现；dash 为 XMind 公开线型 */
const LINE_PATTERN: Record<string, string> = {
  dashed: 'dash',
  dotted: 'dot',
}

/** 官方主题里的字号 / 线宽都写成「数字 + pt」；0 宽写成 "0" */
const pt = (n: number): string => `${Math.round(n * 100) / 100}pt`

/** CSS 通用字体族与 Blink 的系统占位：不是真实字体名，正版用不上 */
const GENERIC_FAMILY = /^(system-ui|ui-sans-serif|ui-serif|ui-monospace|ui-rounded|sans-serif|serif|monospace|cursive|fantasy|inherit|initial|unset|blinkmacsystemfont)$/i

/**
 * 字体族：编辑器里是 CSS 字体栈（`-apple-system, BlinkMacSystemFont, "PingFang SC", …`），
 * 正版只要一个字体名。取栈里第一个具体字体（跳过 `-apple-system` 这类系统占位与通用族），去掉引号。
 */
function firstConcreteFamily(stack: string): string | undefined {
  for (const raw of stack.split(',')) {
    const name = raw.trim().replace(/^["']|["']$/g, '')
    if (name && !name.startsWith('-') && !GENERIC_FAMILY.test(name)) return name
  }
  return undefined
}

/**
 * 把一个主题的编辑器样式翻成标准样式属性。
 *
 * `base` 是这个主题原本带着的标准属性（它引用的样式条目 / 内联样式），编辑器显式设置的字段盖在上面；
 * 返回 null 表示该主题没有需要在正版里可见的覆盖，不生成样式条目。
 *
 * 没有映射的编辑器字段（固定列宽、自动编号、演说跳过…）在正版里的存法没有可靠依据，宁可不写。
 */
export function compatStyleProperties(style: EditorTopicStyle, base: Record<string, unknown> = {}): Record<string, unknown> | null {
  const p: Record<string, unknown> = { ...base }
  let touched = false
  const set = (key: string, value: unknown): void => {
    p[key] = value
    touched = true
  }

  if (style.fill !== undefined) set('svg:fill', style.fill === 'transparent' || style.fill === 'none' ? 'none' : style.fill)
  if (style.shape !== undefined) {
    if (style.shape === 'none') {
      // 「无框」：不填色 + 不描边，形状类名保持原样
      set('svg:fill', 'none')
      set('border-line-width', '0')
    } else {
      const cls = SHAPE_CLASS[style.shape]
      if (cls) set('shape-class', cls)
    }
  }
  if (style.textColor !== undefined) set('fo:color', style.textColor)
  if (style.fontSize !== undefined) set('fo:font-size', pt(style.fontSize))
  // 官方主题里字重写成 "bold" / "normal"，也直接写数字（"500" / "600"）
  if (style.fontWeight !== undefined) set('fo:font-weight', style.fontWeight >= 700 ? 'bold' : style.fontWeight <= 400 ? 'normal' : String(style.fontWeight))
  if (style.italic !== undefined) set('fo:font-style', style.italic ? 'italic' : 'normal')
  if (style.fontFamily !== undefined) {
    const family = firstConcreteFamily(style.fontFamily)
    if (family) set('fo:font-family', family)
  }
  if (style.underlineText !== undefined || style.strikethrough !== undefined) {
    // 官方写法是空格分隔的记号列表（形如 " line-through"）；原样式带着装饰而编辑器两个都没开时显式清掉
    const tokens: string[] = []
    if (style.underlineText) tokens.push('underline')
    if (style.strikethrough) tokens.push('line-through')
    if (tokens.length > 0) set('fo:text-decoration', ` ${tokens.join(' ')}`)
    else if ('fo:text-decoration' in p) set('fo:text-decoration', 'none')
  }
  if (style.textAlign !== undefined) set('fo:text-align', style.textAlign)

  if (style.borderColor !== undefined) set('border-line-color', style.borderColor)
  if (style.borderStyle === 'none') {
    set('border-line-width', '0')
    delete p['border-line-pattern']
  } else {
    if (style.borderWidth !== undefined) set('border-line-width', pt(style.borderWidth))
    if (style.borderStyle !== undefined) {
      const pattern = LINE_PATTERN[style.borderStyle]
      if (pattern) set('border-line-pattern', pattern)
      else set('border-line-pattern', 'solid')
    }
  }

  // 分支线的颜色 / 线宽 / 线型设在分支起点（父主题）上——与编辑器 resolveBranchLineStyle 的语义一致
  if (style.branchColor !== undefined) set('line-color', style.branchColor)
  if (style.branchWidth !== undefined) set('line-width', pt(style.branchWidth))
  if (style.branchLineStyle !== undefined) {
    const cls = LINE_CLASS[style.branchLineStyle]
    if (cls) set('line-class', cls)
  }

  return touched ? p : null
}

// ---- 结构投影 ---------------------------------------------------------------------------------------------

/** 登记信息挂在这里：生成过哪些条目、哪些主题的 styleId 被改写过（以及原值） */
const BOOKKEEPING_KEY = 'compatStyles'

interface Bookkeeping {
  ids: string[]
  /** topicId → 生成前的 styleId；null = 原本没有这个键 */
  origin: Record<string, string | null>
}

interface SheetWithCompat extends XMindSheet {
  styles?: CompatStyleEntry[]
  chamindConfig?: Record<string, unknown>
}

interface TopicWithCompat extends XMindTopic {
  styleId?: unknown
  chamindStyle?: unknown
  markers?: Array<{ markerId: string; [k: string]: unknown }>
}

const isProps = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readBookkeeping(sheet: SheetWithCompat): Bookkeeping {
  const raw = sheet.chamindConfig?.[BOOKKEEPING_KEY]
  if (!isProps(raw)) return { ids: [], origin: {} }
  const ids = Array.isArray(raw.ids) ? raw.ids.filter((x): x is string => typeof x === 'string') : []
  const origin: Record<string, string | null> = {}
  if (isProps(raw.origin)) {
    for (const [k, v] of Object.entries(raw.origin)) {
      if (v === null || typeof v === 'string') origin[k] = v
    }
  }
  return { ids, origin }
}

function writeBookkeeping(sheet: SheetWithCompat, bk: Bookkeeping): void {
  const hasIds = bk.ids.length > 0
  const hasOrigin = Object.keys(bk.origin).length > 0
  if (!hasIds && !hasOrigin) {
    if (sheet.chamindConfig && BOOKKEEPING_KEY in sheet.chamindConfig) {
      delete sheet.chamindConfig[BOOKKEEPING_KEY]
      if (Object.keys(sheet.chamindConfig).length === 0) delete sheet.chamindConfig
    }
    return
  }
  sheet.chamindConfig = { ...(sheet.chamindConfig ?? {}), [BOOKKEEPING_KEY]: { ids: bk.ids, origin: bk.origin } }
}

/** FNV-1a：两个不同初值各跑一遍，拼成 16 位十六进制——不引依赖，浏览器与 Node 结果一致 */
function hashHex(text: string): string {
  const fnv = (seed: number): string => {
    let h = seed >>> 0
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      // 32 位 FNV 素数的模 2^32 实现：h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)
      h = Math.imul(h, 16777619) >>> 0
    }
    return h.toString(16).padStart(8, '0')
  }
  return fnv(0x811c9dc5) + fnv(0x9747b28c)
}

/** 属性表的规范串：键排序后的 JSON，用来判断两条样式是不是同一组属性 */
function canonicalKey(type: string, properties: Record<string, unknown>): string {
  const keys = Object.keys(properties).sort()
  return `${type}\n${keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(properties[k])}`).join('\n')}`
}

const stableClone = (properties: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const k of Object.keys(properties).sort()) out[k] = structuredClone(properties[k])
  return out
}

const CHILD_LISTS = ['attached', 'detached', 'summary'] as const

/**
 * 落盘前的兼容投影（纯函数，返回新表，不改入参）：
 * 1. 每个带 `chamindStyle` 的主题 → 一条 `type: "topic"` 的标准样式条目 + `styleId` 引用；
 *    属性相同的主题共用一条（不重复占条目）。
 * 2. `opts.markerId` 给了的话，把 `markers[].markerId` 换成它返回的编号（旧文档里的自造标记编号 → 官方编号）。
 *
 * `styles` 里不是自己生成的条目（正版写出的）原样保留；`theme` / `style` 不碰。
 */
export function projectCompatSheet(sheet: XMindSheet, opts: { markerId?: (markerId: string) => string } = {}): XMindSheet {
  const out = structuredClone(sheet) as SheetWithCompat
  const bk = readBookkeeping(out)
  const generated = new Set(bk.ids)

  // 回收上一轮生成的条目；其余（正版写出的）原样保留
  const source = Array.isArray(out.styles) ? out.styles : []
  const kept: CompatStyleEntry[] = []
  for (const entry of source) {
    if (!isProps(entry) || typeof entry.id !== 'string') continue
    if (generated.has(entry.id)) continue
    kept.push(entry as CompatStyleEntry)
  }
  const byId = new Map(kept.map((e) => [e.id, e] as const))
  const usedIds = new Set(kept.map((e) => e.id))
  const byKey = new Map<string, CompatStyleEntry>()
  for (const entry of kept) {
    const key = canonicalKey(entry.type ?? 'topic', isProps(entry.properties) ? entry.properties : {})
    if (!byKey.has(key)) byKey.set(key, entry)
  }

  const origin: Record<string, string | null> = { ...bk.origin }
  const visited = new Set<string>()
  const appended: CompatStyleEntry[] = []
  const newIds = new Set<string>()
  const normalizeMarker = opts.markerId

  const propsOf = (topic: TopicWithCompat, styleId: unknown): Record<string, unknown> => {
    const base: Record<string, unknown> = {}
    const referenced = typeof styleId === 'string' ? byId.get(styleId) : undefined
    if (referenced && isProps(referenced.properties)) Object.assign(base, referenced.properties)
    // 主题内联样式（官方 SDK 的 Topic 模型带 `style?: Style`）：盖在引用的条目之上
    const inline = (topic.style as { properties?: unknown } | undefined)?.properties
    if (isProps(inline)) Object.assign(base, inline)
    return base
  }

  const visit = (topic: TopicWithCompat): void => {
    const tid = topic.id
    visited.add(tid)
    // 上一轮投影过的主题：它现在的 styleId 是自己生成的条目，真正的原值记在登记信息里
    const wasProjected = Object.prototype.hasOwnProperty.call(origin, tid)
    const originalStyleId = wasProjected ? (origin[tid] ?? undefined) : topic.styleId

    if (normalizeMarker && Array.isArray(topic.markers)) {
      topic.markers = topic.markers.map((m) => {
        const next = normalizeMarker(m.markerId)
        return next === m.markerId ? m : { ...m, markerId: next }
      })
    }

    const mapped = isProps(topic.chamindStyle) ? compatStyleProperties(topic.chamindStyle as EditorTopicStyle, propsOf(topic, originalStyleId)) : null
    if (mapped) {
      const key = canonicalKey('topic', mapped)
      let entry = byKey.get(key)
      if (!entry) {
        const seed = `topic\n${key}`
        let id = hashHex(seed)
        for (let n = 2; usedIds.has(id); n++) id = hashHex(`${seed}\n#${n}`)
        usedIds.add(id)
        entry = { id, type: 'topic', properties: stableClone(mapped) }
        byKey.set(key, entry)
        appended.push(entry)
      }
      topic.styleId = entry.id
      newIds.add(entry.id)
      origin[tid] = typeof originalStyleId === 'string' ? originalStyleId : null
    } else if (wasProjected) {
      // 上一轮生成过、这一轮不再需要（样式被重置）：还原成生成之前的引用
      if (typeof originalStyleId === 'string') topic.styleId = originalStyleId
      else delete topic.styleId
      delete origin[tid]
    }

    for (const list of CHILD_LISTS) {
      for (const child of topic.children?.[list] ?? []) visit(child as TopicWithCompat)
    }
  }
  visit(out.rootTopic as TopicWithCompat)
  // 登记只保留还在表里的主题：重新打开后删掉的主题不再占位（否则 origin 只增不减，
  // 甚至在没有生成任何条目时还拖着一份登记信息）
  for (const tid of Object.keys(origin)) if (!visited.has(tid)) delete origin[tid]

  if (appended.length > 0) out.styles = [...kept, ...appended]
  else if (generated.size > 0) {
    // 回收之后没有需要写的：恢复成「没有 styles 键」的原貌
    if (kept.length > 0) out.styles = kept
    else delete out.styles
  }
  writeBookkeeping(out, { ids: [...newIds], origin })
  return out
}
