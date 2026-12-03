// src/renderer/chamind/theme.ts
// XMind dual-axis Skeleton × Smart Color Theme engine + visual resolver + templates
import type { Measure, XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
export type TopicShape =
| 'roundedRect'
| 'capsule'
| 'rect'
| 'underline'
| 'diamond'
| 'parallelogram'
| 'ellipse'
export type BranchLineStyle = 'curve' | 'roundedElbow' | 'elbow' | 'straight'
export type BorderLineStyle = 'solid' | 'dashed' | 'none'
export type NumberingMode = 'none' | 'numeric' | 'decimal' | 'alpha'
export interface ChamindTopicStyle {
shape?: TopicShape
fill?: string
borderColor?: string
borderStyle?: BorderLineStyle
borderWidth?: number
fontFamily?: string
fontSize?: number
fontWeight?: 400 | 500 | 600 | 700
italic?: boolean
underlineText?: boolean
strikethrough?: boolean
textAlign?: 'left' | 'center' | 'right'
textColor?: string
branchLineStyle?: BranchLineStyle
branchColor?: string
branchWidth?: number
numbering?: NumberingMode
fixedWidth?: number
}
export interface TopicExtras {
chamindStyle?: ChamindTopicStyle
markers?: Array<{ markerId: string }>
todo?: { enabled: boolean; checked: boolean }
style?: { properties?: Record<string, string>; [k: string]: unknown }
}
export interface ChamindSheetConfig {
themeId: string
coloredBranch: boolean
canvasBg: string
branchLineStyle: BranchLineStyle
lineTapering: boolean
showGrid: boolean
handDrawn: boolean
autoBalance: boolean
tabColor?: string
}
export interface SheetWithExtras extends XMindSheet {
chamindConfig?: ChamindSheetConfig
theme?: Record<string, unknown>
style?: { properties?: Record<string, string>; [k: string]: unknown }
}
export interface StructureCatalogItem {
id: string
label: string
labelEn: string
kind: 'mindmap' | 'logic' | 'brace' | 'orgchart' | 'tree' | 'fishbone' | 'timeline' | 'treetable' | 'spreadsheet'
direction: 'both' | 'right' | 'left' | 'down' | 'up'
}
export const ALL_STRUCTURES: StructureCatalogItem[] = [
{ id: 'org.xmind.ui.map.unbalanced', label: '思维导图', labelEn: 'Mind Map', kind: 'mindmap', direction: 'both' },
{ id: 'org.xmind.ui.map.clockwise', label: '顺时针导图', labelEn: 'Clockwise Map', kind: 'mindmap', direction: 'both' },
{ id: 'org.xmind.ui.logic.right', label: '向右逻辑图', labelEn: 'Logic (Right)', kind: 'logic', direction: 'right' },
{ id: 'org.xmind.ui.logic.left', label: '向左逻辑图', labelEn: 'Logic (Left)', kind: 'logic', direction: 'left' },
{ id: 'org.xmind.ui.brace.right', label: '向右括号图', labelEn: 'Brace (Right)', kind: 'brace', direction: 'right' },
{ id: 'org.xmind.ui.brace.left', label: '向左括号图', labelEn: 'Brace (Left)', kind: 'brace', direction: 'left' },
{ id: 'org.xmind.ui.org-chart.down', label: '向下组织图', labelEn: 'Org Chart (Down)', kind: 'orgchart', direction: 'down' },
{ id: 'org.xmind.ui.org-chart.up', label: '向上组织图', labelEn: 'Org Chart (Up)', kind: 'orgchart', direction: 'up' },
{ id: 'org.xmind.ui.tree.right', label: '右缩进树形图', labelEn: 'Tree (Right)', kind: 'tree', direction: 'right' },
{ id: 'org.xmind.ui.tree.left', label: '左缩进树形图', labelEn: 'Tree (Left)', kind: 'tree', direction: 'left' },
{ id: 'org.xmind.ui.fishbone.leftHeaded', label: '左头鱼骨图', labelEn: 'Fishbone (Left)', kind: 'fishbone', direction: 'right' },
{ id: 'org.xmind.ui.fishbone.rightHeaded', label: '右头鱼骨图', labelEn: 'Fishbone (Right)', kind: 'fishbone', direction: 'left' },
{ id: 'org.xmind.ui.timeline.horizontal', label: '水平时间轴', labelEn: 'Timeline (Horiz)', kind: 'timeline', direction: 'right' },
{ id: 'org.xmind.ui.timeline.vertical', label: '垂直时间轴', labelEn: 'Timeline (Vert)', kind: 'timeline', direction: 'down' },
{ id: 'org.xmind.ui.treetable', label: '树型表格', labelEn: 'Tree Table', kind: 'treetable', direction: 'right' },
{ id: 'org.xmind.ui.spreadsheet', label: '二维矩阵图', labelEn: 'Matrix', kind: 'spreadsheet', direction: 'down' },
]
export interface SmartColorTheme {
id: string
name: string
nameEn: string
tone: 'light' | 'dark'
canvasBg: string
rootFill: string
rootText: string
mainFillMode: 'solid' | 'tinted' | 'whiteBorder'
mainText: string
subText: string
branches: [string, string, string, string, string, string]
}
export const SMART_COLOR_THEMES: SmartColorTheme[] = [
{
id: 'xmind-classic',
name: '经典炫彩',
nameEn: 'XMind Classic',
tone: 'light',
canvasBg: '#FFFFFF',
rootFill: '#060B26',
rootText: '#FFFFFF',
mainFillMode: 'solid',
mainText: '#FFFFFF',
subText: '#1D2129',
branches: ['#FA4B42', '#FF9429', '#F5B800', '#18B663', '#2589FF', '#8B5CF6'],
},
{
id: 'coral-studio',
name: '珊瑚绯红',
nameEn: 'Coral Studio',
tone: 'light',
canvasBg: '#FFFFFF',
rootFill: '#1E2433',
rootText: '#FFFFFF',
mainFillMode: 'solid',
mainText: '#FFFFFF',
subText: '#272E3B',
branches: ['#F25F5C', '#F49D37', '#3B8EA5', '#2D936C', '#5C6BC0', '#AB47BC'],
},
{
id: 'business-cobalt',
name: '商务靛蓝',
nameEn: 'Business Cobalt',
tone: 'light',
canvasBg: '#F7F9FC',
rootFill: '#1A6AFF',
rootText: '#FFFFFF',
mainFillMode: 'tinted',
mainText: '#1D2129',
subText: '#334155',
branches: ['#1A6AFF', '#0EA5E9', '#0D9488', '#4F46E5', '#2563EB', '#0284C7'],
},
{
id: 'sage-forest',
name: '森系青岚',
nameEn: 'Sage Forest',
tone: 'light',
canvasBg: '#F8FAF8',
rootFill: '#1B4332',
rootText: '#FFFFFF',
mainFillMode: 'tinted',
mainText: '#1B4332',
subText: '#2D3A34',
branches: ['#2D6A4F', '#40916C', '#52B788', '#D97706', '#0F766E', '#65A30D'],
},
{
id: 'nordic-ink',
name: '极简石墨',
nameEn: 'Nordic Ink',
tone: 'light',
canvasBg: '#F5F6F8',
rootFill: '#111827',
rootText: '#FFFFFF',
mainFillMode: 'whiteBorder',
mainText: '#111827',
subText: '#374151',
branches: ['#111827', '#374151', '#4B5563', '#1F2937', '#334155', '#475569'],
},
{
id: 'midnight-neon',
name: '暗夜霓虹',
nameEn: 'Midnight Neon',
tone: 'dark',
canvasBg: '#111318',
rootFill: '#2563EB',
rootText: '#FFFFFF',
mainFillMode: 'solid',
mainText: '#FFFFFF',
subText: '#E5E7EB',
branches: ['#FB7185', '#FB923C', '#FACC15', '#34D399', '#38BDF8', '#A78BFA'],
},
{
id: 'obsidian-gold',
name: '黑金曜石',
nameEn: 'Obsidian Gold',
tone: 'dark',
canvasBg: '#17171C',
rootFill: '#D97706',
rootText: '#FFFFFF',
mainFillMode: 'tinted',
mainText: '#FDE68A',
subText: '#E4E4E7',
branches: ['#F59E0B', '#FB923C', '#EAB308', '#38BDF8', '#A3E635', '#F472B6'],
},
]
export interface MarkerDef {
id: string
group: 'priority' | 'progress' | 'flag' | 'symbol'
glyph: string
bg: string
fg: string
label: string
}
export const MARKER_GROUPS: Array<{ key: MarkerDef['group']; label: string; labelEn: string; items: MarkerDef[] }> = [
{
key: 'priority',
label: '优先级',
labelEn: 'Priority',
items: [
{ id: 'priority-1', group: 'priority', glyph: '1', bg: '#F53F3F', fg: '#FFFFFF', label: 'P1' },
{ id: 'priority-2', group: 'priority', glyph: '2', bg: '#FF7D00', fg: '#FFFFFF', label: 'P2' },
{ id: 'priority-3', group: 'priority', glyph: '3', bg: '#F7BA1E', fg: '#FFFFFF', label: 'P3' },
{ id: 'priority-4', group: 'priority', glyph: '4', bg: '#165DFF', fg: '#FFFFFF', label: 'P4' },
{ id: 'priority-5', group: 'priority', glyph: '5', bg: '#86909C', fg: '#FFFFFF', label: 'P5' },
],
},
{
key: 'progress',
label: '任务进度',
labelEn: 'Progress',
items: [
{ id: 'task-start', group: 'progress', glyph: '○', bg: '#E5E6EB', fg: '#4E5969', label: '0%' },
{ id: 'task-quarter', group: 'progress', glyph: '◔', bg: '#E8F3FF', fg: '#165DFF', label: '25%' },
{ id: 'task-half', group: 'progress', glyph: '◑', bg: '#E8F3FF', fg: '#165DFF', label: '50%' },
{ id: 'task-3quarter', group: 'progress', glyph: '◕', bg: '#E8FFEA', fg: '#00B42A', label: '75%' },
{ id: 'task-done', group: 'progress', glyph: '✓', bg: '#00B42A', fg: '#FFFFFF', label: '100%' },
],
},
{
key: 'flag',
label: '旗帜',
labelEn: 'Flags',
items: [
{ id: 'flag-red', group: 'flag', glyph: '⚑', bg: '#FFECE8', fg: '#F53F3F', label: '红旗' },
{ id: 'flag-orange', group: 'flag', glyph: '⚑', bg: '#FFF7E8', fg: '#FF7D00', label: '橙旗' },
{ id: 'flag-green', group: 'flag', glyph: '⚑', bg: '#E8FFEA', fg: '#00B42A', label: '绿旗' },
{ id: 'flag-blue', group: 'flag', glyph: '⚑', bg: '#E8F3FF', fg: '#165DFF', label: '蓝旗' },
],
},
{
key: 'symbol',
label: '星标与符号',
labelEn: 'Symbols',
items: [
{ id: 'star-gold', group: 'symbol', glyph: '★', bg: '#FFF7E8', fg: '#F7BA1E', label: '星标' },
{ id: 'heart-red', group: 'symbol', glyph: '♥', bg: '#FFECE8', fg: '#F53F3F', label: '重点' },
{ id: 'idea-bulb', group: 'symbol', glyph: '✦', bg: '#F5E8FF', fg: '#722ED1', label: '灵感' },
{ id: 'warn-bang', group: 'symbol', glyph: '!', bg: '#FFECE8', fg: '#F53F3F', label: '风险' },
{ id: 'ask-q', group: 'symbol', glyph: '?', bg: '#E8F3FF', fg: '#165DFF', label: '疑问' },
],
},
]
const MARKER_MAP = new Map<string, MarkerDef>(
MARKER_GROUPS.flatMap((g) => g.items.map((item) => [item.id, item] as const)),
)
export function findMarkerDef(markerId: string): MarkerDef | undefined {
return MARKER_MAP.get(markerId)
}
export const DEFAULT_SHEET_CONFIG: ChamindSheetConfig = {
themeId: 'xmind-classic',
coloredBranch: true,
canvasBg: '#FFFFFF',
branchLineStyle: 'curve',
lineTapering: true,
showGrid: false,
handDrawn: false,
autoBalance: true,
}
export function getSheetConfig(sheet: XMindSheet): ChamindSheetConfig {
const s = sheet as SheetWithExtras
if (s.chamindConfig) return { ...DEFAULT_SHEET_CONFIG, ...s.chamindConfig }
const nativeFill = s.style?.properties?.['svg:fill']
if (typeof nativeFill === 'string' && nativeFill.startsWith('#')) {
const dark = isHexDark(nativeFill)
return {
...DEFAULT_SHEET_CONFIG,
themeId: dark ? 'midnight-neon' : 'xmind-classic',
canvasBg: nativeFill,
}
}
return DEFAULT_SHEET_CONFIG
}
export function getSmartTheme(themeId: string): SmartColorTheme {
return SMART_COLOR_THEMES.find((t) => t.id === themeId) ?? SMART_COLOR_THEMES[0]!
}
export function getTopicExtras(topic: XMindTopic): TopicExtras {
return topic as unknown as TopicExtras
}
export function isHexDark(hex: string): boolean {
const clean = hex.replace('#', '')
if (clean.length !== 6) return false
const r = parseInt(clean.slice(0, 2), 16)
const g = parseInt(clean.slice(2, 4), 16)
const b = parseInt(clean.slice(4, 6), 16)
return (r * 299 + g * 587 + b * 114) / 1000 < 105
}
function hexWithAlpha(hex: string, alphaHex: string): string {
if (/^#[0-9a-fA-F]{6}$/.test(hex)) return `${hex}${alphaHex}`
return hex
}
/** XMind standard 4-tier typography & geometry ladder */
export function levelStyle(level: number): {
fontSize: number
fontWeight: 400 | 500 | 600 | 700
paddingX: number
paddingY: number
radius: number
defaultShape: TopicShape
} {
if (level === 0) {
return { fontSize: 22, fontWeight: 600, paddingX: 28, paddingY: 15, radius: 8, defaultShape: 'roundedRect' }
}
if (level === 1) {
return { fontSize: 16, fontWeight: 500, paddingX: 18, paddingY: 10, radius: 6, defaultShape: 'roundedRect' }
}
return { fontSize: 13, fontWeight: 400, paddingX: 10, paddingY: 6, radius: 4, defaultShape: 'underline' }
}
export interface ResolvedTopicVisual {
shape: TopicShape
fill: string
textColor: string
borderColor: string
borderStyle: BorderLineStyle
borderWidth: number
branchColor: string
fontSize: number
fontWeight: 400 | 500 | 600 | 700
fontFamily: string
italic: boolean
underlineText: boolean
strikethrough: boolean
textAlign: 'left' | 'center' | 'right'
radius: number
}
export function resolveTopicVisual(
topic: XMindTopic,
level: number,
branchIndex: number,
sheet: XMindSheet,
isDetached = false,
isSummary = false,
): ResolvedTopicVisual {
const cfg = getSheetConfig(sheet)
const theme = getSmartTheme(cfg.themeId)
const ls = levelStyle(level)
const ext = getTopicExtras(topic)
const cs = ext.chamindStyle ?? {}
const nativeProps = ext.style?.properties ?? {}
const paletteColor = cfg.coloredBranch
? theme.branches[Math.max(0, branchIndex) % theme.branches.length]!
: theme.branches[0]!
const branchColor = cs.branchColor ?? (level === 0 ? theme.rootFill : isSummary ? '#7B5BD6' : paletteColor)
const rootStruct = sheet.rootTopic.structureClass ?? 'org.xmind.ui.map.unbalanced'
let defaultShape: TopicShape = ls.defaultShape
if (level >= 2 && (rootStruct.includes('org-chart') || isSummary || isDetached)) {
defaultShape = 'roundedRect'
}
if (nativeProps['shape-class']?.includes('capsule') || nativeProps['shape-class']?.includes('ellipse')) {
defaultShape = 'capsule'
} else if (nativeProps['shape-class']?.includes('underline')) {
defaultShape = 'underline'
} else if (nativeProps['shape-class']?.includes('diamond')) {
defaultShape = 'diamond'
}
const shape = cs.shape ?? defaultShape
let defaultFill = 'transparent'
let defaultText = theme.subText
const defaultBorder = branchColor
let defaultBorderStyle: BorderLineStyle = 'none'
let defaultBorderWidth = 0
if (level === 0) {
defaultFill = theme.rootFill
defaultText = theme.rootText
} else if (isDetached) {
defaultFill = theme.tone === 'dark' ? '#272A34' : '#333A47'
defaultText = '#FFFFFF'
} else if (isSummary) {
defaultFill = '#7B5BD6'
defaultText = '#FFFFFF'
} else if (level === 1) {
if (shape === 'underline') {
defaultFill = 'transparent'
defaultText = theme.tone === 'dark' ? '#F3F4F6' : '#1D2129'
} else if (theme.mainFillMode === 'solid') {
defaultFill = branchColor
defaultText = theme.mainText
} else if (theme.mainFillMode === 'tinted') {
defaultFill = hexWithAlpha(branchColor, theme.tone === 'dark' ? '2E' : '1A')
defaultText = theme.mainText
defaultBorderStyle = 'solid'
defaultBorderWidth = 1.5
} else {
defaultFill = theme.tone === 'dark' ? '#1E2028' : '#FFFFFF'
defaultText = theme.mainText
defaultBorderStyle = 'solid'
defaultBorderWidth = 1.6
}
} else if (shape !== 'underline') {
defaultFill = theme.tone === 'dark' ? '#1E2028' : '#FFFFFF'
defaultText = theme.subText
defaultBorderStyle = 'solid'
defaultBorderWidth = 1.4
}
const nativeFill = nativeProps['svg:fill']
const nativeColor = nativeProps['fo:color']
const nativeFs = parseInt(nativeProps['fo:font-size'] ?? '', 10)
const fill = cs.fill ?? (nativeFill && nativeFill !== 'none' ? nativeFill : defaultFill)
const textColor = cs.textColor ?? nativeColor ?? defaultText
const borderStyle = cs.borderStyle ?? defaultBorderStyle
const borderWidth = borderStyle === 'none' ? 0 : (cs.borderWidth ?? Math.max(1.5, defaultBorderWidth))
const borderColor = cs.borderColor ?? defaultBorder
const fontSize = cs.fontSize ?? (!Number.isNaN(nativeFs) && nativeFs >= 9 ? nativeFs : ls.fontSize)
const fontWeight =
cs.fontWeight ?? (nativeProps['fo:font-weight'] === 'bold' ? 700 : ls.fontWeight)
return {
shape,
fill,
textColor,
borderColor,
borderStyle,
borderWidth,
branchColor,
fontSize,
fontWeight,
fontFamily: cs.fontFamily ?? FONT_FAMILY,
italic: Boolean(cs.italic),
underlineText: Boolean(cs.underlineText),
strikethrough: Boolean(cs.strikethrough) || Boolean(ext.todo?.enabled && ext.todo?.checked),
textAlign: cs.textAlign ?? 'center',
radius: shape === 'rect' ? 2 : ls.radius,
}
}
/** Compute hierarchical numbering prefix map (e.g. "1.", "1.2", "A.") */
export function computeNumberingMap(root: XMindTopic): Map<string, string> {
const map = new Map<string, string>()
const toAlpha = (n: number): string => String.fromCharCode(65 + (n % 26))
const walk = (parent: XMindTopic, parentMode: NumberingMode, prefixTrail: number[]): void => {
const mode = getTopicExtras(parent).chamindStyle?.numbering ?? parentMode
const children = parent.children?.attached ?? []
children.forEach((child, idx) => {
const nextTrail = [...prefixTrail, idx + 1]
if (mode === 'numeric') {
map.set(child.id, `${idx + 1}. `)
} else if (mode === 'decimal') {
map.set(child.id, `${nextTrail.join('.')} `)
} else if (mode === 'alpha') {
map.set(child.id, `${toAlpha(idx)}. `)
}
walk(child, mode === 'decimal' ? 'decimal' : 'none', nextTrail)
})
}
walk(root, 'none', [])
return map
}
let measureCanvasCtx: CanvasRenderingContext2D | null = null
function getMeasureCtx(): CanvasRenderingContext2D | null {
if (typeof document === 'undefined') return null
if (!measureCanvasCtx) {
measureCanvasCtx = document.createElement('canvas').getContext('2d')
}
return measureCanvasCtx
}
export const FONT_FAMILY =
'-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif'
export function textWidth(text: string, fontSize: number, fontWeight: number, fontFamily = FONT_FAMILY): number {
const c = getMeasureCtx()
if (!c) return text.length * fontSize * 0.85
c.font = `${fontWeight} ${fontSize}px ${fontFamily}`
return c.measureText(text).width
}
export function measureTopicForSheet(sheet: XMindSheet, numberingMap?: Map<string, string>): Measure {
return (topic: XMindTopic, level: number) => {
const ls = levelStyle(level)
const ext = getTopicExtras(topic)
const cs = ext.chamindStyle ?? {}
const fs = cs.fontSize ?? ls.fontSize
const fw = cs.fontWeight ?? ls.fontWeight
const ff = cs.fontFamily ?? FONT_FAMILY
const prefix = numberingMap?.get(topic.id) ?? ''
const rawTitle = `${prefix}${topic.title || ' '}`
const lines = rawTitle.split('\n')
const maxLineW = Math.max(...lines.map((line) => textWidth(line, fs, fw, ff)), 28)
const markerCount = ext.markers?.length ?? 0
const hasTodo = Boolean(ext.todo?.enabled)
const hasNotes = Boolean(topic.notes?.plain?.content)
const hasHref = Boolean(topic.href)
const labelText = (topic.labels ?? []).join(' · ')
const leftExtras = (hasTodo ? 20 : 0) + markerCount * 20
const rightExtras = (hasNotes ? 18 : 0) + (hasHref ? 18 : 0)
const shapeExtraX = cs.shape === 'diamond' ? 28 : cs.shape === 'parallelogram' ? 18 : 0
const labelW = labelText ? textWidth(labelText, 10, 500, ff) + 14 : 0
const contentW = Math.max(maxLineW + leftExtras + rightExtras, labelW)
const computedW = Math.max(
level === 0 ? 116 : 64,
Math.round(contentW + ls.paddingX * 2 + shapeExtraX),
)
const w = cs.fixedWidth && cs.fixedWidth >= 60 ? cs.fixedWidth : computedW
const textH = Math.max(1, lines.length) * Math.round(fs * 1.38)
const labelExtraH = labelText ? 18 : 0
const h = Math.round(textH + ls.paddingY * 2 + labelExtraH + (level >= 2 ? 2 : 0))
return { w, h }
}
}
export const measureTopic: Measure = (topic: XMindTopic, level: number) => {
const dummySheet = {
id: 'measure',
class: 'sheet',
title: '',
rootTopic: topic,
} as XMindSheet
return measureTopicForSheet(dummySheet)(topic, level)
}
function makeUid(prefix: string): string {
return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
/** Create genuine XMind initial sheet: 1 Central Topic + 4 Main Topics */
export function createStandardSheet(opts?: {
sheetTitle?: string
centralTitle?: string
mainPrefix?: string
structureClass?: string
themeId?: string
}): XMindSheet {
const theme = getSmartTheme(opts?.themeId ?? 'xmind-classic')
const prefix = opts?.mainPrefix ?? '分支主题'
const sheet: SheetWithExtras = {
id: makeUid('sheet'),
class: 'sheet',
title: opts?.sheetTitle ?? '画布 1',
rootTopic: {
id: makeUid('root'),
class: 'topic',
title: opts?.centralTitle ?? '中心主题',
structureClass: opts?.structureClass ?? 'org.xmind.ui.map.unbalanced',
children: {
attached: [1, 2, 3, 4].map((n) => ({
id: makeUid('main'),
class: 'topic',
title: `${prefix} ${n}`,
})),
},
},
chamindConfig: {
...DEFAULT_SHEET_CONFIG,
themeId: theme.id,
canvasBg: theme.canvasBg,
},
}
return sheet
}
export interface TemplatePreset {
id: string
category: 'business' | 'education' | 'project' | 'analysis'
name: string
nameEn: string
structureClass: string
themeId: string
buildSheet: () => XMindSheet
}
export const SCENARIO_TEMPLATES: TemplatePreset[] = [
{
id: 'tpl-biz-plan',
category: 'business',
name: '商业计划全景图',
nameEn: 'Business Plan',
structureClass: 'org.xmind.ui.map.unbalanced',
themeId: 'xmind-classic',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '商业计划书',
centralTitle: '2026 年度商业计划',
structureClass: 'org.xmind.ui.map.unbalanced',
themeId: 'xmind-classic',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '市场定位与洞察',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '核心目标客群画像' },
{ id: makeUid('t'), class: 'topic', title: '行业增长驱动力' },
{ id: makeUid('t'), class: 'topic', title: '差异化竞争壁垒' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '产品矩阵演进',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '旗舰版核心能力升级' },
{ id: makeUid('t'), class: 'topic', title: 'AI 智能协同套件' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '增长与渠道策略',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '标杆大客户直签' },
{ id: makeUid('t'), class: 'topic', title: '开发者社区口碑传播' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '财务预算与里程碑',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: 'ARR 年度营收目标' },
{ id: makeUid('t'), class: 'topic', title: '研发与市场投产比' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-fishbone-rca',
category: 'analysis',
name: '故障根因鱼骨复盘',
nameEn: 'Root Cause Fishbone',
structureClass: 'org.xmind.ui.fishbone.leftHeaded',
themeId: 'coral-studio',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '根因分析',
centralTitle: '线上核心接口超时率飙升',
structureClass: 'org.xmind.ui.fishbone.leftHeaded',
themeId: 'coral-studio',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '数据库层',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '慢查询未命中联合索引' },
{ id: makeUid('t'), class: 'topic', title: '连接池峰值耗尽等待' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '微服务调用',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '下游重试风暴级联放大' },
{ id: makeUid('t'), class: 'topic', title: '熔断阈值配置过高' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '缓存架构',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '热点 Key 集中过期击穿' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '发布变更',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '压测未覆盖大促真实流量' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-brace-arch',
category: 'project',
name: '系统模块大括号拆解',
nameEn: 'System Architecture Brace',
structureClass: 'org.xmind.ui.brace.right',
themeId: 'business-cobalt',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '架构拆解',
centralTitle: '新一代智能办公底座',
structureClass: 'org.xmind.ui.brace.right',
themeId: 'business-cobalt',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '桌面宿主层 (Electron)',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '多页签 WebContentsView 调度' },
{ id: makeUid('t'), class: 'topic', title: '本地文件原子落盘与监听' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '矢量排版内核',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '16 种异构树图几何算子' },
{ id: makeUid('t'), class: 'topic', title: '零损 SVG / PNG 导出管线' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: 'AI 智能体协同层',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: 'Function Calling 导图算子' },
{ id: makeUid('t'), class: 'topic', title: '本机 MCP 协议双向中继' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-timeline-roadmap',
category: 'project',
name: '产品发布里程碑时间轴',
nameEn: 'Product Launch Timeline',
structureClass: 'org.xmind.ui.timeline.horizontal',
themeId: 'sage-forest',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '项目排期',
centralTitle: 'Q1–Q4 产品演进路线图',
structureClass: 'org.xmind.ui.timeline.horizontal',
themeId: 'sage-forest',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: 'M1 · 架构冻结',
children: { attached: [{ id: makeUid('t'), class: 'topic', title: '完成核心文件协议与基础画布' }] },
},
{
id: makeUid('t'),
class: 'topic',
title: 'M2 · 全结构内测',
children: { attached: [{ id: makeUid('t'), class: 'topic', title: '开放鱼骨图/括号图/树型表格' }] },
},
{
id: makeUid('t'),
class: 'topic',
title: 'M3 · 生态协同',
children: { attached: [{ id: makeUid('t'), class: 'topic', title: '打通文档嵌入与全屏演说' }] },
},
{
id: makeUid('t'),
class: 'topic',
title: 'M4 · 正式版发布',
children: { attached: [{ id: makeUid('t'), class: 'topic', title: '全平台安装包签名与性能优化' }] },
},
],
}
return s
},
},
{
id: 'tpl-treetable-okr',
category: 'business',
name: '季度 OKR 执行树型表格',
nameEn: 'Quarterly OKR Tree Table',
structureClass: 'org.xmind.ui.treetable',
themeId: 'business-cobalt',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: 'OKR 树表',
centralTitle: '研发团队季度 OKR 对齐表',
structureClass: 'org.xmind.ui.treetable',
themeId: 'business-cobalt',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: 'O1：打造极致流畅的桌面导图体验',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: 'KR1：千节点画布缩放帧率稳定 60 FPS' },
{ id: makeUid('t'), class: 'topic', title: 'KR2：主流 .xmind 模板打开还原度达 100%' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: 'O2：构建开箱即用的文档转导图工作流',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: 'KR1：长篇报告 3 秒内提炼多画布导图' },
{ id: makeUid('t'), class: 'topic', title: 'KR2：支持一键导出高清无裁切矢量图' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-matrix-swot',
category: 'analysis',
name: 'SWOT 竞争战略矩阵',
nameEn: 'SWOT Strategy Matrix',
structureClass: 'org.xmind.ui.spreadsheet',
themeId: 'nordic-ink',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: 'SWOT 矩阵',
centralTitle: '核心产品 SWOT 战略评估矩阵',
structureClass: 'org.xmind.ui.spreadsheet',
themeId: 'nordic-ink',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '内部优势 (S)',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '100% 离线隐私安全与原生性能' },
{ id: makeUid('t'), class: 'topic', title: '多套件无缝内嵌与字节级文件兼容' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '内部劣势 (W)',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '社区模板市场尚处冷启动期' },
{ id: makeUid('t'), class: 'topic', title: '移动端跨端浏览待补齐' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '外部机会 (O)',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '政企私有化知识结构化诉求爆发' },
{ id: makeUid('t'), class: 'topic', title: '本地大模型与 MCP 工具生态普及' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '外部威胁 (T)',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '在线协作白板产品的存量习惯绑定' },
{ id: makeUid('t'), class: 'topic', title: '同质化轻量脑图插件竞争' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-edu-reading',
category: 'education',
name: '深度读书笔记拆解',
nameEn: 'Book Reading Notes',
structureClass: 'org.xmind.ui.logic.right',
themeId: 'midnight-neon',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '读书笔记',
centralTitle: '《思考，快与慢》核心框架',
structureClass: 'org.xmind.ui.logic.right',
themeId: 'midnight-neon',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '双系统模型',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '系统 1：直觉、快速、无意识联想' },
{ id: makeUid('t'), class: 'topic', title: '系统 2：理性、慢速、耗费注意力' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '典型认知偏差',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '锚定效应与可得性启发' },
{ id: makeUid('t'), class: 'topic', title: '损失厌恶与沉没成本谬误' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '决策实践行动',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '建立事前验尸清单机制' },
{ id: makeUid('t'), class: 'topic', title: '引入外部基准率校准直觉' },
],
},
},
],
}
return s
},
},
{
id: 'tpl-org-team',
category: 'business',
name: '企业研发组织架构图',
nameEn: 'Engineering Org Chart',
structureClass: 'org.xmind.ui.org-chart.down',
themeId: 'obsidian-gold',
buildSheet: () => {
const s = createStandardSheet({
sheetTitle: '组织架构',
centralTitle: '产品技术中心 (R&D)',
structureClass: 'org.xmind.ui.org-chart.down',
themeId: 'obsidian-gold',
})
s.rootTopic.children = {
attached: [
{
id: makeUid('t'),
class: 'topic',
title: '客户端与图形引擎组',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '矢量画布与排版内核' },
{ id: makeUid('t'), class: 'topic', title: '跨平台桌面宿主架构' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: 'AI 智能平台组',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: 'Agent 工具编排与评测' },
{ id: makeUid('t'), class: 'topic', title: '本地文档向量与知识库' },
],
},
},
{
id: makeUid('t'),
class: 'topic',
title: '质量与体验设计组',
children: {
attached: [
{ id: makeUid('t'), class: 'topic', title: '设计系统与交互走查' },
{ id: makeUid('t'), class: 'topic', title: '自动化回归测试流水线' },
],
},
},
],
}
return s
},
},
]
export interface RecentFileEntry {
path: string
name: string
openedAt: number
}
const RECENTS_STORAGE_KEY = 'chamind_recent_files_v1'
export function loadRecentFiles(): RecentFileEntry[] {
try {
const raw = localStorage.getItem(RECENTS_STORAGE_KEY)
if (!raw) return []
const parsed = JSON.parse(raw)
return Array.isArray(parsed) ? parsed : []
} catch {
return []
}
}
export function recordRecentFile(path: string): RecentFileEntry[] {
const name = path.split(/[/\\]/).pop() ?? path
const prev = loadRecentFiles().filter((item) => item.path !== path)
const next = [{ path, name, openedAt: Date.now() }, ...prev].slice(0, 16)
try {
localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(next))
} catch {
/* ignore storage quota */
}
return next
}
export function clearRecentFiles(): void {
try {
localStorage.removeItem(RECENTS_STORAGE_KEY)
} catch {
/* ignore */
}
}
