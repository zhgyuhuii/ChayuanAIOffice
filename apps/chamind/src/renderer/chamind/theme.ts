import type { Measure, XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
import {
  parseStandardTheme,
  resolveStandardVisual,
  topicStandardStyle,
  type StandardThemeSpec,
  type StandardVisual,
  type ThemeProjectionRole,
  type ThemeProjectionSpec,
} from '@chaoffice/chamind-core'
import { STICKER_CATALOG as VECTOR_STICKER_SOURCE } from './XMindIcons'
import { EN_TEMPLATE_CONTENT } from './template-content-en'
import { markerLabel, templateName } from '../i18n/catalog'
import { contentLang, t } from '../i18n/locale'

export type TopicShape =
  | 'roundedRect'
  | 'rect'
  | 'capsule'
  | 'underline'
  | 'ellipse'
  | 'circle'
  | 'diamond'
  | 'parallelogram'
  | 'hexagon'
  | 'octagon'
  | 'trapezoid'
  | 'callout'
  | 'cloud'
  | 'shield'
  | 'arrowRight'
  | 'arrowLeft'
  | 'bracketBox'
  | 'none'

export type BranchLineStyle = 'curve' | 'roundedElbow' | 'elbow' | 'straight' | 'bSpline' | 'arc'
export type BorderLineStyle = 'solid' | 'dashed' | 'dotted' | 'none'
export type NumberingMode = 'none' | 'numeric' | 'decimal' | 'alpha' | 'roman'
export type SmartVariationMode =
  | 'vivid-light'
  | 'tinted-light'
  | 'mono-light'
  | 'warm-paper'
  | 'vivid-dark'
  | 'tinted-dark'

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
  /** 收割 16.md：演说分镜跳过该主题（其子树一并跳过） */
  pitchSkip?: boolean
}

export interface TopicExtras {
  chamindStyle?: ChamindTopicStyle
  markers?: Array<{ markerId: string }>
  stickerId?: string
  imageDataUrl?: string
  imageWidth?: number
  calloutText?: string
  /** 收割 10.md：数学公式徽标（LaTeX 源串，画布渲染 ƒx 徽章） */
  formula?: string
  todo?: { enabled: boolean; checked: boolean }
  matrixCoord?: { row: number; col: number }
  style?: { properties?: Record<string, string>; [k: string]: unknown }
}

export interface RelationshipControlPoints {
  cp1?: { dx: number; dy: number }
  cp2?: { dx: number; dy: number }
}

/** 收割 16.md：演说放映配置（检查器「演说」页读写，PitchShow 消费） */
export type PitchThemeId = 'cinema-dark' | 'daylight-clean' | 'executive-navy' | 'ivory-editorial' | 'cyber-grid'

export interface PitchSheetConfig {
  theme: PitchThemeId
  aspect: '16:9' | '4:3' | 'fill'
  transition: 'zoom' | 'slide' | 'fade'
  autoRevealBullets: boolean
}

export const PITCH_THEMES: Record<PitchThemeId, { bg: string; card: string; text: string; sub: string; accent: string }> = {
  'cinema-dark': { bg: '#090D16', card: '#111827', text: '#F8FAFC', sub: '#CBD5E1', accent: '#389BFF' },
  'daylight-clean': { bg: '#F4F6F9', card: '#FFFFFF', text: '#0F172A', sub: '#475569', accent: '#1A6AFF' },
  'executive-navy': { bg: '#091931', card: '#102A4C', text: '#F8FAFC', sub: '#CBD5E1', accent: '#FBBF24' },
  'ivory-editorial': { bg: '#F3EFE6', card: '#FAF7F0', text: '#292524', sub: '#57534E', accent: '#B45309' },
  'cyber-grid': { bg: '#0D091A', card: '#17112E', text: '#F8FAFC', sub: '#C4B5FD', accent: '#00F5D4' },
}

export interface ChamindSheetConfig {
  skeletonId: string
  themeId: string
  variation: SmartVariationMode
  coloredBranch: boolean
  canvasBg: string
  branchLineStyle: BranchLineStyle
  lineTapering: boolean
  showGrid: boolean
  handDrawn: boolean
  autoBalance: boolean
  showLegend: boolean
  markerAliases?: Record<string, string>
  customPalette?: [string, string, string, string, string, string]
  matrixCols?: string[]
  /** 树型表格层级标题行（1205/2.md；缺位按「层级 N」兜底，条数多于实际深度时叶子格横跨补齐） */
  treeTableHeaders?: string[]
  relControls?: Record<string, RelationshipControlPoints>
  tabColor?: string
  /** 外框轮廓（4.md 收割 10：圆角/云朵/波浪） */
  boundaryShape?: BoundaryShape
  /** 概要括号形态（收割 10：花括号/方括号/圆弧/折角/竖线） */
  summaryShape?: SummaryShape
  globalFontFamily?: string
  /** 收割 11.md：分支间距三档（紧凑/适中/宽松 → 布局 gapScale） */
  spacingDensity?: 'compact' | 'normal' | 'spacious'
  /** 收割 16.md：演说放映配置 */
  pitch?: PitchSheetConfig
}

export interface SheetWithExtras extends XMindSheet {
  /** 表上**实际存下**的配置（可以只有零星几个键——缺的由 getSheetConfig 按默认值 / 标准 theme 块推导） */
  chamindConfig?: Partial<ChamindSheetConfig>
  theme?: Record<string, unknown>
  style?: { properties?: Record<string, string>; [k: string]: unknown }
}

export interface StructureCatalogItem {
  id: string
  kind: 'mindmap' | 'logic' | 'brace' | 'orgchart' | 'tree' | 'fishbone' | 'timeline' | 'treetable' | 'spreadsheet'
  direction: 'both' | 'right' | 'left' | 'down' | 'up'
}

export const ALL_STRUCTURES: StructureCatalogItem[] = [
  { id: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', direction: 'both' },
  { id: 'org.xmind.ui.map.clockwise', kind: 'mindmap', direction: 'both' },
  { id: 'org.xmind.ui.logic.right', kind: 'logic', direction: 'right' },
  { id: 'org.xmind.ui.logic.left', kind: 'logic', direction: 'left' },
  { id: 'org.xmind.ui.brace.right', kind: 'brace', direction: 'right' },
  { id: 'org.xmind.ui.brace.left', kind: 'brace', direction: 'left' },
  { id: 'org.xmind.ui.org-chart.down', kind: 'orgchart', direction: 'down' },
  { id: 'org.xmind.ui.org-chart.up', kind: 'orgchart', direction: 'up' },
  { id: 'org.xmind.ui.tree.right', kind: 'tree', direction: 'right' },
  { id: 'org.xmind.ui.tree.left', kind: 'tree', direction: 'left' },
  { id: 'org.xmind.ui.fishbone.leftHeaded', kind: 'fishbone', direction: 'right' },
  { id: 'org.xmind.ui.fishbone.rightHeaded', kind: 'fishbone', direction: 'left' },
  { id: 'org.xmind.ui.timeline.horizontal', kind: 'timeline', direction: 'right' },
  { id: 'org.xmind.ui.timeline.vertical', kind: 'timeline', direction: 'down' },
  { id: 'org.xmind.ui.treetable', kind: 'treetable', direction: 'right' },
  { id: 'org.xmind.ui.spreadsheet', kind: 'spreadsheet', direction: 'down' },
]

/** 36 Genuine XMind Visual Skeletons (9 Structure Families × 4 Visual Archetypes) */
export interface SkeletonPreset {
  id: string
  structureClass: string
  kind: StructureCatalogItem['kind']
  rootShape: TopicShape
  mainShape: TopicShape
  subShape: TopicShape
  branchStyle: BranchLineStyle
  lineTapering: boolean
  handDrawn?: boolean
}

export const ALL_SKELETONS: SkeletonPreset[] = [
  // Mind Map (6 skeletons)
  { id: 'sk-mm-classic', structureClass: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'curve', lineTapering: true },
  { id: 'sk-mm-capsule', structureClass: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', rootShape: 'capsule', mainShape: 'capsule', subShape: 'roundedRect', branchStyle: 'curve', lineTapering: true },
  { id: 'sk-mm-pureline', structureClass: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', rootShape: 'roundedRect', mainShape: 'underline', subShape: 'underline', branchStyle: 'bSpline', lineTapering: false },
  { id: 'sk-mm-elbow', structureClass: 'org.xmind.ui.map.clockwise', kind: 'mindmap', rootShape: 'rect', mainShape: 'roundedRect', subShape: 'roundedRect', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-mm-bubble', structureClass: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', rootShape: 'cloud', mainShape: 'callout', subShape: 'capsule', branchStyle: 'arc', lineTapering: false },
  { id: 'sk-mm-sketch', structureClass: 'org.xmind.ui.map.unbalanced', kind: 'mindmap', rootShape: 'ellipse', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'curve', lineTapering: true, handDrawn: true },
  // Logic Chart (5 skeletons)
  { id: 'sk-lg-classic', structureClass: 'org.xmind.ui.logic.right', kind: 'logic', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-lg-curve', structureClass: 'org.xmind.ui.logic.right', kind: 'logic', rootShape: 'capsule', mainShape: 'capsule', subShape: 'underline', branchStyle: 'curve', lineTapering: false },
  { id: 'sk-lg-boxed', structureClass: 'org.xmind.ui.logic.right', kind: 'logic', rootShape: 'rect', mainShape: 'rect', subShape: 'roundedRect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-lg-left', structureClass: 'org.xmind.ui.logic.left', kind: 'logic', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-lg-sketch', structureClass: 'org.xmind.ui.logic.right', kind: 'logic', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'curve', lineTapering: false, handDrawn: true },
  // Brace Map (4 skeletons)
  { id: 'sk-br-classic', structureClass: 'org.xmind.ui.brace.right', kind: 'brace', rootShape: 'roundedRect', mainShape: 'none', subShape: 'none', branchStyle: 'curve', lineTapering: false },
  { id: 'sk-br-pill', structureClass: 'org.xmind.ui.brace.right', kind: 'brace', rootShape: 'capsule', mainShape: 'roundedRect', subShape: 'roundedRect', branchStyle: 'curve', lineTapering: false },
  { id: 'sk-br-left', structureClass: 'org.xmind.ui.brace.left', kind: 'brace', rootShape: 'roundedRect', mainShape: 'none', subShape: 'none', branchStyle: 'curve', lineTapering: false },
  { id: 'sk-br-sketch', structureClass: 'org.xmind.ui.brace.right', kind: 'brace', rootShape: 'bracketBox', mainShape: 'none', subShape: 'none', branchStyle: 'curve', lineTapering: false, handDrawn: true },
  // Org Chart (5 skeletons)
  { id: 'sk-org-classic', structureClass: 'org.xmind.ui.org-chart.down', kind: 'orgchart', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'roundedRect', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-org-pill', structureClass: 'org.xmind.ui.org-chart.down', kind: 'orgchart', rootShape: 'capsule', mainShape: 'capsule', subShape: 'roundedRect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-org-hex', structureClass: 'org.xmind.ui.org-chart.down', kind: 'orgchart', rootShape: 'hexagon', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-org-up', structureClass: 'org.xmind.ui.org-chart.up', kind: 'orgchart', rootShape: 'trapezoid', mainShape: 'roundedRect', subShape: 'roundedRect', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-org-sketch', structureClass: 'org.xmind.ui.org-chart.down', kind: 'orgchart', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'roundedRect', branchStyle: 'elbow', lineTapering: false, handDrawn: true },
  // Tree Chart (4 skeletons)
  { id: 'sk-tr-right', structureClass: 'org.xmind.ui.tree.right', kind: 'tree', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-tr-clean', structureClass: 'org.xmind.ui.tree.right', kind: 'tree', rootShape: 'capsule', mainShape: 'underline', subShape: 'underline', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-tr-left', structureClass: 'org.xmind.ui.tree.left', kind: 'tree', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-tr-bracket', structureClass: 'org.xmind.ui.tree.right', kind: 'tree', rootShape: 'bracketBox', mainShape: 'roundedRect', subShape: 'none', branchStyle: 'elbow', lineTapering: false },
  // Fishbone (4 skeletons)
  { id: 'sk-fb-left', structureClass: 'org.xmind.ui.fishbone.leftHeaded', kind: 'fishbone', rootShape: 'shield', mainShape: 'parallelogram', subShape: 'underline', branchStyle: 'straight', lineTapering: false },
  { id: 'sk-fb-pill', structureClass: 'org.xmind.ui.fishbone.leftHeaded', kind: 'fishbone', rootShape: 'capsule', mainShape: 'capsule', subShape: 'underline', branchStyle: 'straight', lineTapering: false },
  { id: 'sk-fb-right', structureClass: 'org.xmind.ui.fishbone.rightHeaded', kind: 'fishbone', rootShape: 'arrowRight', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'straight', lineTapering: false },
  { id: 'sk-fb-sketch', structureClass: 'org.xmind.ui.fishbone.leftHeaded', kind: 'fishbone', rootShape: 'shield', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'straight', lineTapering: false, handDrawn: true },
  // Timeline (4 skeletons)
  { id: 'sk-tl-horiz', structureClass: 'org.xmind.ui.timeline.horizontal', kind: 'timeline', rootShape: 'capsule', mainShape: 'roundedRect', subShape: 'underline', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-tl-arrow', structureClass: 'org.xmind.ui.timeline.horizontal', kind: 'timeline', rootShape: 'arrowRight', mainShape: 'arrowRight', subShape: 'roundedRect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-tl-vert', structureClass: 'org.xmind.ui.timeline.vertical', kind: 'timeline', rootShape: 'roundedRect', mainShape: 'capsule', subShape: 'roundedRect', branchStyle: 'roundedElbow', lineTapering: false },
  { id: 'sk-tl-sketch', structureClass: 'org.xmind.ui.timeline.horizontal', kind: 'timeline', rootShape: 'capsule', mainShape: 'callout', subShape: 'underline', branchStyle: 'elbow', lineTapering: false, handDrawn: true },
  // Tree Table & Matrix (4 skeletons)
  { id: 'sk-tt-classic', structureClass: 'org.xmind.ui.treetable', kind: 'treetable', rootShape: 'rect', mainShape: 'rect', subShape: 'rect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-tt-zebra', structureClass: 'org.xmind.ui.treetable', kind: 'treetable', rootShape: 'roundedRect', mainShape: 'rect', subShape: 'rect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-mx-classic', structureClass: 'org.xmind.ui.spreadsheet', kind: 'spreadsheet', rootShape: 'rect', mainShape: 'capsule', subShape: 'roundedRect', branchStyle: 'elbow', lineTapering: false },
  { id: 'sk-mx-swot', structureClass: 'org.xmind.ui.spreadsheet', kind: 'spreadsheet', rootShape: 'roundedRect', mainShape: 'roundedRect', subShape: 'capsule', branchStyle: 'elbow', lineTapering: false },
]

/** 32 Official-Grade Six-Color Palettes × 6 Smart Variations = 192 Smart Color Schemes */
export interface SmartPaletteDef {
  id: string
  category: 'classic' | 'colorful'
  rootBase: string
  branches: [string, string, string, string, string, string]
}

export const SMART_PALETTES: SmartPaletteDef[] = [
  // Classic (16 palettes)
  // 1205/2.md：经典族里有 5 个配色的根节点曾是近黑色（石墨 #111827 / #1E2433 / #292524 / 藏青 #0F2942 …），
  // 十余套模板的中心因此是一块黑。统一提亮成「一眼看得出色相」的深色；纯暗色根仍可在暗夜变体里取
  // 默认配色。1205/2.md 用户实测「到处看到的黑色」：根节点曾是近黑的 #060B26，
  // 新建图 / 全部骨架缩略图 / 多套模板的中心都是一块黑。改用应用强调蓝；
  // 深色根仍在 executive-navy / deep-ocean / nordic-ink 等配色里
  // 1205/3.md 二遍收割：上两条只救了 6 组，真机扫 129 张缩略图仍有 45 套模板的中心是近黑
  // （根色多为 950/800 级，如 #2E1065 / #1E1B4B / #09090B）。统一口径：OKLCH 亮度 L<0.38 的根色
  // 保持色相与彩度提到 L=0.46（彩色系彩度下限 0.15，单色系只提亮度）；分支色 L<0.37 的提到 0.41
  // （石墨 / 钛金 / 瑞士黑）。要深色根走暗夜变体（rootFill = branches[0]）或主题里手动改
  { id: 'xmind-classic', category: 'classic', rootBase: '#1A6AFF', branches: ['#FA4B42', '#FF9429', '#F5B800', '#18B663', '#2589FF', '#8B5CF6'] },
  { id: 'business-cobalt', category: 'classic', rootBase: '#1A6AFF', branches: ['#1A6AFF', '#0EA5E9', '#0D9488', '#4F46E5', '#2563EB', '#0284C7'] },
  { id: 'coral-studio', category: 'classic', rootBase: '#D9483B', branches: ['#F25F5C', '#F49D37', '#3B8EA5', '#2D936C', '#5C6BC0', '#AB47BC'] },
  { id: 'sage-forest', category: 'classic', rootBase: '#00703F', branches: ['#2D6A4F', '#40916C', '#52B788', '#D97706', '#0F766E', '#65A30D'] },
  { id: 'nordic-ink', category: 'classic', rootBase: '#4B5563', branches: ['#404B5B', '#374151', '#4B5563', '#334155', '#475569', '#404A60'] },
  { id: 'executive-navy', category: 'classic', rootBase: '#1F4E8C', branches: ['#1D4ED8', '#0369A1', '#B45309', '#047857', '#6D28D9', '#BE123C'] },
  { id: 'academic-slate', category: 'classic', rootBase: '#475569', branches: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'] },
  { id: 'bordeaux-wine', category: 'classic', rootBase: '#962752', branches: ['#9F1239', '#BE185D', '#C2410C', '#A16207', '#4338CA', '#0F766E'] },
  { id: 'imperial-gold', category: 'classic', rootBase: '#8A5A14', branches: ['#D97706', '#EA580C', '#CA8A04', '#0284C7', '#059669', '#7C3AED'] },
  { id: 'deep-ocean', category: 'classic', rootBase: '#005CA4', branches: ['#0284C7', '#0891B2', '#0D9488', '#2563EB', '#4F46E5', '#7C3AED'] },
  { id: 'olive-grove', category: 'classic', rootBase: '#3B6600', branches: ['#606C38', '#BC6C25', '#DDA15E', '#2A9D8F', '#E76F51', '#457B9D'] },
  { id: 'kyoto-bamboo', category: 'classic', rootBase: '#485E54', branches: ['#2E7D32', '#00897B', '#558B2F', '#F9A825', '#6D4C41', '#1565C0'] },
  { id: 'swiss-red', category: 'classic', rootBase: '#DC2626', branches: ['#DC2626', '#4A4A4D', '#52525B', '#EA580C', '#2563EB', '#0D9488'] },
  { id: 'royal-amethyst', category: 'classic', rootBase: '#5F31BD', branches: ['#7C3AED', '#9333EA', '#C026D3', '#4F46E5', '#2563EB', '#DB2777'] },
  { id: 'espresso-roast', category: 'classic', rootBase: '#5D443E', branches: ['#795548', '#A1887F', '#D84315', '#F57F17', '#2E7D32', '#0277BD'] },
  { id: 'titanium-mono', category: 'classic', rootBase: '#58585A', branches: ['#4A4A4D', '#3F3F46', '#52525B', '#4A4A4D', '#334155', '#475569'] },
  // Colorful (16 palettes)
  { id: 'sakura-spring', category: 'colorful', rootBase: '#831843', branches: ['#EC4899', '#F43F5E', '#FB7185', '#A855F7', '#F97316', '#14B8A6'] },
  { id: 'mint-macaron', category: 'colorful', rootBase: '#134E4A', branches: ['#10B981', '#06B6D4', '#F472B6', '#FBBF24', '#818CF8', '#FB923C'] },
  { id: 'sunset-california', category: 'colorful', rootBase: '#992D09', branches: ['#F97316', '#EF4444', '#EAB308', '#EC4899', '#8B5CF6', '#06B6D4'] },
  { id: 'cyber-neon', category: 'colorful', rootBase: '#4D48A8', branches: ['#F43F5E', '#38BDF8', '#A3E635', '#FACC15', '#C084FC', '#FB923C'] },
  { id: 'aurora-borealis', category: 'colorful', rootBase: '#4D586F', branches: ['#2DD4BF', '#38BDF8', '#818CF8', '#C084FC', '#34D399', '#F472B6'] },
  { id: 'mango-sorbet', category: 'colorful', rootBase: '#78350F', branches: ['#F59E0B', '#FB923C', '#EF4444', '#84CC16', '#14B8A6', '#6366F1'] },
  { id: 'lavender-mist', category: 'colorful', rootBase: '#7221B7', branches: ['#8B5CF6', '#EC4899', '#6366F1', '#14B8A6', '#F59E0B', '#0EA5E9'] },
  { id: 'tropical-fiesta', category: 'colorful', rootBase: '#007049', branches: ['#059669', '#F97316', '#E11D48', '#EAB308', '#0284C7', '#7C3AED'] },
  { id: 'berry-smoothie', category: 'colorful', rootBase: '#99224E', branches: ['#E11D48', '#DB2777', '#9333EA', '#F97316', '#2563EB', '#0D9488'] },
  { id: 'citrus-punch', category: 'colorful', rootBase: '#365314', branches: ['#65A30D', '#16A34A', '#CA8A04', '#0891B2', '#EA580C', '#4F46E5'] },
  { id: 'bauhaus-pop', category: 'colorful', rootBase: '#585858', branches: ['#E11D48', '#2563EB', '#EAB308', '#16A34A', '#EA580C', '#7C3AED'] },
  { id: 'morandi-clay', category: 'colorful', rootBase: '#5B5753', branches: ['#B4846C', '#7D9D9C', '#8E806A', '#C88EA7', '#6E85B7', '#9A86A4'] },
  { id: 'dunhuang-mural', category: 'colorful', rootBase: '#8F3D00', branches: ['#C84B31', '#2D6E7E', '#D49B35', '#4E8D7C', '#8C4A6B', '#5C6D84'] },
  { id: 'pastel-candy', category: 'colorful', rootBase: '#483CC4', branches: ['#FB7185', '#38BDF8', '#FBBF24', '#34D399', '#A78BFA', '#FB923C'] },
  { id: 'glacier-ice', category: 'colorful', rootBase: '#0C4A6E', branches: ['#0EA5E9', '#38BDF8', '#06B6D4', '#6366F1', '#14B8A6', '#3B82F6'] },
  { id: 'matcha-latte', category: 'colorful', rootBase: '#14532D', branches: ['#16A34A', '#65A30D', '#D97706', '#0D9488', '#84CC16', '#CA8A04'] },
]

export const VARIATION_MODES: Array<{ id: SmartVariationMode; dark: boolean }> = [
  { id: 'vivid-light', dark: false },
  { id: 'tinted-light', dark: false },
  { id: 'mono-light', dark: false },
  { id: 'warm-paper', dark: false },
  { id: 'vivid-dark', dark: true },
  { id: 'tinted-dark', dark: true },
]

export interface SmartColorTheme {
  id: string
  tone: 'light' | 'dark'
  canvasBg: string
  rootFill: string
  rootText: string
  mainFillMode: 'solid' | 'tinted' | 'whiteBorder'
  mainText: string
  subText: string
  branches: [string, string, string, string, string, string]
}

export function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '').slice(0, 6)
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 < 145
}

export function hexWithAlpha(hex: string, alphaHex: string): string {
  const base = hex.slice(0, 7)
  return /^#[0-9a-fA-F]{6}$/.test(base) ? `${base}${alphaHex}` : hex
}

export function resolveSmartScheme(
  paletteId: string,
  variation: SmartVariationMode = 'vivid-light',
  customBranches?: [string, string, string, string, string, string],
): SmartColorTheme {
  // Backward compatibility with legacy dark theme IDs
  let effectiveVar = variation
  let effectiveId = paletteId
  if (paletteId === 'midnight-neon') {
    effectiveId = 'cyber-neon'
    effectiveVar = 'vivid-dark'
  } else if (paletteId === 'obsidian-gold') {
    effectiveId = 'imperial-gold'
    effectiveVar = 'tinted-dark'
  }
  const pal = SMART_PALETTES.find((p) => p.id === effectiveId) ?? SMART_PALETTES[0]!
  const branches = customBranches ?? pal.branches
  const isDark = effectiveVar === 'vivid-dark' || effectiveVar === 'tinted-dark'
  const canvasBg =
    effectiveVar === 'vivid-dark'
      ? '#111318'
      : effectiveVar === 'tinted-dark'
        ? '#181920'
        : effectiveVar === 'warm-paper'
          ? '#FBF8F1'
          : effectiveVar === 'mono-light'
            ? '#F6F7F9'
            : '#FFFFFF'

  const mainFillMode: SmartColorTheme['mainFillMode'] =
    effectiveVar === 'vivid-light' || effectiveVar === 'vivid-dark'
      ? 'solid'
      : effectiveVar === 'tinted-light' || effectiveVar === 'tinted-dark' || effectiveVar === 'warm-paper'
        ? 'tinted'
        : 'whiteBorder'

  const rootFill = isDark ? branches[0]! : pal.rootBase
  return {
    id: pal.id,
    tone: isDark ? 'dark' : 'light',
    canvasBg,
    rootFill,
    rootText: isHexDark(rootFill) ? '#FFFFFF' : '#111827',
    mainFillMode,
    mainText: mainFillMode === 'solid' ? '#FFFFFF' : isDark ? '#F3F4F6' : '#1D2129',
    subText: isDark ? '#E5E7EB' : '#1D2129',
    branches,
  }
}

export interface MarkerDef {
  id: string
  group: 'priority' | 'progress' | 'flag' | 'star' | 'arrow' | 'emotion' | 'symbol' | 'people' | 'time'
  glyph: string
  bg: string
  fg: string
  /** 收割 10.md：16×16 viewBox 矢量路径（画布/导出优先用，glyph 兜底） */
  svgPath?: string
}

/** 矢量标记路径（收割 13.md 64 枚谱系；16×16 坐标系；旧数据 id 保留并指向同形规范路径） */
export const MARKER_VECTOR_PATHS: Record<string, string> = {
  'symbol-plus': 'M8 3.6v8.8M3.6 8h8.8',
  'symbol-minus': 'M3.6 8h8.8',
  'symbol-info': 'M8 4.4v.2M8 6.8v4.4',
  'task-start': 'M8 3.2a4.8 4.8 0 100 9.6 4.8 4.8 0 000-9.6z',
  // 8 级精确扇形（13.md pie 系列，圆心 8,8 r5.5 自顶顺时针）
  'task-oct': 'M8 8V2.5A5.5 5.5 0 0111.89 4.11Z',
  'task-quarter': 'M8 8V2.5A5.5 5.5 0 0113.5 8Z',
  'task-3oct': 'M8 8V2.5A5.5 5.5 0 0111.89 11.89Z',
  'task-half': 'M8 2.5A5.5 5.5 0 018 13.5Z',
  'task-5oct': 'M8 8V2.5A5.5 5.5 0 114.11 11.89Z',
  'task-3quarter': 'M8 8V2.5A5.5 5.5 0 112.5 8Z',
  'task-7oct': 'M8 8V2.5A5.5 5.5 0 114.11 4.11Z',
  'task-done': 'M5 8.2l2.1 2.1L11.2 6',
  'task-pause': 'M5.8 4.8v6.4M10.2 4.8v6.4',
  'flag-red': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-orange': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-yellow': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-green': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-cyan': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-blue': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-purple': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'flag-gray': 'M5 3.5v9.2M5 4h6.2l-1.4 2.4L11.2 9H5',
  'star-gold': 'M8 3.1l1.45 2.94 3.25.47-2.35 2.29.55 3.24L8 10.5l-2.9 1.54.55-3.24L3.3 6.51l3.25-.47L8 3.1z',
  'star-red': 'M8 3.1l1.45 2.94 3.25.47-2.35 2.29.55 3.24L8 10.5l-2.9 1.54.55-3.24L3.3 6.51l3.25-.47L8 3.1z',
  'star-green': 'M8 3.1l1.45 2.94 3.25.47-2.35 2.29.55 3.24L8 10.5l-2.9 1.54.55-3.24L3.3 6.51l3.25-.47L8 3.1z',
  'star-blue': 'M8 3.1l1.45 2.94 3.25.47-2.35 2.29.55 3.24L8 10.5l-2.9 1.54.55-3.24L3.3 6.51l3.25-.47L8 3.1z',
  'star-purple': 'M8 3.1l1.45 2.94 3.25.47-2.35 2.29.55 3.24L8 10.5l-2.9 1.54.55-3.24L3.3 6.51l3.25-.47L8 3.1z',
  'heart-red': 'M8 12.2S3.8 9.5 3.8 6.4a2.3 2.3 0 014.2-1.3 2.3 2.3 0 014.2 1.3c0 3.1-4.2 5.8-4.2 5.8z',
  'heart-pink': 'M8 12.2S3.8 9.5 3.8 6.4a2.3 2.3 0 014.2-1.3 2.3 2.3 0 014.2 1.3c0 3.1-4.2 5.8-4.2 5.8z',
  'trophy-gold': 'M5 3h6v3.4A3 3 0 018 9.2 3 3 0 015 6.4V3ZM5 4.2H3.4v1.2A2 2 0 005.2 7.3M11 4.2h1.6v1.2a2 2 0 01-1.8 2.1M8 9.2v2.3M6.2 11.5h3.6',
  'sym-trophy': 'M5 3h6v3.4A3 3 0 018 9.2 3 3 0 015 6.4V3ZM5 4.2H3.4v1.2A2 2 0 005.2 7.3M11 4.2h1.6v1.2a2 2 0 01-1.8 2.1M8 9.2v2.3M6.2 11.5h3.6',
  'fire-hot': 'M8.3 3.3c.6 2.1 2.9 2.9 2.9 5.3a3.2 3.2 0 11-6.4 0c0-1.6 1-2.8 1.8-3.6.2 1 .9 1.4 .9 1.4s-.2-1.8.8-3.1z',
  'sym-fire': 'M8.3 3.3c.6 2.1 2.9 2.9 2.9 5.3a3.2 3.2 0 11-6.4 0c0-1.6 1-2.8 1.8-3.6.2 1 .9 1.4 .9 1.4s-.2-1.8.8-3.1z',
  'arr-up': 'M8 12V4M5 7l3-3 3 3',
  'arr-upright': 'M5 11l6-6M6.5 5H11v4.5',
  'arr-up-right': 'M5 11l6-6M6.5 5H11v4.5',
  'arr-right': 'M4 8h8M9 5l3 3-3 3',
  'arr-left': 'M12 8H4M7 5L4 8l3 3',
  'arr-downright': 'M5 5l6 6M11 6.5V11H6.5',
  'arr-down-right': 'M5 5l6 6M11 6.5V11H6.5',
  'arr-down': 'M8 4v8M5 9l3 3 3-3',
  'arr-loop': 'M4.2 7A4 4 0 0111.5 5.5M11.8 9A4 4 0 014.5 10.5',
  // 表情（开路径多子路径描边渲染）
  'emo-smile': 'M8 2.7a5.3 5.3 0 10.01 0M5.8 6.5v.9M10.2 6.5v.9M5.5 9.2a2.5 2.5 0 005 0',
  'emo-laugh': 'M8 2.7a5.3 5.3 0 10.01 0M5.6 6.3v1M10.4 6.3v1M5.2 9a2.8 2.8 0 005.6 0z',
  'emo-wink': 'M8 2.7a5.3 5.3 0 10.01 0M5.6 6.8h1.4M10 6.6v.9M5.6 9.3a2.4 2.4 0 004.8 0',
  'emo-cool': 'M8 2.7a5.3 5.3 0 10.01 0M5 6.3h6M6.1 6.3l.5 1.3M9.9 6.3l-.5 1.3M5.9 9.6a2.2 2.2 0 004.2 0',
  'emo-neutral': 'M8 2.7a5.3 5.3 0 10.01 0M5.8 6.5v.9M10.2 6.5v.9M6 9.8h4',
  'emo-shock': 'M8 2.7a5.3 5.3 0 10.01 0M5.8 6.1v1M10.2 6.1v1M8 9.2a1.1 1.1 0 10.01 0',
  'emo-sad': 'M8 2.7a5.3 5.3 0 10.01 0M5.8 6.5v.9M10.2 6.5v.9M5.5 10.3a2.5 2.5 0 015 0',
  'emo-frown': 'M8 2.7a5.3 5.3 0 10.01 0M5.8 6.5v.9M10.2 6.5v.9M5.5 10.3a2.5 2.5 0 015 0',
  'emo-angry': 'M8 2.7a5.3 5.3 0 10.01 0M5.2 5.9l2 .9M10.8 5.9l-2 .9M5.7 10.1a2.4 2.4 0 014.6 0',
  'emo-thumb': 'M6.2 7.2V12M6.2 7.4l2.3-3.3a1 1 0 011.8.7l-.5 2h2.4a1 1 0 011 1.2l-.7 3a1 1 0 01-1 .8H6.2',
  'sym-check': 'M4.8 8.2l2.2 2.2 4.2-4.4',
  'sym-cross': 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2',
  'sym-no': 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2',
  'sym-bang': 'M8 4.2v4.6M8 11.3v.5',
  'sym-warn': 'M8 4.2v4.6M8 11.3v.5',
  'sym-question': 'M6.4 5.8a1.8 1.8 0 013.3.9c0 1.2-1.7 1.4-1.7 2.5M8 11.5v.3',
  'sym-ask': 'M6.4 5.8a1.8 1.8 0 013.3.9c0 1.2-1.7 1.4-1.7 2.5M8 11.5v.3',
  'sym-bulb': 'M6.3 10.2a3.3 3.3 0 113.4 0v1.3H6.3v-1.3zM6.8 12.8h2.4',
  'sym-idea': 'M6.3 10.2a3.3 3.3 0 113.4 0v1.3H6.3v-1.3zM6.8 12.8h2.4',
  'sym-bolt': 'M8.8 2.6L5.2 8.6h2.3L7.1 13.4l3.8-6.1H8.5l.3-4.7z',
  'sym-lock': 'M5.2 7.5h5.6v4.6H5.2zM6.3 7.5V5.8a1.7 1.7 0 013.4 0v1.7',
  'sym-pin': 'M8 2.8a4.6 4.6 0 014.6 4.6c0 2.6-2.3 3.4-3.1 5.4h-3c-.8-2-3.1-2.8-3.1-5.4A4.6 4.6 0 018 2.8zM8 7v.2',
  'sym-clock': 'M8 2.8a5.2 5.2 0 10.01 0M8 5.2V8l2 1.5',
  'sym-ban': 'M8 2.8a5.2 5.2 0 10.01 0M4.9 4.9l6.2 6.2',
}

// 半星（官方 half-star-* 七色）：左半实心的星形
const HALF_STAR_PATH = 'M8 3.1L6.55 6.04 3.3 6.51l2.35 2.29-.55 3.24L8 10.5z'
for (const c of ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'gray']) MARKER_VECTOR_PATHS[`half-star-${c}`] = HALF_STAR_PATH
// 新补的五色实心星与既有星标同形（矢量优先，字形兜底）
const STAR_PATH = MARKER_VECTOR_PATHS['star-gold']!
for (const id of ['star-orange', 'star-gray', 'star-dark-blue', 'star-dark-gray', 'star-dark-green']) MARKER_VECTOR_PATHS[id] = STAR_PATH

/**
 * 旧数据 id → 目录现行 id（目录每换一次编号，历史文档经此表照常渲染）。
 *
 * 1205/5.md #14：目录此前有一大半是自造编号（表情 emo-*、符号 sym-*、箭头 arr-*、star-gold、trophy-gold…），
 * 写进 .xmind 的 `markers[].markerId` 不是正版 XMind 的编号，正版打开时这些标记整组丢失。
 * 现行目录一律用官方 SDK 常量表（xmind-sdk-js src/common/constants/marker.ts）里的编号；
 * 没有官方对应物的 5 枚（heart-pink / emo-wink / emo-cool / sym-bolt / sym-fire）保留为 chaMind 扩展。
 */
const MARKER_LEGACY_ALIASES: Record<string, string> = {
  // 收割 13.md 之前的旧别名
  'task-3q': 'task-3quar',
  'arr-upright': 'arrow-up-right',
  'arr-downright': 'arrow-down-right',
  'sym-idea': 'other-lightbulb',
  'sym-warn': 'symbol-exclam',
  'sym-ask': 'symbol-question',
  'sym-no': 'symbol-wrong',
  'sym-trophy': 'c_symbol_trophy',
  'fire-hot': 'sym-fire',
  'emo-frown': 'smiley-cry',
  // 1205 之前的内部编号（非官方）
  'task-3quarter': 'task-3quar',
  'flag-cyan': 'flag-dark-green',
  'star-gold': 'star-yellow',
  'heart-red': 'c_symbol_heart',
  'trophy-gold': 'c_symbol_trophy',
  'arr-up': 'arrow-up',
  'arr-up-right': 'arrow-up-right',
  'arr-right': 'arrow-right',
  'arr-down-right': 'arrow-down-right',
  'arr-down': 'arrow-down',
  'arr-left': 'arrow-left',
  'arr-loop': 'arrow-refresh',
  'emo-smile': 'smiley-smile',
  'emo-laugh': 'smiley-laugh',
  'emo-neutral': 'smiley-boring',
  'emo-shock': 'smiley-surprise',
  'emo-sad': 'smiley-cry',
  'emo-angry': 'smiley-angry',
  'sym-check': 'symbol-right',
  'sym-cross': 'symbol-wrong',
  'sym-bang': 'symbol-exclam',
  'sym-question': 'symbol-question',
  'sym-bulb': 'other-lightbulb',
  'sym-lock': 'other-lock',
  'sym-pin': 'symbol-pin',
  'sym-clock': 'other-clock',
  'sym-ban': 'symbol-no-entry',
}

/**
 * 官方并存拼写族：c_simbol-*（SDK marker.ts 原文如此，simbol 不是笔误）与我们的 symbol-* 同指一组
 * 官方图形。只做**渲染**别名——文件里存什么编号保存时就原样写什么（canonicalMarkerId 不查这张表，
 * 否则保存投影会把正版官方编号改写掉，破坏字节保真）。面板点选的对齐比较走 sameMarkerId。
 */
const MARKER_OFFICIAL_RENDER_ALIASES: Record<string, string> = {
  'c_simbol-right': 'symbol-right',
  'c_simbol-wrong': 'symbol-wrong',
  'c_simbol-question': 'symbol-question',
  'c_simbol-exclam': 'symbol-exclam',
  'c_simbol-exclamation': 'symbol-exclam',
  'c_simbol-info': 'symbol-info',
  'c_simbol-information': 'symbol-info',
  'c_simbol-plus': 'symbol-plus',
  'c_simbol-minus': 'symbol-minus',
  'c_simbol-pause': 'task-pause',
}

// 矢量路径表的键是目录换编号前的内部 id：官方 id 与旧 id 同形，按别名表补上同一条路径
for (const [legacyId, officialId] of Object.entries(MARKER_LEGACY_ALIASES)) {
  if (!(officialId in MARKER_VECTOR_PATHS) && legacyId in MARKER_VECTOR_PATHS) {
    MARKER_VECTOR_PATHS[officialId] = MARKER_VECTOR_PATHS[legacyId]
  }
}

export const MARKER_GROUPS: Array<{ key: MarkerDef['group']; items: MarkerDef[] }> = [
  {
    key: 'priority',
    items: [
      { id: 'priority-1', group: 'priority', glyph: '1', bg: '#F53F3F', fg: '#FFFFFF' },
      { id: 'priority-2', group: 'priority', glyph: '2', bg: '#FF7D00', fg: '#FFFFFF' },
      { id: 'priority-3', group: 'priority', glyph: '3', bg: '#F7BA1E', fg: '#FFFFFF' },
      { id: 'priority-4', group: 'priority', glyph: '4', bg: '#00B42A', fg: '#FFFFFF' },
      { id: 'priority-5', group: 'priority', glyph: '5', bg: '#165DFF', fg: '#FFFFFF' },
      { id: 'priority-6', group: 'priority', glyph: '6', bg: '#722ED1', fg: '#FFFFFF' },
      { id: 'priority-7', group: 'priority', glyph: '7', bg: '#86909C', fg: '#FFFFFF' },
      { id: 'priority-8', group: 'priority', glyph: '8', bg: '#0FC6C2', fg: '#FFFFFF' },
      { id: 'priority-9', group: 'priority', glyph: '9', bg: '#FAAD14', fg: '#FFFFFF' },
    ],
  },
  {
    key: 'progress',
    items: [
      { id: 'task-start', group: 'progress', glyph: '○', bg: '#E5E6EB', fg: '#4E5969' },
      { id: 'task-oct', group: 'progress', glyph: '◔', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'task-quarter', group: 'progress', glyph: '◔', bg: '#EFF6FF', fg: '#2563EB' },
      { id: 'task-3oct', group: 'progress', glyph: '◔', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'task-half', group: 'progress', glyph: '◑', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'task-5oct', group: 'progress', glyph: '◕', bg: '#ECFDF5', fg: '#10B981' },
      { id: 'task-3quar', group: 'progress', glyph: '◕', bg: '#E8FFEA', fg: '#00B42A' },
      { id: 'task-7oct', group: 'progress', glyph: '◕', bg: '#ECFDF5', fg: '#059669' },
      { id: 'task-done', group: 'progress', glyph: '✓', bg: '#00B42A', fg: '#FFFFFF' },
      { id: 'task-pause', group: 'progress', glyph: '❚❚', bg: '#FFF7E8', fg: '#FF7D00' },
    ],
  },
  {
    key: 'flag',
    items: [
      { id: 'flag-red', group: 'flag', glyph: '⚑', bg: '#FFECE8', fg: '#F53F3F' },
      { id: 'flag-orange', group: 'flag', glyph: '⚑', bg: '#FFF7E8', fg: '#FF7D00' },
      { id: 'flag-yellow', group: 'flag', glyph: '⚑', bg: '#FEFFE8', fg: '#D48806' },
      { id: 'flag-green', group: 'flag', glyph: '⚑', bg: '#E8FFEA', fg: '#00B42A' },
      { id: 'flag-dark-green', group: 'flag', glyph: '⚑', bg: '#CFFAFE', fg: '#0891B2' },
      { id: 'flag-blue', group: 'flag', glyph: '⚑', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'flag-purple', group: 'flag', glyph: '⚑', bg: '#F5E8FF', fg: '#722ED1' },
      { id: 'flag-gray', group: 'flag', glyph: '⚑', bg: '#F2F3F5', fg: '#4E5969' },
    ],
  },
  {
    key: 'star',
    items: [
      { id: 'star-yellow', group: 'star', glyph: '★', bg: '#FFF7E8', fg: '#F7BA1E' },
      { id: 'star-red', group: 'star', glyph: '★', bg: '#FFECE8', fg: '#F53F3F' },
      { id: 'star-green', group: 'star', glyph: '★', bg: '#E8FFEA', fg: '#00B42A' },
      { id: 'star-blue', group: 'star', glyph: '★', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'star-purple', group: 'star', glyph: '★', bg: '#F3E8FF', fg: '#9333EA' },
      { id: 'c_symbol_heart', group: 'star', glyph: '♥', bg: '#FFECE8', fg: '#F53F3F' },
      { id: 'heart-pink', group: 'star', glyph: '♥', bg: '#FCE7F3', fg: '#DB2777' },
      { id: 'c_symbol_trophy', group: 'star', glyph: '🏆', bg: '#FEF3C7', fg: '#D97706' },
    ],
  },
  {
    key: 'arrow',
    items: [
      { id: 'arrow-up', group: 'arrow', glyph: '↑', bg: '#E8FFEA', fg: '#00B42A' },
      { id: 'arrow-up-right', group: 'arrow', glyph: '↗', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'arrow-right', group: 'arrow', glyph: '→', bg: '#F2F3F5', fg: '#4E5969' },
      { id: 'arrow-down-right', group: 'arrow', glyph: '↘', bg: '#FFF7E8', fg: '#FF7D00' },
      { id: 'arrow-down', group: 'arrow', glyph: '↓', bg: '#FFECE8', fg: '#F53F3F' },
      { id: 'arrow-left', group: 'arrow', glyph: '←', bg: '#F1F5F9', fg: '#475569' },
      { id: 'arrow-refresh', group: 'arrow', glyph: '↻', bg: '#F5E8FF', fg: '#722ED1' },
    ],
  },
  {
    key: 'emotion',
    items: [
      { id: 'smiley-smile', group: 'emotion', glyph: '☺', bg: '#E8FFEA', fg: '#00B42A' },
      { id: 'smiley-laugh', group: 'emotion', glyph: '😃', bg: '#FDE68A', fg: '#B45309' },
      { id: 'emo-wink', group: 'emotion', glyph: '😉', bg: '#DBEAFE', fg: '#1D4ED8' },
      { id: 'emo-cool', group: 'emotion', glyph: '😎', bg: '#DCFCE7', fg: '#15803D' },
      { id: 'smiley-boring', group: 'emotion', glyph: '😐', bg: '#FFF7E8', fg: '#D48806' },
      { id: 'smiley-surprise', group: 'emotion', glyph: '😮', bg: '#FFEDD5', fg: '#C2410C' },
      { id: 'smiley-cry', group: 'emotion', glyph: '☹', bg: '#E0E7FF', fg: '#4338CA' },
      { id: 'smiley-angry', group: 'emotion', glyph: '😠', bg: '#FEE2E2', fg: '#B91C1C' },
    ],
  },
  {
    key: 'symbol',
    items: [
      { id: 'symbol-right', group: 'symbol', glyph: '✓', bg: '#00B42A', fg: '#FFFFFF' },
      { id: 'symbol-wrong', group: 'symbol', glyph: '✕', bg: '#FFECE8', fg: '#F53F3F' },
      { id: 'symbol-exclam', group: 'symbol', glyph: '!', bg: '#F59E0B', fg: '#FFFFFF' },
      { id: 'symbol-question', group: 'symbol', glyph: '?', bg: '#3B82F6', fg: '#FFFFFF' },
      { id: 'other-lightbulb', group: 'symbol', glyph: '💡', bg: '#FEF3C7', fg: '#D97706' },
      { id: 'sym-bolt', group: 'symbol', glyph: '⚡', bg: '#EDE9FE', fg: '#7C3AED' },
      { id: 'sym-fire', group: 'symbol', glyph: '🔥', bg: '#FFECE8', fg: '#FA4B42' },
      { id: 'other-lock', group: 'symbol', glyph: '🔒', bg: '#F2F3F5', fg: '#4E5969' },
      { id: 'symbol-pin', group: 'symbol', glyph: '📌', bg: '#FFF7E8', fg: '#FA541C' },
      { id: 'other-clock', group: 'symbol', glyph: '⏰', bg: '#ECFEFF', fg: '#0891B2' },
      { id: 'symbol-no-entry', group: 'symbol', glyph: '🚫', bg: '#FEE2E2', fg: '#DC2626' },
      { id: 'symbol-plus', group: 'symbol', glyph: '＋', bg: '#E8F3FF', fg: '#165DFF' },
      { id: 'symbol-minus', group: 'symbol', glyph: '－', bg: '#F2F3F5', fg: '#4E5969' },
      { id: 'symbol-info', group: 'symbol', glyph: 'ℹ', bg: '#E8F3FF', fg: '#1D4ED8' },
    ],
  },
]

// 官方 SDK marker.ts 全表补齐（1205/7.md G5 复审）：对照官方常量表（158 个编号），目录此前缺 90 个——
// 正版文件里用了这些编号的标记打开即整枚消失（c_simbol-* 族另有渲染别名，见 MARKER_OFFICIAL_RENDER_ALIASES）。
// SDK 只给资源文件名、不带图形资源，这里统一走字形兜底；半星给了矢量路径。
const mk = (group: MarkerDef['group'], rows: Array<[id: string, glyph: string, bg: string, fg: string]>): MarkerDef[] =>
  rows.map(([id, glyph, bg, fg]) => ({ id, group, glyph, bg, fg }))

const OFFICIAL_MARKER_GROUPS: Array<{ key: MarkerDef['group']; items: MarkerDef[] }> = [
  {
    key: 'flag',
    items: mk('flag', [
      ['flag-dark-blue', '⚑', '#DCE7FF', '#1D4ED8'],
      ['flag-dark-gray', '⚑', '#E5E7EB', '#374151'],
    ]),
  },
  {
    key: 'star',
    items: mk('star', [
      ['star-orange', '★', '#FFF7E8', '#F97316'],
      ['star-gray', '★', '#F2F3F5', '#6B7280'],
      ['star-dark-blue', '★', '#DCE7FF', '#1E3A8A'],
      ['star-dark-gray', '★', '#E5E7EB', '#1F2937'],
      ['star-dark-green', '★', '#DCFCE7', '#166534'],
      ['half-star-red', '⯨', '#FFECE8', '#F53F3F'],
      ['half-star-orange', '⯨', '#FFF7E8', '#F97316'],
      ['half-star-yellow', '⯨', '#FEFFE8', '#D48806'],
      ['half-star-green', '⯨', '#E8FFEA', '#00B42A'],
      ['half-star-blue', '⯨', '#E8F3FF', '#165DFF'],
      ['half-star-purple', '⯨', '#F3E8FF', '#9333EA'],
      ['half-star-gray', '⯨', '#F2F3F5', '#6B7280'],
    ]),
  },
  {
    key: 'arrow',
    items: mk('arrow', [
      ['arrow-down-left', '↙', '#FFECE8', '#F53F3F'],
      ['arrow-left-right', '↔', '#F2F3F5', '#4E5969'],
      ['arrow-up-down', '↕', '#F2F3F5', '#4E5969'],
      ['arrow-up-left', '↖', '#E8F3FF', '#165DFF'],
    ]),
  },
  {
    key: 'emotion',
    items: mk('emotion', [['smiley-embarrass', '😳', '#FFEDD5', '#C2410C']]),
  },
  {
    key: 'people',
    items: mk('people', [
      ['people-red', '👤', '#FFECE8', '#F53F3F'],
      ['people-orange', '👤', '#FFF7E8', '#F97316'],
      ['people-yellow', '👤', '#FEFFE8', '#D48806'],
      ['people-green', '👤', '#E8FFEA', '#00B42A'],
      ['people-dark-green', '👤', '#DCFCE7', '#15803D'],
      ['people-blue', '👤', '#E8F3FF', '#165DFF'],
      ['people-dark-blue', '👤', '#DCE7FF', '#1E3A8A'],
      ['people-purple', '👤', '#F3E8FF', '#9333EA'],
      ['people-gray', '👤', '#F2F3F5', '#6B7280'],
      ['people-dark-gray', '👤', '#E5E7EB', '#1F2937'],
    ]),
  },
  {
    key: 'time',
    items: mk('time', [
      ['month-jan', '1', '#E8F3FF', '#165DFF'],
      ['month-feb', '2', '#E8F3FF', '#165DFF'],
      ['month-mar', '3', '#E8F3FF', '#165DFF'],
      ['month-apr', '4', '#E8F3FF', '#165DFF'],
      ['month-may', '5', '#E8F3FF', '#165DFF'],
      ['month-jun', '6', '#E8F3FF', '#165DFF'],
      ['month-jul', '7', '#E8F3FF', '#165DFF'],
      ['month-aug', '8', '#E8F3FF', '#165DFF'],
      ['month-sep', '9', '#E8F3FF', '#165DFF'],
      ['month-oct', '10', '#E8F3FF', '#165DFF'],
      ['month-nov', '11', '#E8F3FF', '#165DFF'],
      ['month-dec', '12', '#E8F3FF', '#165DFF'],
      ['week-mon', '一', '#F5E8FF', '#722ED1'],
      ['week-tue', '二', '#F5E8FF', '#722ED1'],
      ['week-wed', '三', '#F5E8FF', '#722ED1'],
      ['week-thu', '四', '#F5E8FF', '#722ED1'],
      ['week-fri', '五', '#F5E8FF', '#722ED1'],
      ['week-sat', '六', '#F5E8FF', '#722ED1'],
      ['week-sun', '日', '#F5E8FF', '#722ED1'],
    ]),
  },
  {
    key: 'symbol',
    items: mk('symbol', [
      ['other-bomb', '💣', '#FFECE8', '#F53F3F'],
      ['other-businesscard', '📇', '#F2F3F5', '#4E5969'],
      ['other-calendar', '📅', '#E8F3FF', '#165DFF'],
      ['other-chat', '💬', '#E8F3FF', '#165DFF'],
      ['other-coffee-cup', '☕', '#FFF7E8', '#D48806'],
      ['other-email', '✉', '#E8F3FF', '#165DFF'],
      ['other-exclam', '❗', '#FFECE8', '#F53F3F'],
      ['other-fax', '📠', '#F2F3F5', '#4E5969'],
      ['other-no', '⊘', '#FFECE8', '#F53F3F'],
      ['other-note', '📝', '#FEF3C7', '#D97706'],
      ['other-people', '👥', '#E8F3FF', '#165DFF'],
      ['other-people2', '👪', '#E8F3FF', '#165DFF'],
      ['other-phone', '📞', '#E8F3FF', '#165DFF'],
      ['other-phone2', '📱', '#E8F3FF', '#165DFF'],
      ['other-question', '❓', '#FFF7E8', '#D48806'],
      ['other-social', '🌐', '#ECFEFF', '#0891B2'],
      ['other-unlock', '🔓', '#E8FFEA', '#00B42A'],
      ['other-yes', '✔', '#E8FFEA', '#00B42A'],
      ['c_symbol_apostrophe', '❜', '#F2F3F5', '#4E5969'],
      ['c_symbol_bar_chart', '📊', '#E8F3FF', '#165DFF'],
      ['c_symbol_broken_heart', '💔', '#FFECE8', '#F53F3F'],
      ['c_symbol_contact', '🤝', '#F3E8FF', '#9333EA'],
      ['c_symbol_dislike', '👎', '#FFECE8', '#F53F3F'],
      ['c_symbol_exercise', '🏃', '#E8FFEA', '#00B42A'],
      ['c_symbol_flight', '✈', '#E8F3FF', '#165DFF'],
      ['c_symbol_hourglass', '⌛', '#FFF7E8', '#D48806'],
      ['c_symbol_like', '👍', '#E8FFEA', '#00B42A'],
      ['c_symbol_line_graph', '📈', '#E8FFEA', '#00B42A'],
      ['c_symbol_lock', '🔒', '#F2F3F5', '#4E5969'],
      ['c_symbol_medals', '🏅', '#FEF3C7', '#D97706'],
      ['c_symbol_money', '💰', '#FEF3C7', '#D97706'],
      ['c_symbol_music', '🎵', '#F3E8FF', '#9333EA'],
      ['c_symbol_pen', '✒', '#F2F3F5', '#4E5969'],
      ['c_symbol_pie_chart', '◔', '#E8F3FF', '#165DFF'],
      ['c_symbol_quote', '❝', '#F2F3F5', '#4E5969'],
      ['c_symbol_shopping_cart', '🛒', '#FFF7E8', '#D48806'],
      ['c_symbol_telephone', '☎', '#E8F3FF', '#165DFF'],
      ['c_symbol_thermometer', '🌡', '#FFECE8', '#F53F3F'],
      ['symbol-attention', '⚠', '#FFF7E8', '#FF7D00'],
      ['symbol-code', '</>', '#F3E8FF', '#9333EA'],
      ['symbol-divide', '÷', '#F2F3F5', '#4E5969'],
      ['symbol-equality', '=', '#F2F3F5', '#4E5969'],
      ['symbol-image', '🖼', '#E8F3FF', '#165DFF'],
      ['symbol-pause', '❚❚', '#FFF7E8', '#FF7D00'],
    ]),
  },
]

for (const extra of OFFICIAL_MARKER_GROUPS) {
  const target = MARKER_GROUPS.find((g) => g.key === extra.key)
  if (target) target.items.push(...extra.items)
  else MARKER_GROUPS.push({ key: extra.key, items: extra.items })
}

export interface StickerDef {
  id: string
  category: 'business' | 'tech' | 'edu' | 'status'
  glyph: string
  bg: string
  /** 收割 10.md：24×24 矢量路径（XMindIcons 合并），画布/导出优先用 */
  svgPath?: string
  /** 矢量描边色 */
  accent?: string
}

export const STICKER_CATALOG: StickerDef[] = [
  { id: 'stk-target', category: 'business', glyph: '🎯', bg: '#FFE8E6' },
  { id: 'stk-trophy', category: 'business', glyph: '🏆', bg: '#FFF7D6' },
  { id: 'stk-rocket', category: 'business', glyph: '🚀', bg: '#E8F2FF' },
  { id: 'stk-chart', category: 'business', glyph: '📈', bg: '#E6F9EE' },
  { id: 'stk-money', category: 'business', glyph: '💰', bg: '#FFF5DB' },
  { id: 'stk-handshake', category: 'business', glyph: '🤝', bg: '#F3ECFF' },
  { id: 'stk-bulb', category: 'tech', glyph: '💡', bg: '#FFF9DB' },
  { id: 'stk-gear', category: 'tech', glyph: '⚙️', bg: '#EEF1F6' },
  { id: 'stk-shield', category: 'tech', glyph: '🛡️', bg: '#E8F4FF' },
  { id: 'stk-bug', category: 'tech', glyph: '🐞', bg: '#FFEAE8' },
  { id: 'stk-bolt', category: 'tech', glyph: '⚡', bg: '#FFF6D6' },
  { id: 'stk-ai', category: 'tech', glyph: '🤖', bg: '#EDE9FE' },
  { id: 'stk-book', category: 'edu', glyph: '📚', bg: '#E8F5E9' },
  { id: 'stk-grad', category: 'edu', glyph: '🎓', bg: '#E8EAF6' },
  { id: 'stk-memo', category: 'edu', glyph: '📝', bg: '#FFF8E1' },
  { id: 'stk-clock', category: 'status', glyph: '⏰', bg: '#FFEBEE' },
  { id: 'stk-check', category: 'status', glyph: '✅', bg: '#E8F8EE' },
  { id: 'stk-crown', category: 'status', glyph: '👑', bg: '#FFF4D4' },
]

// 收割 10.md：按 id 盖章矢量路径（glyph 保留兜底）
for (const g of MARKER_GROUPS) {
  for (const item of g.items) {
    const sp = MARKER_VECTOR_PATHS[item.id]
    if (sp) item.svgPath = sp
  }
}

const MARKER_MAP = new Map<string, MarkerDef>(
  MARKER_GROUPS.flatMap((g) => g.items.map((item) => [item.id, item] as const)),
)

// 收割 10.md：贴纸目录矢量合并——XMindIcons 24 枚 svgPath 按 id 覆盖/追加（emoji glyph 留兜底）
export const STICKER_CATALOG_MERGED: StickerDef[] = (() => {
  const byId = new Map<string, StickerDef>(STICKER_CATALOG.map((s) => [s.id, s]))
  for (const v of VECTOR_STICKER_SOURCE) {
    const base = byId.get(v.id)
    if (base) {
      byId.set(v.id, { ...base, svgPath: v.svgPath, accent: v.accent, bg: v.bg })
    } else {
      byId.set(v.id, { id: v.id, category: 'tech', glyph: '✦', bg: v.bg, svgPath: v.svgPath, accent: v.accent })
    }
  }
  return [...byId.values()]
})()

const STICKER_MAP = new Map<string, StickerDef>(STICKER_CATALOG_MERGED.map((s) => [s.id, s]))

/** 落盘用：旧编号换成现行（官方）编号；不认识的 id 原样保留 */
export function canonicalMarkerId(markerId: string): string {
  return MARKER_MAP.has(markerId) ? markerId : (MARKER_LEGACY_ALIASES[markerId] ?? markerId)
}

/** 两枚标记是否同一枚图形（官方并存拼写 c_simbol 与 symbol 两个族视为同枚；面板点选的取消判定用） */
export function sameMarkerId(a: string, b: string): boolean {
  if (a === b) return true
  return resolveMarkerRenderId(a) === resolveMarkerRenderId(b)
}

function resolveMarkerRenderId(markerId: string): string {
  return MARKER_OFFICIAL_RENDER_ALIASES[markerId] ?? MARKER_LEGACY_ALIASES[markerId] ?? markerId
}

export function findMarkerDef(markerId: string): MarkerDef | undefined {
  const direct = MARKER_MAP.get(markerId)
  if (direct) return direct
  const render = resolveMarkerRenderId(markerId)
  return render === markerId ? undefined : MARKER_MAP.get(render)
}

/** 目录里没有的标记编号的通用兜底（正版新版本 / 第三方工具写的编号）：编号带尾号就显示尾号，否则显示菱形 */
export function markerFallbackDef(markerId: string): MarkerDef {
  const tail = /(\d+)$/.exec(markerId)?.[1]
  return { id: markerId, group: 'symbol', glyph: tail ?? '◆', bg: '#F2F3F5', fg: '#4E5969' }
}

/**
 * 绘制用的标记定义：目录里的走目录（含官方并存拼写别名），目录外的走通用兜底——
 * 「认不出就不画」等于让标记整枚消失（1205/7.md G5）。面板高亮 / 去重判定仍用 findMarkerDef（兜底不算「同一枚」）。
 */
export function markerRenderDef(markerId: string): MarkerDef {
  return findMarkerDef(markerId) ?? markerFallbackDef(markerId)
}
export function findStickerDef(stickerId?: string): StickerDef | undefined {
  return stickerId ? STICKER_MAP.get(stickerId) : undefined
}

export const DEFAULT_SHEET_CONFIG: ChamindSheetConfig = {
  skeletonId: 'sk-mm-classic',
  themeId: 'xmind-classic',
  variation: 'vivid-light',
  coloredBranch: true,
  canvasBg: '#FFFFFF',
  branchLineStyle: 'curve',
  lineTapering: true,
  showGrid: false,
  handDrawn: false,
  autoBalance: true,
  showLegend: false,
  boundaryShape: 'roundedRect',
  spacingDensity: 'normal',
  summaryShape: 'curly',
  pitch: { theme: 'cinema-dark', aspect: '16:9', transition: 'zoom', autoRevealBullets: true },
}

// 标准主题规格（正版 theme 块）按 **theme 块对象** 缓存，命中时再校验 styles / style 两个依赖对象的身份。
// 不能按「表对象」缓存：mutateSheet 的配方会对草稿先读一次（getSheetConfig / usesStandardTheme），再往同一个草稿对象上
// 写 chamindConfig——这个草稿随后原样成为状态，草稿期得出的「这是标准主题」就跟进了已提交的表上
// （R48x 真机抓到：标准文件点骨架卡，配色不切；撤销回去又「恢复」，再点一次才生效）。
// 口径：缓存键 = 结论所依赖的对象本身；这些对象（chamindConfig / theme / styles / style）只整体替换、不原地改。
const standardThemeCache = new WeakMap<object, { styles: unknown; style: unknown; spec: StandardThemeSpec | null }>()

export function standardThemeOf(sheet: XMindSheet): StandardThemeSpec | null {
  // 是否显式选用 chaMind 主题：只看表上实际存的 chamindConfig，每次现看、不进缓存
  const own = (sheet as SheetWithExtras).chamindConfig
  if (own && typeof own.themeId === 'string') return null
  const extras = sheet as { theme?: unknown; styles?: unknown; style?: unknown }
  const theme = extras.theme
  if (typeof theme !== 'object' || theme === null) return null
  const hit = standardThemeCache.get(theme)
  if (hit && hit.styles === extras.styles && hit.style === extras.style) return hit.spec
  const spec = parseStandardTheme(sheet)
  standardThemeCache.set(theme, { styles: extras.styles, style: extras.style, spec })
  return spec
}

export function getSheetConfig(sheet: XMindSheet): ChamindSheetConfig {
  const s = sheet as SheetWithExtras
  const own = s.chamindConfig
  if (own && typeof own.themeId === 'string') return { ...DEFAULT_SHEET_CONFIG, ...own }
  // 标准文件（没显式选用 chaMind 主题）：theme 块说了锥形开关与画布底色——只做推导默认；
  // 表上已有的局部设置（标签色 / 演说配置 / 联系线手柄 / 用户在检查器里改过的开关）盖在推导值之上。
  // 推导值绝不写回 chamindConfig：一旦落盘就等于把文件改判成自有主题协议（1205/7.md 复审抓到的自伤）
  const std = standardThemeOf(sheet)
  if (std) {
    return {
      ...DEFAULT_SHEET_CONFIG,
      lineTapering: std.lineTapered,
      ...(std.canvasBg ? { canvasBg: std.canvasBg } : {}),
      ...(own ?? {}),
    }
  }
  return { ...DEFAULT_SHEET_CONFIG, ...(own ?? {}) }
}

/**
 * 搜索命中：标题 / 标签 / 标记（标记按编号与名称都认，输入「优先级」「priority」「红旗」都能筛出来）。
 * 画布暗化用它——此前只认标题，按标记或标签筛选这个正版常见用法直接失效。
 */
export function topicMatchesQuery(topic: XMindTopic, q: string): boolean {
  if (q === '') return true
  if ((topic.title ?? '').toLowerCase().includes(q)) return true
  if ((topic.labels ?? []).some((l) => typeof l === 'string' && l.toLowerCase().includes(q))) return true
  return (topic.markers ?? []).some((m) => {
    const id = (m.markerId ?? '').toLowerCase()
    if (id.includes(q)) return true
    const def = findMarkerDef(m.markerId)
    return Boolean(def && (markerLabel(def.id).toLowerCase().includes(q) || def.id.toLowerCase().includes(q)))
  })
}

/** 表是否走标准主题（文件自带 theme 块、且没显式选用 chaMind 主题） */
export function usesStandardTheme(sheet: XMindSheet): boolean {
  return standardThemeOf(sheet) !== null
}

/** 表上实际存下来的 chaMind 主题编号（标准文件没有——检查器的主题卡不该亮在任何一张上） */
export function storedThemeId(sheet: XMindSheet): string | undefined {
  const own = (sheet as SheetWithExtras).chamindConfig
  return own && typeof own.themeId === 'string' ? own.themeId : undefined
}

const HEX6 = /^#[0-9a-fA-F]{6}$/

/** 字体栈里第一个具体字体名（正版只认一个字体名；系统占位与通用族跳过） */
function firstConcreteFamily(stack: string | undefined): string | undefined {
  if (!stack) return undefined
  for (const raw of stack.split(',')) {
    const name = raw.trim().replace(/^["']|["']$/g, '')
    if (name && !name.startsWith('-') && !/^(system-ui|ui-|sans-serif|serif|monospace|cursive|fantasy|inherit)$/i.test(name)) return name
  }
  return undefined
}

/**
 * 正版的 `titleUnedited: true` 表示标题是软件按界面语言填的默认文案。标题为空的主题按层级回填本地化默认文案
 * （1205/7.md D4）：只动「空标题 + titleUnedited」的主题，有标题的一律不碰（真实样本里标题恒有值）。
 * 返回新数组，不改入参；没有需要回填的表原对象返回。
 */
export function localizeUntouchedTitles(
  sheets: XMindSheet[],
  names: { central: string; main: (index: number) => string; sub: (index: number) => string; floating: string },
): XMindSheet[] {
  const blank = (t: XMindTopic): boolean => t.titleUnedited === true && (typeof t.title !== 'string' || t.title.trim() === '')
  const hasBlank = (t: XMindTopic): boolean => {
    if (blank(t)) return true
    for (const list of ['attached', 'detached', 'summary', 'callout'] as const) {
      for (const c of t.children?.[list] ?? []) if (hasBlank(c)) return true
    }
    return false
  }
  return sheets.map((sheet) => {
    if (!hasBlank(sheet.rootTopic)) return sheet
    const out = structuredClone(sheet)
    const fill = (t: XMindTopic, title: string): void => {
      if (blank(t)) {
        t.title = title
        delete t.titleUnedited
      }
    }
    const walk = (t: XMindTopic, level: number): void => {
      ;(t.children?.attached ?? []).forEach((c, i) => {
        fill(c, level === 0 ? names.main(i + 1) : names.sub(i + 1))
        walk(c, level + 1)
      })
      for (const c of t.children?.detached ?? []) {
        fill(c, names.floating)
        walk(c, 1)
      }
      for (const c of t.children?.summary ?? []) {
        fill(c, names.sub(1))
        walk(c, Math.max(2, level + 2))
      }
    }
    fill(out.rootTopic, names.central)
    walk(out.rootTopic, 0)
    return out
  })
}

/**
 * 往表上写骨架配置（结构下拉联动 / 骨架卡 / AI 工具共用一处口径）。
 * - 表上已显式选用 chaMind 主题，或调用方明确要整套换皮（点骨架卡）：骨架的三级形状 / 线型 / 锥形 / 手绘一并写入。
 *   铺底用默认值 + 表上实际存下的设置，不取 getSheetConfig——后者在标准文件上还掺着从文件 theme 块推导出的画布底色 /
 *   锥形，那是文件自带主题的值，显式换皮时不该跟着走（标准文件此时切到默认的 chaMind 主题）。
 * - 标准文件（自带 theme 块）+ 只是换了结构：只记骨架编号。配色 / 字号 / 线型 / 锥形仍由文件的 theme 块说了算——
 *   正版里结构与主题是两回事（R48x 真机抓到：换一次结构，整图换成默认配色）。
 */
export function skeletonConfigPatch(sheet: XMindSheet, sk: SkeletonPreset, opts: { switchTheme?: boolean } = {}): Partial<ChamindSheetConfig> {
  const stored = ((sheet as SheetWithExtras).chamindConfig ?? {}) as Partial<ChamindSheetConfig>
  if (opts.switchTheme || !usesStandardTheme(sheet)) {
    return { ...DEFAULT_SHEET_CONFIG, ...stored, skeletonId: sk.id, branchLineStyle: sk.branchStyle, lineTapering: sk.lineTapering, handDrawn: Boolean(sk.handDrawn) }
  }
  return { ...stored, skeletonId: sk.id }
}

/** 官方有对应类名的形状才回写（胶囊 / 云朵 / 盾形等正版没有对应物） */
const PROJECTABLE_SHAPES = new Set(['roundedRect', 'rect', 'ellipse', 'underline', 'diamond', 'parallelogram'])

/**
 * 落盘用的表级主题规格（1205/7.md 根因 8 / G11）：把这张表实际生效的外观翻成标准 theme 块的角色属性，
 * 交给核心包 projectStandardTheme 写进 sheet.theme——正版 XMind 打开 chaMind 存的文件时，配色 / 字号 / 线型
 * 至少是一致的（此前 chaMind 存的文件根本没有 theme 块，正版一律套自己的默认主题）。
 * - 显式选用 chaMind 主题的表：整套推导（中心 / 一级 / 子级 / 自由 / 概要 + 画布底色 + 彩虹色板）；
 * - 标准文件（自带 theme 块）：只回写用户在 chaMind 里改过的表级设置，角色属性是正版写的、原样保留。
 * 近似之处：淡底填充（tinted 变体）正版没有对应属性，写成无底 + 分支色描边；主题级样式是逐主题 styles[] 投影
 * （compat.ts），不在这里。
 */
export function buildThemeProjection(sheet: XMindSheet): ThemeProjectionSpec | null {
  const stored = ((sheet as SheetWithExtras).chamindConfig ?? {}) as Partial<ChamindSheetConfig>
  if (usesStandardTheme(sheet)) {
    const spec: ThemeProjectionSpec = {}
    if (typeof stored.canvasBg === 'string' && HEX6.test(stored.canvasBg)) spec.canvasBg = stored.canvasBg
    if (typeof stored.lineTapering === 'boolean') spec.lineTapered = stored.lineTapering
    return Object.keys(spec).length > 0 ? spec : null
  }
  if (typeof stored.themeId !== 'string') return null

  const cfg = getSheetConfig(sheet)
  const scheme = resolveSmartScheme(cfg.themeId, cfg.variation, cfg.customPalette)
  const probeTopic = (level: number): XMindTopic => ({ id: `__theme_probe_${level}__`, title: 'x' })
  const probe = (level: number, detached = false, summary = false): ResolvedTopicVisual =>
    resolveTopicVisual(probeTopic(level), level, 0, sheet, detached, summary)
  const central = probe(0)
  const main = probe(1)
  const sub = probe(2)
  const floating = probe(1, true)
  const summary = probe(2, false, true)
  const lineOf = (childLevel: number): { lineClass?: string; lineWidth?: number } => {
    const l = resolveBranchLineStyle(probeTopic(childLevel - 1), probeTopic(childLevel), childLevel, 0, sheet)
    return l.lineStyle === 'bSpline' || l.lineStyle === 'arc' ? { lineWidth: l.width } : { lineClass: l.lineStyle, lineWidth: l.width }
  }
  const role = (v: ResolvedTopicVisual, line?: { lineClass?: string; lineWidth?: number }, over: Partial<ThemeProjectionRole> = {}): ThemeProjectionRole => {
    const underline = v.shape === 'underline'
    return {
      fill: v.fill,
      textColor: v.textColor,
      fontSize: v.fontSize,
      fontWeight: v.fontWeight,
      fontFamily: firstConcreteFamily(v.fontFamily),
      textAlign: v.textAlign,
      shape: PROJECTABLE_SHAPES.has(v.shape) ? v.shape : undefined,
      // 边框色 = 分支色：写 inherited 让正版按各分支自己的色取
      borderStyle: v.borderStyle === 'none' ? (underline ? 'solid' : 'none') : v.borderStyle,
      borderWidth: underline ? 2 : v.borderWidth,
      borderColor: underline || v.borderStyle !== 'none' ? 'inherited' : undefined,
      lineClass: line?.lineClass,
      lineWidth: line?.lineWidth,
      ...over,
    }
  }
  const transparent = (fill: string): boolean => fill === 'transparent' || fill === 'none'
  // 一级分支：实心 + 彩虹分支 → inherited（正版按色板逐分支取色，文字色自动反差）；
  // 淡底变体（带 alpha 的 8 位 hex）正版没有对应属性 → 无底 + 分支色描边
  const mainRainbow = cfg.coloredBranch && scheme.mainFillMode === 'solid'
  const mainRole = role(main, lineOf(2), {})
  if (mainRainbow) {
    mainRole.fill = 'inherited'
    mainRole.textColor = 'inherited'
  } else if (!transparent(main.fill) && !HEX6.test(main.fill)) {
    mainRole.fill = 'none'
    mainRole.borderStyle = 'solid'
    mainRole.borderWidth = 1.5
    mainRole.borderColor = 'inherited'
  }
  return {
    canvasBg: cfg.canvasBg,
    multiLineColors: cfg.coloredBranch ? [...scheme.branches] : [scheme.branches[0]!],
    lineTapered: cfg.lineTapering,
    roles: {
      centralTopic: role(central, lineOf(1)),
      mainTopic: mainRole,
      subTopic: role(sub, lineOf(3)),
      floatingTopic: { fill: floating.fill, textColor: floating.textColor, fontSize: floating.fontSize, fontWeight: floating.fontWeight, fontFamily: firstConcreteFamily(floating.fontFamily) },
      summaryTopic: { fill: transparent(summary.fill) ? 'none' : summary.fill, textColor: summary.textColor, borderStyle: summary.borderStyle, borderWidth: summary.borderWidth, borderColor: summary.borderColor },
    },
  }
}

/** 主题在标准级联里的角色（游离/概要优先于层级判断） */
function standardRoleOf(level: number, isDetached: boolean, isSummary: boolean): 'centralTopic' | 'mainTopic' | 'subTopic' | 'floatingTopic' | 'summaryTopic' {
  if (isDetached) return 'floatingTopic'
  if (isSummary) return 'summaryTopic'
  if (level === 0) return 'centralTopic'
  return level === 1 ? 'mainTopic' : 'subTopic'
}

/** 主题自带的标准样式（styleId 引用的表级条目 + 内联 style.properties，官方级联里最具体的一层） */
function standardInlineOf(sheet: XMindSheet, topic: XMindTopic): Record<string, string> | null {
  return topicStandardStyle(sheet, topic)
}

/** 语义快捷样式（正版 topic.class 引用 important/minor/expired 角色） */
function standardSemanticOf(topic: XMindTopic): 'importantTopic' | 'minorTopic' | 'expiredTopic' | undefined {
  const c = (topic as { class?: unknown }).class
  return c === 'importantTopic' || c === 'minorTopic' || c === 'expiredTopic' ? c : undefined
}

export function getTopicExtras(topic: XMindTopic): TopicExtras {
  return topic as unknown as TopicExtras
}

/**
 * 主题上的公式（LaTeX 源串）。chaMind 自己存 `topic.formula`；正版把公式放在主题扩展里，但扩展的 provider 键名
 * 没有一手依据（SDK 模型 / 真实样本 / 开源解析器里都没有）——按「provider 含 formula / equation / latex / math、
 * content 是字符串或带 latex / content / text 字段的对象」宽容读取：命中就显示 ƒx 徽标，不命中不影响任何东西。
 * 扩展本身 passthrough，保存时原样写回。
 */
export function formulaOf(topic: XMindTopic): string | undefined {
  const own = (topic as { formula?: unknown }).formula
  if (typeof own === 'string' && own.trim() !== '') return own
  for (const ext of topic.extensions ?? []) {
    if (!/formula|equation|latex|math/i.test(ext.provider ?? '')) continue
    const c = ext.content
    const text =
      typeof c === 'string'
        ? c
        : c && typeof c === 'object'
          ? (['latex', 'formula', 'content', 'text', 'source', 'value'] as const).map((k) => (c as Record<string, unknown>)[k]).find((v) => typeof v === 'string')
          : undefined
    if (typeof text === 'string' && text.trim() !== '') return text
  }
  return undefined
}

/**
 * 主题的气泡标注文本。正版的真实形态是挂在被标注主题上的 `children.callout` 子主题（取第一个的标题）；
 * chaMind 早期的自有字段 `calloutText` 仍可读，新建 / 编辑一律写真实形态。
 */
export function calloutTextOf(topic: XMindTopic): string {
  const first = topic.children?.callout?.[0]
  if (first && typeof first.title === 'string' && first.title.trim() !== '') return first.title
  const legacy = (topic as { calloutText?: unknown }).calloutText
  return typeof legacy === 'string' ? legacy : ''
}

/** 写入气泡标注（真实形态）：空串 = 删除 */
export function setCalloutText(topic: XMindTopic, text: string, makeId: (prefix: string) => string): void {
  const t = topic as XMindTopic & { calloutText?: unknown }
  delete t.calloutText
  const value = text.trim()
  const list = t.children?.callout
  if (value === '') {
    if (list && list.length > 0) {
      const rest = list.slice(1)
      if (rest.length > 0) t.children!.callout = rest
      else delete t.children!.callout
    }
    return
  }
  const next: XMindTopic = { id: makeId('callout'), class: 'topic', title: value }
  t.children ??= {}
  t.children.callout = [next, ...(list ?? []).slice(1)]
}

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

/** 自有主题下标注气泡（黄色便签）的配色与字号；标准文件取 theme.calloutTopic 角色（见 resolveCalloutVisual） */
export const CALLOUT_FILL = '#FEF3C7'
export const CALLOUT_STROKE = '#F59E0B'
export const CALLOUT_TEXT = '#92400E'
export const CALLOUT_FONT_SIZE = 11.5

export interface CalloutVisual {
  fill: string
  /** 描边色；null = 不描 */
  stroke: string | null
  textColor: string
  fontSize: number
  fontWeight: 400 | 500 | 600 | 700
  fontFamily: string
}

/**
 * 标注气泡的外观：标准文件取 theme.calloutTopic 角色（真实文件：#000229 实底 + 自动文字色、14pt），
 * 自有主题沿用黄色便签。气泡挂在被标注主题上方，所以字号跟随 calloutTopic 角色、不随主题层级。
 */
export function resolveCalloutVisual(sheet: XMindSheet, ownerLevel: number, branchIndex: number): CalloutVisual {
  const std = standardThemeOf(sheet)
  if (std) {
    const v = resolveStandardVisual(std, { role: 'calloutTopic', level: Math.max(1, ownerLevel + 1), branchIndex })
    return {
      // 角色没给底色（官方 business 之外的常见写法）时用自由主题的浅灰，别画成透明气泡
      fill: v.fill === 'transparent' ? '#EEEBEE' : v.fill,
      stroke: v.borderStyle === 'none' ? null : v.borderColor ?? v.branchBase,
      textColor: v.textColor,
      fontSize: v.fontSize,
      fontWeight: v.fontWeight,
      fontFamily: v.fontFamily ?? FONT_FAMILY,
    }
  }
  return { fill: CALLOUT_FILL, stroke: CALLOUT_STROKE, textColor: CALLOUT_TEXT, fontSize: CALLOUT_FONT_SIZE, fontWeight: 500, fontFamily: FONT_FAMILY }
}

/** 气泡盒子：单行文字宽 + 左右各 12px；高 = 行高 + 上下各 7px（尾巴在盒子底部另占 8px，不占文字区） */
export function calloutBubbleBox(text: string, cv: Pick<CalloutVisual, 'fontSize' | 'fontWeight' | 'fontFamily'>): { w: number; h: number } {
  const line = text.replace(/\s*\n\s*/g, ' ').trim()
  const w = Math.max(96, Math.min(260, Math.round(textWidth(line || ' ', cv.fontSize, cv.fontWeight, cv.fontFamily)) + 24))
  return { w, h: Math.round(cv.fontSize * 1.4) + 14 }
}

export function levelStyle(level: number): {
  fontSize: number
  fontWeight: 400 | 500 | 600 | 700
  paddingX: number
  paddingY: number
  radius: number
} {
  if (level === 0) return { fontSize: 22, fontWeight: 600, paddingX: 28, paddingY: 14, radius: 8 }
  if (level === 1) return { fontSize: 16, fontWeight: 500, paddingX: 18, paddingY: 10, radius: 6 }
  return { fontSize: 13, fontWeight: 400, paddingX: 10, paddingY: 6, radius: 4 }
}

/**
 * Exact geometric expansion so non-rectangular shapes (diamond, ellipse, hexagon, cloud, callout)
 * NEVER clip or occlude inner text/badges.
 */
export function expandBoxForShape(shape: TopicShape, innerW: number, innerH: number): {
  w: number
  h: number
  bodyOffsetY: number
} {
  switch (shape) {
    case 'diamond':
      return { w: Math.round(innerW * 1.78 + 22), h: Math.round(innerH * 1.72 + 14), bodyOffsetY: 0 }
    case 'ellipse':
      return { w: Math.round(innerW * 1.38 + 14), h: Math.round(innerH * 1.36 + 10), bodyOffsetY: 0 }
    case 'circle': {
      const d = Math.round(Math.hypot(innerW, innerH) + 14)
      return { w: d, h: d, bodyOffsetY: 0 }
    }
    case 'capsule':
      return { w: Math.round(innerW + innerH * 0.42), h: innerH, bodyOffsetY: 0 }
    case 'parallelogram':
    case 'trapezoid':
    case 'hexagon':
    case 'octagon':
      return { w: innerW + 24, h: innerH + 4, bodyOffsetY: 0 }
    case 'shield':
    case 'arrowRight':
    case 'arrowLeft':
      return { w: innerW + 28, h: innerH + 4, bodyOffsetY: 0 }
    case 'cloud':
      return { w: Math.round(innerW * 1.26 + 20), h: Math.round(innerH * 1.28 + 12), bodyOffsetY: 0 }
    case 'callout':
      return { w: innerW + 8, h: innerH + 9, bodyOffsetY: -4.5 }
    default:
      return { w: innerW, h: innerH, bodyOffsetY: 0 }
  }
}

export interface ResolvedTopicVisual {
  shape: TopicShape
  fill: string
  textColor: string
  borderColor: string
  borderStyle: BorderLineStyle
  borderWidth: number
  branchColor: string
  branchLineStyle: BranchLineStyle
  fontSize: number
  fontWeight: 400 | 500 | 600 | 700
  fontFamily: string
  italic: boolean
  underlineText: boolean
  strikethrough: boolean
  textAlign: 'left' | 'center' | 'right'
  radius: number
  /** 盒子的内容内边距（测量与绘制同源）：标准文件按角色标定，自有主题沿用 levelStyle */
  padX: number
  padY: number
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
  const skel = ALL_SKELETONS.find((k) => k.id === cfg.skeletonId) ?? ALL_SKELETONS[0]!
  const scheme = resolveSmartScheme(cfg.themeId, cfg.variation, cfg.customPalette)
  const ls = levelStyle(level)
  const ext = getTopicExtras(topic)
  const cs = ext.chamindStyle ?? {}

  // 标准主题级联（正版 theme 块）：有它就整套替代骨架/配色推导的默认值（chamindStyle 仍逐字段最优先）
  const std = standardThemeOf(sheet)
  let stdV: StandardVisual | null = null
  if (std) {
    stdV = resolveStandardVisual(std, {
      role: standardRoleOf(level, isDetached, isSummary),
      level,
      branchIndex,
      inline: standardInlineOf(sheet, topic),
      semantic: standardSemanticOf(topic),
    })
  }

  const paletteColor = cfg.coloredBranch
    ? scheme.branches[Math.max(0, branchIndex) % scheme.branches.length]!
    : scheme.branches[0]!

  const branchColor =
    cs.branchColor ?? (stdV ? stdV.branchBase : level === 0 ? scheme.rootFill : isSummary ? '#7C3AED' : paletteColor)
  const skelDefaultShape: TopicShape = stdV
    ? stdV.shape
    : level === 0
      ? skel.rootShape
      : isDetached || isSummary
        ? 'roundedRect'
        : level === 1
          ? skel.mainShape
          : skel.subShape

  const shape = cs.shape ?? skelDefaultShape

  let defaultFill: string
  let defaultText: string
  let defaultBorderStyle: BorderLineStyle = 'none'
  let defaultBorderWidth = 0

  // 无框类形状（下划线/无框/双侧括框）不分级、不分游离与概要：一律透明底 + 正文色。
  // 1205/2.md 真机缺陷：方括根「学术方括树图」「手绘板书括号」此前走了 level 0 分支，
  // 白字压在透明底上整块不可见
  const ink = scheme.tone === 'dark' ? '#F3F4F6' : '#1D2129'
  if (stdV) {
    // 标准文件：填充 / 文字 / 边框全部来自 theme 块级联（含子主题 20% 淡底与加深的分支色文字）
    defaultFill = stdV.fill
    defaultText = stdV.textColor
    defaultBorderStyle = stdV.borderStyle === 'dash' ? 'dashed' : stdV.borderStyle === 'dot' ? 'dotted' : stdV.borderStyle
    defaultBorderWidth = stdV.borderWidth
  } else if (shape === 'underline' || shape === 'none') {
    defaultFill = 'transparent'
    defaultText = ink
  } else if (shape === 'bracketBox') {
    defaultFill = 'transparent'
    // 括框根用主题主色当标题色，与括线同色成组
    defaultText = level === 0 ? branchColor : ink
    defaultBorderStyle = 'solid'
    defaultBorderWidth = level === 0 ? 2 : 1.6
  } else if (level === 0) {
    defaultFill = scheme.rootFill
    defaultText = scheme.rootText
  } else if (isDetached) {
    // 1205/3.md 二遍收割：亮色画布下游离主题默认是近黑块 #334155（双击空白新建一个就是一块黑），
    // 「到处看到的黑色」的又一来源。改为浅灰底 + 描边、墨色字，与二级主题同族；暗色下仍深底浅字
    defaultFill = scheme.tone === 'dark' ? '#272A34' : '#F2F4F7'
    defaultText = scheme.tone === 'dark' ? '#F3F4F6' : ink
    defaultBorderStyle = 'solid'
    defaultBorderWidth = 1.4
  } else if (isSummary) {
    defaultFill = hexWithAlpha(branchColor, '1A')
    defaultText = scheme.tone === 'dark' ? '#E9D5FF' : '#5B21B6'
    defaultBorderStyle = 'solid'
    defaultBorderWidth = 1.5
  } else if (level === 1) {
    if (scheme.mainFillMode === 'solid') {
      defaultFill = branchColor
      defaultText = isHexDark(branchColor) ? '#FFFFFF' : '#111827'
    } else if (scheme.mainFillMode === 'tinted') {
      defaultFill = hexWithAlpha(branchColor, scheme.tone === 'dark' ? '33' : '1E')
      defaultText = scheme.mainText
      defaultBorderStyle = 'solid'
      defaultBorderWidth = 1.5
    } else {
      defaultFill = scheme.tone === 'dark' ? '#1E2028' : '#FFFFFF'
      defaultText = scheme.mainText
      defaultBorderStyle = 'solid'
      defaultBorderWidth = 1.6
    }
  } else {
    defaultFill = scheme.tone === 'dark' ? '#1F222B' : '#FFFFFF'
    defaultText = scheme.subText
    defaultBorderStyle = 'solid'
    defaultBorderWidth = 1.3
  }

  // 手绘骨架 = 纸面涂鸦：默认不填色，描边即分支色，文字用墨色。
  // 1205/2.md 真机缺陷：旧实现「淡彩底 + 斜线阴影」沿用实心填充的字色判断，
  // 分支 1/4 的白字压在淡底上读不出来
  if (!stdV && cfg.handDrawn && !cs.fill && defaultFill !== 'transparent') {
    defaultFill = 'transparent'
    defaultText = ink
    defaultBorderStyle = 'solid'
    defaultBorderWidth = level === 0 ? 2.2 : 1.7
  }

  const fill = cs.fill ?? defaultFill
  const textColor =
    cs.textColor ??
    (cs.fill && cs.fill !== 'transparent' ? (isHexDark(cs.fill) ? '#FFFFFF' : '#1D2129') : defaultText)
  const borderStyle = cs.borderStyle ?? defaultBorderStyle
  const borderWidth = borderStyle === 'none' ? 0 : (cs.borderWidth ?? Math.max(1.4, defaultBorderWidth))

  return {
    shape,
    fill,
    textColor,
    borderColor: cs.borderColor ?? stdV?.borderColor ?? branchColor,
    borderStyle,
    borderWidth,
    branchColor,
    branchLineStyle: cs.branchLineStyle ?? cfg.branchLineStyle ?? skel.branchStyle,
    fontSize: cs.fontSize ?? (stdV ? stdV.fontSize : ls.fontSize),
    fontWeight: cs.fontWeight ?? (stdV ? stdV.fontWeight : ls.fontWeight),
    fontFamily: cs.fontFamily ?? (stdV?.fontFamily ?? FONT_FAMILY),
    // 标准文件：主题块里的 fo:font-style / fo:text-decoration（官方 expiredTopic 就是斜体 + 删除线）
    italic: Boolean(cs.italic) || Boolean(stdV?.italic),
    underlineText: Boolean(cs.underlineText) || Boolean(stdV?.underline),
    // 完成态待办 = 标题逐行划删除线，与复选框呈现态同一口径（resolveTodoView）：有子待办时看汇总、
    // 不信任存储值——否则父任务自己勾了但子任务没做完时，框显示「部分完成」而文字已被划掉
    strikethrough: Boolean(cs.strikethrough) || Boolean(stdV?.lineThrough) || resolveTodoView(topic).state === 'checked',
    textAlign: cs.textAlign ?? (stdV ? stdV.textAlign : level >= 2 ? 'left' : 'center'),
    radius: shape === 'rect' ? 2 : stdV ? stdV.radius : ls.radius,
    padX: stdV ? stdV.padX : ls.paddingX,
    padY: stdV ? stdV.padY : ls.paddingY,
  }
}

/**
 * 「父 → 子」这条分支连线的样式（画布数据与 SVG 导出共用）。
 *
 * 颜色：子主题显式设置的 branchColor 优先（向后兼容逐节点上色），否则用父主题显式设置的
 * branchColor——XMind 的语义是「分支线颜色设在该分支的起点上」。此前只看子主题，给父主题改
 * 分支色毫无可见效果（真机实测）。都没有显式设置时按层级调色板（即子主题的默认 branchColor）。
 * 线宽 / 线型：同理，子 > 父 > 层级默认。
 */
export function resolveBranchLineStyle(
  parent: XMindTopic,
  child: XMindTopic,
  childLevel: number,
  childBranchIndex: number,
  sheet: XMindSheet,
  childDetached = false,
  childSummary = false,
): { color: string; width: number; lineStyle: BranchLineStyle } {
  const cv = resolveTopicVisual(child, childLevel, childBranchIndex, sheet, childDetached, childSummary)
  const pcs = getTopicExtras(parent).chamindStyle ?? {}
  const ccs = getTopicExtras(child).chamindStyle ?? {}
  // 标准文件：连线归属父节点（theme 块的 line-class / line-width 写在角色上：中心 curve、主题/子题 roundedElbow）。
  // 概要实体的父级在布局上深两级（parent.level + 2），回推时按此口径取父角色。
  let stdParent: StandardVisual | null = null
  const std = standardThemeOf(sheet)
  if (std) {
    const parentLevel = childSummary ? childLevel - 2 : childLevel - 1
    const parentRole = standardRoleOf(parentLevel, false, false)
    stdParent = resolveStandardVisual(std, { role: parentRole, level: parentLevel, branchIndex: childBranchIndex })
  }
  return {
    color: ccs.branchColor ?? pcs.branchColor ?? cv.branchColor,
    // 线宽梯度（收割 10.md）：主题覆盖 > 标准角色出线宽 > L1 粗 > 深层细
    width: ccs.branchWidth ?? pcs.branchWidth ?? (stdParent ? stdParent.outLineWidth : childLevel === 1 ? 2.4 : 1.8),
    lineStyle:
      ccs.branchLineStyle ??
      pcs.branchLineStyle ??
      (stdParent?.outLineClass as BranchLineStyle | null | undefined ?? cv.branchLineStyle),
  }
}

export function computeNumberingMap(root: XMindTopic): Map<string, string> {
  const map = new Map<string, string>()
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
  const walk = (parent: XMindTopic, inherited: NumberingMode, trail: number[]): void => {
    const mode = getTopicExtras(parent).chamindStyle?.numbering ?? inherited
    ;(parent.children?.attached ?? []).forEach((child, idx) => {
      const next = [...trail, idx + 1]
      if (mode === 'numeric') map.set(child.id, `${idx + 1}. `)
      else if (mode === 'decimal') map.set(child.id, `${next.join('.')} `)
      else if (mode === 'alpha') map.set(child.id, `${String.fromCharCode(65 + (idx % 26))}. `)
      else if (mode === 'roman') map.set(child.id, `${romans[idx % romans.length]}. `)
      walk(child, mode === 'decimal' ? 'decimal' : 'none', next)
    })
  }
  walk(root, 'none', [])
  return map
}

let measureCtx: CanvasRenderingContext2D | null = null
export function textWidth(text: string, fontSize: number, fontWeight: number, fontFamily = FONT_FAMILY): number {
  if (typeof document !== 'undefined' && !measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d')
  }
  if (!measureCtx) return text.length * fontSize * 0.9
  measureCtx.font = `${fontWeight} ${fontSize}px ${fontFamily}`
  // Add 3% safety margin for @antv/g CJK subpixel kerning so boxes NEVER clip last glyph
  return Math.ceil(measureCtx.measureText(text).width * 1.03)
}

const baselineCache = new Map<string, number>()
/** 「垂直居中」行的基线位置（相对行中线）：与画布 textBaseline='middle' 同口径（em 框中点）。
 *  SVG 导出自己算基线而不靠 dominant-baseline——嵌进 docs/PDF 的渲染器未必支持它（R48t） */
export function middleLineBaselineOffset(fontSize: number, fontFamily = FONT_FAMILY): number {
  const key = `${fontSize}|${fontFamily}`
  const hit = baselineCache.get(key)
  if (hit !== undefined) return hit
  let off = fontSize * 0.35
  if (typeof document !== 'undefined' && !measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d')
  }
  if (measureCtx) {
    measureCtx.font = `${fontSize}px ${fontFamily}`
    const box = measureCtx.measureText('中Ag')
    const ascent = box.fontBoundingBoxAscent || fontSize * 0.88
    const descent = box.fontBoundingBoxDescent || fontSize * 0.12
    off = (ascent - descent) / 2
  }
  baselineCache.set(key, off)
  return off
}

export function wrapLinesByWidth(
  rawText: string,
  maxTextW: number,
  fontSize: number,
  fontWeight: number,
  fontFamily = FONT_FAMILY,
): string[] {
  const paragraphs = (rawText || ' ').split('\n')
  if (maxTextW <= 0) return paragraphs
  const out: string[] = []
  for (const para of paragraphs) {
    if (!para || textWidth(para, fontSize, fontWeight, fontFamily) <= maxTextW) {
      out.push(para)
      continue
    }
    let cur = ''
    for (const ch of para) {
      const test = cur + ch
      if (cur && textWidth(test, fontSize, fontWeight, fontFamily) > maxTextW) {
        out.push(cur)
        cur = ch
      } else {
        cur = test
      }
    }
    if (cur) out.push(cur)
  }
  return out.length > 0 ? out : [' ']
}

export interface TopicBoxLayoutMetrics {
  w: number
  h: number
  leftSlotW: number
  rightSlotW: number
  /** 图片块高度（显示高 + 8px 下间距；无图 = 0） */
  imageH: number
  /** 图片显示宽度（无图 = 0） */
  imageW: number
  labelPillH: number
  lines: string[]
  lineHeight: number
  bodyOffsetY: number
  /** 绘制侧的内容内边距（与盒子测量同源） */
  padX: number
  padY: number
}

// ---- 待办汇总（1205/4-6.md #01）----
// 父主题下有子待办时自动显示完成度：子任务全部勾选 → 父任务勾选；部分完成 → 复选框里填扇形进度。

export interface TodoProgress {
  done: number
  total: number
}

export type TodoBoxState = 'none' | 'unchecked' | 'checked' | 'partial'

export interface TodoView {
  state: TodoBoxState
  /** 完成比例（0~1） */
  ratio: number
  done: number
  total: number
}

let todoProgressCache: { root: XMindTopic; map: Map<string, TodoProgress> } | null = null

/**
 * 每个含待办后代的主题 → { done, total }（每个启用了待办的后代计 1 个）。
 * 画布是按根主题对象缓存的：画布集每次变更都会 structuredClone 出新的根，身份即版本
 */
export function computeTodoProgressMap(root: XMindTopic): Map<string, TodoProgress> {
  if (todoProgressCache?.root === root) return todoProgressCache.map
  const map = new Map<string, TodoProgress>()
  const walk = (t: XMindTopic): TodoProgress => {
    let done = 0
    let total = 0
    // 概要主题及其子树算在所属分支里（与核心包 todoStatOfDescendants 同口径）
    for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
      const sub = walk(c)
      done += sub.done
      total += sub.total
      if (c.todo?.enabled) {
        total += 1
        if (c.todo.checked) done += 1
      }
    }
    if (total > 0) map.set(t.id, { done, total })
    return { done, total }
  }
  walk(root)
  todoProgressCache = { root, map }
  return map
}

// 呈现态按主题对象身份记忆：画布集每次变更都 structuredClone 出新对象，身份即版本。
// 没传 progress 的调用方（样式解析、内容布局）每个主题只走一次子树，不必每次重算
const todoViewCache = new WeakMap<XMindTopic, TodoView>()

/** 复选框呈现态。自身启用待办且有子待办时，完成态由子任务推导（不信任存储值） */
export function resolveTodoView(topic: XMindTopic, progress?: TodoProgress): TodoView {
  if (progress === undefined) {
    const cached = todoViewCache.get(topic)
    if (cached) return cached
  }
  const own = topic.todo?.enabled
  const prog = progress ?? computeTodoProgressMap(topic).get(topic.id)
  let view: TodoView
  if (prog && prog.total > 0) {
    const ratio = prog.done / prog.total
    const state: TodoBoxState = prog.done === 0 ? 'unchecked' : prog.done === prog.total ? 'checked' : 'partial'
    view = { state, ratio, done: prog.done, total: prog.total }
  } else if (!own) {
    view = { state: 'none', ratio: 0, done: 0, total: 0 }
  } else {
    const checked = Boolean(topic.todo?.checked)
    view = { state: checked ? 'checked' : 'unchecked', ratio: checked ? 1 : 0, done: checked ? 1 : 0, total: 1 }
  }
  if (progress === undefined) todoViewCache.set(topic, view)
  return view
}

// ---- 节点图片（1205/4-6.md #10）----
// 标准字段 topic.image = { src: 'xap:resources/<id>', width, height, align }，图片字节在归档成员 resources/<id>。
// 渲染前由 App 注入解析器（归档成员 → dataURL）；旧的非标准 imageDataUrl 通道仍可读。

export interface ResolvedImageSource {
  dataUrl: string
  width?: number
  height?: number
}

type ImageSourceResolver = (src: string) => ResolvedImageSource | undefined

let imageResolver: ImageSourceResolver | null = null

export function setImageSourceResolver(resolver: ImageSourceResolver | null): void {
  imageResolver = resolver
}

/** 归档成员名 ↔ 主题里的引用前缀（官方 SDK：resources/<topicId> ↔ xap:resources/<topicId>） */
export const IMAGE_SRC_PREFIX = 'xap:'
export const RESOURCE_DIR = 'resources/'

export function imageMemberName(src: string): string {
  return src.startsWith(IMAGE_SRC_PREFIX) ? src.slice(IMAGE_SRC_PREFIX.length) : src
}

export function imageSrcOfMember(member: string): string {
  return `${IMAGE_SRC_PREFIX}${member}`
}

export function resolveImageSource(src: string | undefined): ResolvedImageSource | undefined {
  if (!src) return undefined
  if (/^data:/.test(src)) return { dataUrl: src }
  return imageResolver?.(src)
}

/** 主题图片的显示尺寸（等比缩放到最宽 200 / 最高 140；fixedWidth 时收进框内）。无图返回 null */
function topicImageBox(
  topic: XMindTopic,
  ext: TopicExtras,
  fixedWidth: number | undefined,
): { w: number; h: number; dataUrl: string } | null {
  const std = topic.image
  const legacyUrl = ext.imageDataUrl
  if (!std?.src && !legacyUrl) return null
  const resolved = std?.src ? resolveImageSource(std.src) : undefined
  const dataUrl = resolved?.dataUrl ?? legacyUrl
  if (!dataUrl) return null
  const naturalW = (std?.width ?? resolved?.width ?? ext.imageWidth ?? 148) || 148
  const naturalH = (std?.height ?? resolved?.height ?? Math.round(naturalW * 0.66)) || Math.round(naturalW * 0.66)
  const maxW = fixedWidth && fixedWidth >= 72 ? Math.max(60, fixedWidth - 24) : 200
  const scale = Math.min(1, maxW / naturalW, 140 / naturalH)
  return { w: Math.max(24, Math.round(naturalW * scale)), h: Math.max(16, Math.round(naturalH * scale)), dataUrl }
}

// 主题在表里的种类（游离 / 概要）：核心包的 Measure 只拿到 (topic, level)，认不出游离与概要实体——
// 而标准主题按角色给字号与内边距（自由主题 14px w500、子主题 14px w400）。按表缓存一张 id → 种类的表，
// 让测量与绘制走同一个角色（此前测量一律按 attached 取角色，画出来与量出来的不是同一套盒子）
const topicKindCache = new WeakMap<XMindSheet, Map<string, 'floating' | 'summary'>>()

function topicKindMap(sheet: XMindSheet): Map<string, 'floating' | 'summary'> {
  let map = topicKindCache.get(sheet)
  if (map) return map
  map = new Map()
  const walk = (t: XMindTopic): void => {
    for (const c of t.children?.detached ?? []) {
      map.set(c.id, 'floating')
      walk(c)
    }
    for (const c of t.children?.summary ?? []) {
      map.set(c.id, 'summary')
      walk(c)
    }
    for (const c of t.children?.attached ?? []) walk(c)
  }
  walk(sheet.rootTopic)
  topicKindCache.set(sheet, map)
  return map
}

export function computeTopicMetrics(
  topic: XMindTopic,
  level: number,
  sheet: XMindSheet,
  numberingMap?: Map<string, string>,
): TopicBoxLayoutMetrics {
  // 测量认主题的种类（游离 / 概要）：标准主题按角色给字号与内边距，此前一律按 attached 取角色
  const kind = topicKindMap(sheet).get(topic.id)
  const vis = resolveTopicVisual(topic, level, 0, sheet, kind === 'floating', kind === 'summary')
  const ext = getTopicExtras(topic)
  const cs = ext.chamindStyle ?? {}
  // 正版固定宽度：SDK Topic 模型的 `width`（number）；7.md 提到的 customWidth 一并兜着
  const stdFixed = ((): number | undefined => {
    const w = (topic as { width?: unknown }).width ?? (topic as { customWidth?: unknown }).customWidth
    return typeof w === 'number' && w >= 72 ? w : undefined
  })()
  const fixedWidth = cs.fixedWidth ?? stdFixed

  const prefix = numberingMap?.get(topic.id) ?? ''
  const fullTitle = `${prefix}${topic.title || ' '}`
  const sticker = findStickerDef(ext.stickerId)
  const markerCount = ext.markers?.length ?? 0
  // 自身启用待办、或下属有待办（父任务自动出现进度复选框）都要占左槽
  const todoView = resolveTodoView(topic)
  const hasTodo = todoView.state !== 'none'
  const hasNotes = Boolean(topic.notes?.plain?.content)
  const hasHref = Boolean(topic.href)
  const hasFormula = Boolean(formulaOf(topic))
  const labelsJoined = (topic.labels ?? []).join(' · ')

  const leftSlotW = (sticker ? 30 : 0) + (hasTodo ? 22 : 0) + Math.min(markerCount, MAX_DRAWN_MARKERS) * 20
  const rightSlotW = (hasNotes ? 20 : 0) + (hasHref ? 20 : 0) + (hasFormula ? 22 : 0)
  const image = topicImageBox(topic, ext, fixedWidth)
  const imageW = image?.w ?? 0
  const imageH = image ? image.h + 8 : 0
  const labelPillH = labelsJoined ? 20 : 0
  const lineHeight = Math.round(vis.fontSize * 1.42)
  const padX = vis.padX
  const padY = vis.padY

  let lines: string[]
  let innerW: number

  if (fixedWidth && fixedWidth >= 72) {
    const availTextW = Math.max(36, fixedWidth - padX * 2 - leftSlotW - rightSlotW)
    lines = wrapLinesByWidth(fullTitle, availTextW, vis.fontSize, vis.fontWeight, vis.fontFamily)
    innerW = Math.max(fixedWidth, imageW + padX * 2)
  } else {
    lines = fullTitle.split('\n')
    const maxLineW = Math.max(...lines.map((l) => textWidth(l, vis.fontSize, vis.fontWeight, vis.fontFamily)), 24)
    const labelW = labelsJoined ? textWidth(labelsJoined, 10.5, 500, vis.fontFamily) + 16 : 0
    const rowW = maxLineW + leftSlotW + rightSlotW
    innerW = Math.max(level === 0 ? 120 : 64, Math.max(rowW, labelW, imageW) + padX * 2)
  }

  const textBlockH = Math.max(1, lines.length) * lineHeight
  const rowH = Math.max(textBlockH, sticker ? 28 : 0, markerCount > 0 || hasTodo ? 20 : 0)
  const innerH = imageH + rowH + labelPillH + padY * 2

  const expanded = expandBoxForShape(vis.shape, innerW, innerH)
  // 绘制侧的内容内边距（computeTopicContentLayout 与测量必须用同一个数，否则字会画到盒子外面）：
  // 标准文件 = 角色标定值（菱形 / 椭圆按盒子宽度留出弧线余量）；自有主题保持既有口径
  const ellipseLike = vis.shape === 'diamond' || vis.shape === 'ellipse'
  const ellipseInset = ellipseLike ? Math.round(expanded.w * 0.18) : 0
  const stdContent = standardThemeOf(sheet) !== null
  const contentPadX = stdContent
    ? ellipseLike
      ? Math.max(ellipseInset, padX)
      : padX
    : ellipseLike
      ? ellipseInset
      : level === 0
        ? 24
        : 12
  const contentPadY = stdContent ? padY : level === 0 ? 12 : 7
  return {
    w: Math.round(expanded.w),
    h: Math.round(expanded.h),
    leftSlotW,
    rightSlotW,
    imageH,
    imageW,
    labelPillH,
    lines,
    lineHeight,
    bodyOffsetY: expanded.bodyOffsetY,
    padX: contentPadX,
    padY: contentPadY,
  }
}

// ---- 节点内部槽位几何（单一事实源）----
// 画布绘制（chamind-elements）、SVG 导出（svg-export）、画布点击命中（ChamindCanvas）共用这一份：
// 图片 → [贴纸 | 复选框 | 标记…] 标题 [链接 | 笔记 | 公式] 的左右游标此前在画布和导出里各抄一份，加东西必漂移。

export interface SlotRect {
  x: number
  y: number
  w: number
  h: number
}

export interface TopicContentInput {
  w: number
  h: number
  shape: TopicShape
  isRoot: boolean
  /** 图片显示宽；无图传 0 */
  imageW: number
  /** 图片块高度（显示高 + 8）；无图传 0 */
  imageH: number
  labelPillH: number
  hasSticker: boolean
  todo: TodoView
  /** 标记 id 列表（最多画 6 枚） */
  markers: string[]
  hasHref: boolean
  hasNotes: boolean
  hasFormula: boolean
  /** 盒子的内容内边距（取自 computeTopicMetrics，测量与绘制同源）；不传沿用自有主题的既有口径 */
  padX?: number
  padY?: number
}

export interface TopicContentLayout {
  /** 内容左右内边距 */
  padX: number
  calloutShiftY: number
  /** 节点局部坐标（原点 = 节点中心） */
  image: SlotRect | null
  /** 主行中线 y */
  rowCy: number
  sticker: SlotRect | null
  todo: SlotRect | null
  markerCircles: Array<{ id: string; cx: number; cy: number; r: number }>
  formula: SlotRect | null
  note: SlotRect | null
  href: SlotRect | null
  /** 标题文字槽位 */
  slotLeft: number
  slotRight: number
}

export const MAX_DRAWN_MARKERS = 6

export function computeTopicContentLayout(input: TopicContentInput): TopicContentLayout {
  const hw = input.w / 2
  const hh = input.h / 2
  const calloutShiftY = input.shape === 'callout' ? -4 : 0
  const padX = input.padX ?? (input.isRoot ? 24 : input.shape === 'diamond' || input.shape === 'ellipse' ? Math.round(input.w * 0.18) : 12)
  const topContentY = -hh + (input.padY ?? (input.isRoot ? 12 : 7)) + calloutShiftY
  const rowCy = calloutShiftY + (input.imageH - input.labelPillH) / 2

  const image = input.imageW > 0 && input.imageH > 8 ? { x: -input.imageW / 2, y: topContentY, w: input.imageW, h: input.imageH - 8 } : null

  let leftCursorX = -hw + padX
  let sticker: SlotRect | null = null
  if (input.hasSticker) {
    sticker = { x: leftCursorX, y: rowCy - 12, w: 24, h: 24 }
    leftCursorX += 30
  }
  let todo: SlotRect | null = null
  if (input.todo.state !== 'none') {
    todo = { x: leftCursorX, y: rowCy - 7.5, w: 15, h: 15 }
    leftCursorX += 22
  }
  const markerCircles: TopicContentLayout['markerCircles'] = []
  // 目录外的编号走通用兜底照画、照占位（标记不能整枚消失）；最多画 6 枚
  const drawn = input.markers.slice(0, MAX_DRAWN_MARKERS)
  for (const id of drawn) {
    markerCircles.push({ id, cx: leftCursorX + 8, cy: rowCy, r: 8 })
    leftCursorX += 20
  }

  let rightCursorX = hw - padX
  let href: SlotRect | null = null
  if (input.hasHref) {
    rightCursorX -= 16
    href = { x: rightCursorX, y: rowCy - 9, w: 16, h: 18 }
    rightCursorX -= 4
  }
  let note: SlotRect | null = null
  if (input.hasNotes) {
    rightCursorX -= 16
    note = { x: rightCursorX + 2, y: rowCy - 6.5, w: 12, h: 13 }
    rightCursorX -= 4
  }
  let formula: SlotRect | null = null
  if (input.hasFormula) {
    rightCursorX -= 22
    formula = { x: rightCursorX + 2, y: rowCy - 7, w: 20, h: 14 }
  }
  return { padX, calloutShiftY, image, rowCy, sticker, todo, markerCircles, formula, note, href, slotLeft: leftCursorX, slotRight: rightCursorX }
}

/** 从主题数据直接算槽位（画布点击命中用）：与绘制侧喂同一组输入 */
export function contentLayoutOfTopic(
  topic: XMindTopic,
  metrics: TopicBoxLayoutMetrics,
  shape: TopicShape,
  isRoot: boolean,
): TopicContentLayout {
  const ext = getTopicExtras(topic)
  return computeTopicContentLayout({
    w: metrics.w,
    h: metrics.h,
    shape,
    isRoot,
    imageW: metrics.imageW,
    imageH: metrics.imageH,
    labelPillH: metrics.labelPillH,
    hasSticker: Boolean(findStickerDef(ext.stickerId)),
    todo: resolveTodoView(topic),
    markers: topic.markers?.map((m) => m.markerId) ?? [],
    hasHref: Boolean(topic.href),
    hasNotes: Boolean(topic.notes?.plain?.content),
    hasFormula: Boolean(formulaOf(topic)),
    padX: metrics.padX,
    padY: metrics.padY,
  })
}

export function measureTopicForSheet(sheet: XMindSheet, numberingMap?: Map<string, string>): Measure {
  return (topic: XMindTopic, level: number) => {
    const m = computeTopicMetrics(topic, level, sheet, numberingMap)
    return { w: m.w, h: m.h }
  }
}

export function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function createStandardSheet(opts?: {
  sheetTitle?: string
  centralTitle?: string
  mainPrefix?: string
  structureClass?: string
  skeletonId?: string
  themeId?: string
  variation?: SmartVariationMode
}): XMindSheet {
  const skel = ALL_SKELETONS.find((s) => s.id === opts?.skeletonId) ?? ALL_SKELETONS[0]!
  const scheme = resolveSmartScheme(opts?.themeId ?? 'xmind-classic', opts?.variation ?? 'vivid-light')
  const prefix = opts?.mainPrefix ?? t('mainTopicPrefix')
  const sheet: SheetWithExtras = {
    id: makeUid('sheet'),
    class: 'sheet',
    title: opts?.sheetTitle ?? t('sbSheet'),
    rootTopic: {
      id: makeUid('root'),
      class: 'topic',
      title: opts?.centralTitle ?? t('centralTopic'),
      structureClass: opts?.structureClass ?? skel.structureClass,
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
      skeletonId: skel.id,
      themeId: scheme.id,
      variation: opts?.variation ?? 'vivid-light',
      canvasBg: scheme.canvasBg,
      branchLineStyle: skel.branchStyle,
      lineTapering: skel.lineTapering,
      handDrawn: Boolean(skel.handDrawn),
      matrixCols: ['维度一', '维度二', '维度三'],
    },
  }
  return sheet
}


/* ==================== R48h 本仓补充（compat）：形状目录/对比字色/结构元/场景模板/最近文件 ==================== */

export type BoundaryShape = 'roundedRect' | 'cloud' | 'wave' | 'scallop' | 'polygon' | 'bracket'
export type SummaryShape = 'curly' | 'square' | 'round' | 'angled' | 'line'

/** 18 形状目录（Inspector 网格数据源，收割 08） */
export const ALL_TOPIC_SHAPES: Array<{ id: TopicShape }> = [
  { id: 'roundedRect' },
  { id: 'rect' },
  { id: 'capsule' },
  { id: 'underline' },
  { id: 'ellipse' },
  { id: 'circle' },
  { id: 'diamond' },
  { id: 'parallelogram' },
  { id: 'trapezoid' },
  { id: 'hexagon' },
  { id: 'octagon' },
  { id: 'cloud' },
  { id: 'shield' },
  { id: 'arrowRight' },
  { id: 'arrowLeft' },
  { id: 'bracketBox' },
  { id: 'callout' },
  { id: 'none' },
]

function parseHexRgbCompat(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    return [parseInt(clean[0]! + clean[0]!, 16), parseInt(clean[1]! + clean[1]!, 16), parseInt(clean[2]! + clean[2]!, 16)]
  }
  if (clean.length !== 6) return null
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)]
}

/** WCAG 相对亮度自动反差字色（收割 6.md）：任意填充色文字恒可读 */
export function autoContrastText(bgHex: string, fallbackDark = '#1D2129', fallbackLight = '#FFFFFF'): string {
  const rgb = parseHexRgbCompat(bgHex)
  if (!rgb) return fallbackDark
  const lum = (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!) / 255
  return lum > 0.62 ? fallbackDark : fallbackLight
}

export function getStructureMeta(structureId?: string): StructureCatalogItem {
  return ALL_STRUCTURES.find((s) => s.id === structureId) ?? ALL_STRUCTURES[0]!
}

export interface TemplatePreset {
  id: string
  category: 'business' | 'education' | 'project' | 'analysis' | 'dev' | 'marketing' | 'personal' | 'brainstorm'
  structureClass: string
  skeletonId: string
  themeId: string
  buildSheet: () => XMindSheet
}

/** 收割 12/13.md：64 套八大行业场景模板（数据行工厂——内容真实可用，结构/骨架/配色轮换） */
type ScenarioCategory = TemplatePreset['category']
interface ScenarioSpec {
  id: string
  category: ScenarioCategory
  structureClass: string
  skeletonId: string
  themeId: string
  central: string
  /** 部分精品模板的页签标题与展示名不同；缺省用 templateName(id) */
  sheetTitle?: string
  /** [分支标题, 子主题…]——子主题 2~4 条 */
  branches: Array<[string, ...string[]]>
  /** 二维矩阵专用：列名（行=分支，行内子主题按序落进各列） */
  matrixCols?: string[]
}
const scenarioPreset = (sp: ScenarioSpec): TemplatePreset => ({
  id: sp.id,
  category: sp.category,
  structureClass: sp.structureClass,
  skeletonId: sp.skeletonId,
  themeId: sp.themeId,
  buildSheet: () => {
    // 内容双语：zh 走 spec 本体，其余语言取英文覆盖（缺条目回退 zh，与全局 en→zh 回退链同哲学）
    const en = contentLang() === 'en' ? EN_TEMPLATE_CONTENT[sp.id] : undefined
    const branches = en?.branches ?? sp.branches
    const matrixCols = en?.matrixCols ?? sp.matrixCols
    const s = createStandardSheet({ sheetTitle: templateName(sp.id), centralTitle: en?.central ?? sp.central, skeletonId: sp.skeletonId, themeId: sp.themeId })
    const topic = (title: string): XMindTopic => ({ id: makeUid('t'), class: 'topic', title })
    s.rootTopic.children = {
      attached: branches.map(([bt, ...cells], row) => ({
        ...topic(bt),
        children: {
          attached: cells.map((c, col) =>
            matrixCols
              ? ({ ...topic(c), matrixCoord: { row, col } } as unknown as XMindTopic)
              : topic(c),
          ),
        },
      })),
    }
    if (matrixCols) (s as SheetWithExtras).chamindConfig!.matrixCols = matrixCols
    return s
  },
})

const SCENARIO_SPECS: ScenarioSpec[] = [
  // ── 商务管理 business（+2，原有 6 套精品保留） ──
  { id: 'tpl-biz-okr', category: 'business', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-classic', themeId: 'business-cobalt', central: '2026 年度 OKR', branches: [['O1 增长目标', 'KR1 ARR 翻倍', 'KR2 NPS ≥ 60'], ['O2 产品护城河', 'KR1 核心功能领先', 'KR2 专利与标准'], ['O3 组织效能', 'KR1 关键岗位到岗', 'KR2 流程数字化'], ['O4 品牌声量', 'KR1 行业榜单前五', 'KR2 内容矩阵搭建']] },
  { id: 'tpl-biz-swot', category: 'business', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'executive-navy', central: '业务 SWOT 推演', branches: [['S 优势', '自有渠道占比高', '研发响应速度快'], ['W 劣势', '海外合规经验浅', '品牌认知度不足'], ['O 机会', '政策补贴窗口', '竞品涨价空间'], ['T 威胁', '巨头下场竞争', '上游涨价压力']] },
  { id: 'tpl-biz-meeting', category: 'business', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'nordic-ink', central: '月度经营例会', branches: [['经营数据', '营收与毛利', '现金流水位'], ['项目进展', '关键里程碑', '风险与阻塞'], ['决议事项', '资源再分配', '责任人确认'], ['下期跟进', '行动清单', '复核时间点']] },
  { id: 'tpl-biz-negotiate', category: 'business', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-capsule', themeId: 'royal-amethyst', central: '大客户谈判策略', branches: [['我方底线', '价格下限', '交付边界'], ['对方诉求', '账期要求', '定制范围'], ['交换筹码', '多年期合约', '案例背书'], ['让步节奏', '三档预案', '退出机制']] },
  { id: 'tpl-biz-competitor', category: 'business', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-boxed', themeId: 'business-cobalt', central: '竞品动态监测', branches: [['产品动作', '版本发布节奏', '定价变化'], ['市场动作', '投放渠道', '联名合作'], ['组织信号', '关键招聘', '高管变动'], ['应对预案', '差异化路线', '防线清单']] },
  { id: 'tpl-biz-risk', category: 'business', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-bracket', themeId: 'executive-navy', central: '风险台账 2026', branches: [['合规风险', '数据出境评估', '审计整改项'], ['供应风险', '单一供应商依赖', '替代认证'], ['财务风险', '汇率敞口', '坏账集中度'], ['技术风险', '核心人员备份', '遗留系统债务']] },
  // ── 项目管理 project（8） ──
  { id: 'tpl-prj-charter', category: 'project', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'business-cobalt', central: '项目立项章程', branches: [['目标与范围', '一期交付边界', '验收标准'], ['里程碑', '需求冻结日', '发布窗口'], ['资源盘点', '人力矩阵', '预算上限'], ['干系人', '发起人诉求', '关键反对意见']] },
  { id: 'tpl-prj-wbs', category: 'project', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-right', themeId: 'xmind-classic', central: 'WBS 工作分解', branches: [['需求阶段', '用户访谈', '原型评审'], ['开发阶段', '接口联调', '性能压测'], ['测试阶段', '回归用例', '灰度放量'], ['发布阶段', '文档交付', '培训排期']] },
  { id: 'tpl-prj-scrum', category: 'project', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-curve', themeId: 'coral-studio', central: 'Sprint 14 冲刺', branches: [['本迭代目标', '签约链路可用', '崩溃率下降'], ['进行中', '支付对接', '埋点补全'], ['待办池', '多语言切换', '主题美化'], ['回顾行动', '联调提前介入', '文档先行的坑']] },
  { id: 'tpl-prj-riskplan', category: 'project', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'executive-navy', central: '上线应急预案', branches: [['触发条件', '错误率阈值', '资损监控'], ['响应分工', '指挥链', '值班表'], ['回滚预案', '数据回档', '开关降级'], ['复盘机制', '时间线记录', '改进项追踪']] },
  { id: 'tpl-prj-stakeholder', category: 'project', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-bubble', themeId: 'royal-amethyst', central: '干系人地图', branches: [['决策层', '预算审批人', '战略诉求'], ['执行层', '技术对接组', '交付窗口'], ['影响层', '法务合规', '安全审计'], ['外部方', '供应商', '监理机构']] },
  { id: 'tpl-prj-retro', category: 'project', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-classic', themeId: 'sage-forest', central: '项目复盘', branches: [['目标回顾', '初版目标', '实际达成'], ['结果对比', '超预期项', '欠账项'], ['原因分析', '判断失误', '执行走样'], ['经验沉淀', '方法论入库', '检查单更新']] },
  { id: 'tpl-prj-release', category: 'project', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-horiz', themeId: 'coral-studio', central: 'v2.6 发布时间线', branches: [['T-7 冻结', '代码封版', '文档截稿'], ['T-3 灰度', '5% 放量', '监控盯盘'], ['T-1 演练', '回滚演练', '值班就位'], ['T 日发布', '全量推送', '公告与教程']] },
  { id: 'tpl-prj-portfolio', category: 'project', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-classic', themeId: 'executive-navy', central: '项目群优先级', branches: [['战略级 P0', '出海合规项目', '核心系统重构'], ['增长级 P1', 'AI 助手二期', '渠道运营平台'], ['维护级 P2', '老版本维护', '内部工具'], ['观察级 P3', '创新孵化', '合作试点']] },
  // ── 产品研发 dev（8） ──
  { id: 'tpl-dev-prd', category: 'dev', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'business-cobalt', central: '智能导图 PRD', branches: [['用户故事', '打开即建图', 'AI 续写分支'], ['功能规则', '快捷键矩阵', '撤销粒度'], ['异常流', '大文件降级', '断网兜底'], ['验收口径', '像素对照单', '性能基线']] },
  { id: 'tpl-dev-arch', category: 'dev', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-classic', themeId: 'nordic-ink', central: '渲染引擎方案', branches: [['候选方案', 'Canvas 自绘', 'DOM 混合'], ['评估维度', '帧率与内存', '可维护性'], ['风险清单', '字体一致', '无障碍'], ['结论与分期', '一期范围', '二期演进']] },
  { id: 'tpl-dev-api', category: 'dev', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'xmind-classic', central: '导图服务 API', branches: [['文档接口', '打开与保存', '增量同步'], ['协作接口', '会话管理', '冲突合并'], ['导出接口', '格式矩阵', '大批量队列'], ['错误规范', '错误码段', '重试语义']] },
  { id: 'tpl-dev-bugtriage', category: 'dev', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-classic', themeId: 'coral-studio', central: '本周缺陷分诊', branches: [['P0 阻塞', '保存丢批注', '启动崩溃'], ['P1 严重', '括号渲染偏移', '大图卡顿'], ['P2 一般', '样式细节', '文案勘误'], ['观察池', '偶现难复现', '待升级验证']] },
  { id: 'tpl-dev-refactor', category: 'dev', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-arrow', themeId: 'nordic-ink', central: '内核重构路线', branches: [['阶段一', '布局引擎分层', '回归护栏'], ['阶段二', '渲染图元统一', '基线对齐'], ['阶段三', '事务化撤销', '粒度调优'], ['阶段四', '协作者模型', '灰度开关']] },
  { id: 'tpl-dev-testmap', category: 'dev', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-pureline', themeId: 'xmind-classic', central: '测试覆盖地图', branches: [['单元层', '布局求解器', '序列化保真'], ['集成层', '快捷键链路', '导入导出'], ['E2E 层', '真机冒烟', '像素对照'], ['非功能', '内存水位', '启动耗时']] },
  { id: 'tpl-dev-migrate', category: 'dev', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-left', themeId: 'executive-navy', central: '旧档迁移方案', branches: [['兼容策略', '双读双写', '字段映射'], ['灰度批次', '内部先量', '全量开关'], ['回退通道', '旧格式保留', '一键回迁'], ['验收清单', '抽样比对', '字节校验']] },
  { id: 'tpl-dev-perf', category: 'dev', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-pill', themeId: 'coral-studio', central: '性能攻坚', branches: [['启动链路', '首帧耗时', '懒加载清单'], ['交互链路', '输入延迟', '滚动帧率'], ['内存水位', '大图峰值', '释放时机'], ['工具建设', '自动基线', '回归报警']] },
  // ── 市场营销 marketing（8） ──
  { id: 'tpl-mkt-campaign', category: 'marketing', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'coral-studio', central: '年度营销战役', branches: [['主题与叙事', '一句话主张', '视觉锤'], ['渠道矩阵', '内容平台', '私域社群'], ['节奏排期', '蓄水期', '爆发期'], ['度量口径', 'CAC 红线', '自然量占比']] },
  { id: 'tpl-mkt-persona', category: 'marketing', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-capsule', themeId: 'royal-amethyst', central: '核心用户画像', branches: [['基础属性', '行业与角色', '决策链位置'], ['目标动机', '效率诉求', '成本压力'], ['痛点清单', '工具割裂', '学习成本'], ['触达偏好', '内容口味', '活跃时段']] },
  { id: 'tpl-mkt-content', category: 'marketing', structureClass: 'org.xmind.ui.treetable', skeletonId: 'sk-tt-classic', themeId: 'xmind-classic', central: '内容日历', branches: [['周一 教程', '快捷键动图', '模板种草'], ['周三 案例', '客户故事', '数据复盘'], ['周五 观点', '行业评论', '方法论'], ['月末 合集', '月度精选', '下月预告']] },
  { id: 'tpl-mkt-launch', category: 'marketing', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-horiz', themeId: 'coral-studio', central: '新品上市节奏', branches: [['悬念期', '概念海报', '内测招募'], ['预热期', 'KOL 评测', '功能剧透'], ['爆发期', '首发直播', '限时权益'], ['延续期', '口碑征集', '二次传播']] },
  { id: 'tpl-mkt-channel', category: 'marketing', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'business-cobalt', central: '渠道投放盘点', branches: [['搜索渠道', '品牌专区', '长尾词'], ['信息流', '素材迭代', '出价策略'], ['内容社区', '专栏运营', '话题维护'], ['线下活动', '行业展会', '闭门沙龙']] },
  { id: 'tpl-mkt-case', category: 'marketing', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-classic', themeId: 'xmind-classic', central: '标杆客户案例', branches: [['客户背景', '行业与规模', '核心挑战'], ['方案落地', '关键选型', '落地节奏'], ['量化收益', '效率指标', '成本指标'], ['客户证言', '决策人引言', '推广建议']] },
  { id: 'tpl-mkt-competitorpos', category: 'marketing', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'royal-amethyst', central: '定位对标', branches: [['我们占位', '差异化主张', '证据链'], ['直接竞对', '相似客群', '正面战场'], ['间接替代', '手工流程', '通用工具'], ['空白机会', '未被满足', '切入实验']] },
  { id: 'tpl-mkt-event', category: 'marketing', structureClass: 'org.xmind.ui.timeline.vertical', skeletonId: 'sk-tl-vert', themeId: 'executive-navy', central: '参展计划', branches: [['展前一周', '物料清单', '预约名单'], ['展前一天', '彩排走位', '设备联调'], ['展会当日', '演示排班', '线索扫码'], ['展后一周', '线索分级', '跟进 SOP']] },
  // ── 学习教育 education（8） ──
  { id: 'tpl-edu-exam', category: 'education', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'xmind-classic', central: '期末复习总图', branches: [['函数与方程', '图像变换', '零点问题'], ['几何证明', '辅助线套路', '相似模型'], ['概率统计', '分布列', '回归理解'], ['易错清单', '符号陷阱', '单位漏写']] },
  { id: 'tpl-edu-course', category: 'education', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-classic', themeId: 'sage-forest', central: '课程设计', branches: [['教学目标', '知识目标', '能力目标'], ['章节编排', '导入情境', '练习梯度'], ['评价方案', '过程性评价', '期末口径'], ['资源清单', '课件与实验', '延伸阅读']] },
  { id: 'tpl-edu-notes', category: 'education', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-right', themeId: 'warm-paper', central: 'Cornell 笔记', branches: [['线索栏', '关键提问', '检索词'], ['笔记栏', '板书要点', '推导过程'], ['摘要栏', '三句话总结', '疑问清单'], ['复习标记', '卡片化条目', '遗忘曲线']] },
  { id: 'tpl-edu-vocab', category: 'education', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-bubble', themeId: 'royal-amethyst', central: '主题词汇网', branches: [['职场场景', '会议表达', '邮件句式'], ['旅行场景', '交通问路', '餐饮点单'], ['科技词汇', '产品术语', '趋势表达'], ['易混辨析', '近义对比', '搭配陷阱']] },
  { id: 'tpl-edu-thesis', category: 'education', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-bracket', themeId: 'nordic-ink', central: '论文框架', branches: [['绪论', '研究背景', '文献缺口'], ['方法', '研究设计', '数据来源'], ['结果', '主要发现', '反例讨论'], ['结论', '贡献陈述', '局限展望']] },
  { id: 'tpl-edu-read', category: 'education', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-pill', themeId: 'warm-paper', central: '《著作》拆解', branches: [['核心论点', '一句话主张', '论证结构'], ['关键概念', '定义辨析', '使用边界'], ['行动启发', '可迁移做法', '我的场景'], ['批判思考', '可疑推断', '反驳证据']] },
  { id: 'tpl-edu-habit', category: 'education', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-horiz', themeId: 'sage-forest', central: '21 天习惯养成', branches: [['第一周', '固定时段', '最小剂量'], ['第二周', '难度爬坡', '同伴监督'], ['第三周', '自我奖励', '复盘调参'], ['长期维持', '触发器设计', '防破功预案']] },
  { id: 'tpl-edu-teach', category: 'education', structureClass: 'org.xmind.ui.timeline.vertical', skeletonId: 'sk-tl-vert', themeId: 'coral-studio', central: '公开课流程', branches: [['开场五分钟', '情境钩子', '目标亮相'], ['主体环节', '探究活动', '小组展示'], ['收束环节', '框架板书', '随堂检测'], ['课后延伸', '分层作业', '答疑预约']] },
  // ── 个人效率 personal（8） ──
  { id: 'tpl-per-week', category: 'personal', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'xmind-classic', central: '本周计划', branches: [['要事三件', '项目推进', '健康投资'], ['工作流', '会议压缩', '深度时段'], ['家庭生活', '陪伴安排', '家务分担'], ['复盘口径', '完成率', '干扰源']] },
  { id: 'tpl-per-gtd', category: 'personal', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'xmind-classic', central: 'GTD 收集箱', branches: [['两分钟内', '立刻处理', '邮件速回'], ['待办委派', '指派跟进', '截止确认'], ['延后日历', '定时提醒', '批次处理'], ['将来清单', '灵感储备', '季度回顾']] },
  { id: 'tpl-per-budget', category: 'personal', structureClass: 'org.xmind.ui.treetable', skeletonId: 'sk-tt-zebra', themeId: 'business-cobalt', central: '家庭预算', branches: [['固定支出', '房贷水电', '保险保费'], ['弹性支出', '餐饮日用', '人情往来'], ['储蓄投资', '应急六个月', '定投计划'], ['成长投入', '课程书籍', '健身私教']] },
  { id: 'tpl-per-travel', category: 'personal', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-sketch', themeId: 'sage-forest', central: '五一行程', branches: [['D1 抵达', '交通接驳', '入住安顿'], ['D2 主线', '核心景区', '本地食单'], ['D3 备选', '雨天预案', '休闲街区'], ['D4 返程', '伴手礼', '错峰出发']] },
  { id: 'tpl-per-career', category: 'personal', structureClass: 'org.xmind.ui.timeline.vertical', skeletonId: 'sk-tl-vert', themeId: 'executive-navy', central: '三年职业路径', branches: [['第一年', '深耕主业', '补齐短板'], ['第二年', '扩大影响', '带小项目'], ['第三年', '方向抉择', '管理或专家'], ['持续动作', '导师网络', '作品集']] },
  { id: 'tpl-per-health', category: 'personal', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-capsule', themeId: 'sage-forest', central: '健康管理', branches: [['运动', '有氧节奏', '力量计划'], ['饮食', '蛋白占比', '控糖清单'], ['睡眠', '入睡锚点', '午休上限'], ['体检随访', '年度套餐', '指标追踪']] },
  { id: 'tpl-per-reading', category: 'personal', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-classic', themeId: 'warm-paper', central: '年度书单', branches: [['专业精进', '架构经典', '行业前沿'], ['思维模型', '决策科学', '系统思考'], ['人文滋养', '历史传记', '文学小说'], ['余暇翻阅', '杂志长文', '播客笔记']] },
  { id: 'tpl-per-declutter', category: 'personal', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-sketch', themeId: 'nordic-ink', central: '数字断舍离', branches: [['信息源', '退订清册', 'RSS 精选'], ['设备清理', '相册归档', '桌面清零'], ['账号资产', '密码盘点', '僵尸注销'], ['守则约定', '每日上限', '免打扰时段']] },
  // ── 头脑风暴 brainstorm（8） ──
  { id: 'tpl-brs-ideas', category: 'brainstorm', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-sketch', themeId: 'coral-studio', central: '创意风暴', branches: [['大胆想法', '不设限', '跨边界'], ['渐进改良', '小步快跑', '成本可控'], ['反向思路', '反着做', '减法清单'], ['疯狂组合', 'A+B 混搭', '借来借鉴']] },
  { id: 'tpl-brs-sixhats', category: 'brainstorm', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'royal-amethyst', central: '六顶思考帽', branches: [['白帽 事实', '数据现状', '缺口清单'], ['黄帽 乐观', '可行价值', '最佳情形'], ['黑帽 谨慎', '风险清单', '致命假设'], ['绿帽 创意', '替代方案', '激发联想']] },
  { id: 'tpl-brs-scamper', category: 'brainstorm', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-sketch', themeId: 'coral-studio', central: 'SCAMPER 改良', branches: [['替代 Substitute', '材料替代', '流程替代'], ['合并 Combine', '功能合并', '场景合并'], ['适配 Adapt', '跨界移植', '情境改造'], ['消除 Eliminate', '冗余砍除', '简化交互']] },
  { id: 'tpl-brs-why', category: 'brainstorm', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'xmind-classic', central: '五连问', branches: [['问题表象', '用户流失', '差评集中'], ['第一层', '入口太深', '加载太慢'], ['第二层', '导航混乱', '包体过大'], ['根因层', '信息架构旧账', '历史技术债']] },
  { id: 'tpl-brs-minddump', category: 'brainstorm', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-pureline', themeId: 'sage-forest', central: '灵感清空', branches: [['工作灵感', '流程改进', '工具点子'], ['生活灵感', '家居改造', '旅行念头'], ['学习念头', '想学的技能', '想读的书'], ['荒唐区', '先记下', '以后再判']] },
  { id: 'tpl-brs-analogy', category: 'brainstorm', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-bubble', themeId: 'royal-amethyst', central: '跨界类比', branches: [['游戏行业', '任务系统', '成长曲线'], ['物流行业', '调度算法', '仓储分拨'], ['医疗行业', '分诊机制', '病历追踪'], ['迁移评估', '可移植点', '水土不服']] },
  { id: 'tpl-brs-question', category: 'brainstorm', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-classic', themeId: 'xmind-classic', central: '问题风暴', branches: [['用户侧疑问', '为什么慢', '为什么贵'], ['内部侧疑问', '为什么复杂', '为什么慢交付'], ['数据侧疑问', '哪一步漏斗', '哪个环节异常'], ['假设重构', '换一个问法', '重新定义']] },
  { id: 'tpl-brs-worldump', category: 'brainstorm', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-hex', themeId: 'business-cobalt', central: '机会雷达', branches: [['未满足需求', '高频痛点', '付费意愿'], ['技术红利', '端侧模型', '多模态'], ['政策风口', '数据合规', '行业补贴'], ['自身禀赋', '既有渠道', '复用资产']] },
  // ── 分析决策 analysis（+2，原有精品保留） ──
  { id: 'tpl-ana-funnel', category: 'analysis', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-boxed', themeId: 'business-cobalt', central: '转化漏斗诊断', branches: [['曝光到激活', '首日激活率', '引导流失点'], ['激活到付费', '试用转化', '付费墙位置'], ['付费到续费', '续费率', '流失原因'], ['对比口径', '环比基线', '渠道差异']] },
  { id: 'tpl-ana-decision', category: 'analysis', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'executive-navy', central: '重大决策权衡', branches: [['选项 A', '预期收益', '主要风险'], ['选项 B', '预期收益', '主要风险'], ['判断标准', '权重排序', '一票否决'], ['无悔动作', '无论选谁都做', '信息补齐']] },
  // ── 1205/2.md 追加 30 套（用户实测「XMind 有八十多个模板，现在不够」；62 → 92） ──
  { id: 'tpl-biz-bmc', category: 'business', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-capsule', themeId: 'imperial-gold', central: '商业模式画布', branches: [['客户细分', '核心付费人群', '渠道触达路径'], ['价值主张', '一句话差异化', '可验证的收益'], ['关键资源与活动', '核心能力清单', '必须自己做的事'], ['收入与成本', '定价模型', '固定成本大头']] },
  { id: 'tpl-biz-kpi', category: 'business', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-pill', themeId: 'business-cobalt', central: '北极星指标', branches: [['增长指标', '新增注册', '激活率'], ['留存指标', '次周留存', '付费续约率'], ['效率指标', '获客成本', '人均产出'], ['口碑指标', '净推荐值', '应用商店评分']] },
  { id: 'tpl-biz-onboard', category: 'business', structureClass: 'org.xmind.ui.timeline.vertical', skeletonId: 'sk-tl-vert', themeId: 'sage-forest', central: '入职 90 天', branches: [['入职前', '设备与账号', '导师指派'], ['第一周', '团队与产品速览', '本地环境跑通'], ['第一月', '独立交付小任务', '30 天面谈'], ['第一季', '转正述职', '个人成长计划']] },
  { id: 'tpl-biz-supplier', category: 'business', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-boxed', themeId: 'executive-navy', central: '供应商评估', branches: [['质量能力', '批次合格率', '质量体系认证'], ['交付能力', '准时交付率', '产能弹性'], ['商务条件', '价格竞争力', '账期与结算'], ['风险合规', '经营稳定性', '信息安全合规']] },
  { id: 'tpl-prj-raid', category: 'project', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-elbow', themeId: 'royal-amethyst', central: '本季迭代规划', branches: [['迭代目标', '本期要证明的假设', '明确不做什么'], ['需求池', '已评审待排', '待澄清'], ['依赖项', '上游接口就绪', '设计稿交付'], ['风险与缓冲', '关键路径', '20% 时间缓冲']] },
  { id: 'tpl-prj-deps', category: 'project', structureClass: 'org.xmind.ui.logic.left', skeletonId: 'sk-lg-left', themeId: 'business-cobalt', central: '版本上线', branches: [['前置任务', '需求评审通过', '技术方案确认'], ['并行任务', '前后端联调', '用例编写'], ['关键链路', '数据迁移', '全量回归'], ['外部依赖', '第三方接口', '法务审核']] },
  { id: 'tpl-prj-accept', category: 'project', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-clean', themeId: 'academic-slate', central: '验收测试计划', branches: [['验收范围', '功能清单', '非功能项'], ['准入条件', '冒烟用例全过', '阻塞缺陷清零'], ['执行策略', '按用户旅程', '按风险优先'], ['退出标准', '遗留缺陷等级', '业务方签字']] },
  { id: 'tpl-dev-sec', category: 'dev', structureClass: 'org.xmind.ui.fishbone.leftHeaded', skeletonId: 'sk-fb-pill', themeId: 'executive-navy', central: '数据泄露风险', branches: [['身份认证', '弱口令', '会话不过期'], ['数据传输', '明文回退', '证书校验缺失'], ['权限边界', '越权访问', '水平遍历'], ['供应链', '依赖组件漏洞', '构建产物篡改']] },
  { id: 'tpl-dev-obs', category: 'dev', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-bubble', themeId: 'deep-ocean', central: '可观测性体系', branches: [['指标 Metrics', '黄金四指标', '告警阈值'], ['日志 Logs', '结构化规范', '采样与脱敏'], ['链路 Tracing', '关键跨度埋点', '采样率'], ['告警响应', '分级规则', '值班升级路径']] },
  { id: 'tpl-dev-agent', category: 'dev', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-hex', themeId: 'cyber-neon', central: '智能体架构', branches: [['感知输入', '用户指令解析', '上下文检索'], ['规划推理', '任务拆解', '工具选择'], ['工具执行', '沙箱隔离', '结果校验'], ['反馈学习', '失败归因', '评测集回归']] },
  { id: 'tpl-mkt-seo', category: 'marketing', structureClass: 'org.xmind.ui.spreadsheet', skeletonId: 'sk-mx-classic', themeId: 'business-cobalt', central: '关键词矩阵', matrixCols: ['搜索意图', '优先级', '落地页'], branches: [['品牌词', '导航型', '高', '首页'], ['功能词', '信息型', '中', '功能页'], ['场景词', '商业型', '高', '解决方案页'], ['长尾问答', '信息型', '低', '帮助中心']] },
  { id: 'tpl-mkt-pr', category: 'marketing', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-arrow', themeId: 'royal-amethyst', central: '新品传播节奏', branches: [['预热期', '媒体吹风会', '核心信息屋'], ['发布日', '新闻稿', '线上发布会'], ['扩散期', 'KOL 二次传播', '行业解读'], ['沉淀期', '案例复盘', '搜索结果优化']] },
  { id: 'tpl-mkt-brand', category: 'marketing', structureClass: 'org.xmind.ui.org-chart.up', skeletonId: 'sk-org-up', themeId: 'bordeaux-wine', central: '品牌屋', branches: [['品牌精髓', '一句话承诺', '品牌人格'], ['支撑点', '技术壁垒', '服务口碑'], ['表达体系', '视觉规范', '语气词表'], ['触点应用', '官网与产品', '社交媒体']] },
  { id: 'tpl-edu-pbl', category: 'education', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-classic', themeId: 'sage-forest', central: '项目式学习', branches: [['驱动问题', '真实情境', '开放性挑战'], ['知识目标', '核心概念', '技能训练'], ['探究流程', '入项活动', '迭代制作'], ['成果评价', '公开展示', '反思日志']] },
  { id: 'tpl-edu-know', category: 'education', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-pureline', themeId: 'academic-slate', central: '学科知识图谱', branches: [['基础概念', '定义辨析', '易混对比'], ['核心规律', '原理推导', '适用条件'], ['典型题型', '解题模板', '变式训练'], ['跨学科链接', '生活应用', '前沿拓展']] },
  { id: 'tpl-edu-rubric', category: 'education', structureClass: 'org.xmind.ui.treetable', skeletonId: 'sk-tt-zebra', themeId: 'kyoto-bamboo', central: '评价量规', branches: [['内容理解', '概念准确', '论据充分'], ['探究过程', '提问质量', '合作分工'], ['成果表达', '结构清晰', '表达自信'], ['反思改进', '自评合理性', '改进计划']] },
  { id: 'tpl-edu-lab', category: 'education', structureClass: 'org.xmind.ui.timeline.vertical', skeletonId: 'sk-tl-vert', themeId: 'glacier-ice', central: '实验探究', branches: [['提出问题', '现象观察', '可检验的问题'], ['假设与变量', '自变量与因变量', '控制变量'], ['实施实验', '步骤记录', '数据采集'], ['结论反思', '误差分析', '改进方向']] },
  { id: 'tpl-per-move', category: 'personal', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-right', themeId: 'coral-studio', central: '搬家筹备', branches: [['提前一个月', '确定新址', '预约搬家公司'], ['提前一周', '断舍离打包', '逐箱编号'], ['搬家当天', '贵重物品随身', '新居交接验收'], ['入住之后', '水电网络开通', '地址变更']] },
  { id: 'tpl-per-wedding', category: 'personal', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-sketch', themeId: 'sakura-spring', central: '婚礼筹备', branches: [['婚前半年', '预算与场地', '摄影档期'], ['婚前三个月', '婚纱礼服', '宾客名单'], ['婚前两周', '流程彩排', '供应商确认'], ['婚礼当天', '接亲', '仪式与宴席']] },
  { id: 'tpl-per-interview', category: 'personal', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-curve', themeId: 'executive-navy', central: '面试准备', branches: [['自我介绍', '60 秒版本', '亮点案例'], ['项目复盘', 'STAR 结构', '数据化成果'], ['反问环节', '团队方向', '考核方式'], ['薪酬谈判', '期望区间', '底线项']] },
  { id: 'tpl-brs-affinity', category: 'brainstorm', structureClass: 'org.xmind.ui.map.clockwise', skeletonId: 'sk-mm-bubble', themeId: 'matcha-latte', central: '用户声音聚类', branches: [['原始素材', '访谈摘录', '客服工单'], ['归类分组', '高频主题', '边缘案例'], ['洞察命名', '需求本质', '情绪曲线'], ['机会排序', '影响面', '可行性']] },
  { id: 'tpl-brs-film', category: 'brainstorm', structureClass: 'org.xmind.ui.brace.left', skeletonId: 'sk-br-left', themeId: 'morandi-clay', central: '影剧拆解', branches: [['叙事结构', '三幕节奏', '转折点'], ['人物弧光', '主角欲望', '对抗力量'], ['视听语言', '镜头调度', '色彩母题'], ['可迁移手法', '开场钩子', '悬念留白']] },
  { id: 'tpl-brs-invert', category: 'brainstorm', structureClass: 'org.xmind.ui.logic.left', skeletonId: 'sk-lg-left', themeId: 'sunset-california', central: '怎样才会失败', branches: [['反向提问', '怎样让用户离开', '怎样让项目延期'], ['失败清单', '常见踩坑', '致命假设'], ['预防动作', '提前规避', '监控预警'], ['反直觉尝试', '减法方案', '反向定价']] },
  { id: 'tpl-ana-pareto', category: 'analysis', structureClass: 'org.xmind.ui.tree.right', skeletonId: 'sk-tr-right', themeId: 'business-cobalt', central: '问题归因', branches: [['数据口径', '统计周期', '样本范围'], ['头部原因', 'Top1 占比', 'Top3 累计占比'], ['长尾原因', '合并归类', '是否可以忽略'], ['行动聚焦', '先解决哪一类', '复查频率']] },
  { id: 'tpl-ana-forces', category: 'analysis', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-capsule', themeId: 'executive-navy', central: '行业竞争五力', branches: [['现有竞争', '竞争强度', '价格战迹象'], ['新进入者', '进入门槛', '资金需求'], ['替代品', '替代方案', '转换成本'], ['供方议价', '供应商集中度', '原料依赖'], ['买方议价', '客户集中度', '价格敏感度']] },
  { id: 'tpl-ana-fta', category: 'analysis', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-classic', themeId: 'coral-studio', central: '服务不可用', branches: [['依赖故障', '下游超时', '中间件宕机'], ['资源耗尽', '连接池打满', '磁盘写满'], ['变更引入', '配置漂移', '证书过期'], ['流量突增', '异常重试风暴', '热点访问']] },
  { id: 'tpl-ana-cost', category: 'analysis', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-pill', themeId: 'sage-forest', central: '成本结构', branches: [['固定成本', '人力与办公', '软件订阅'], ['变动成本', '云资源', '渠道佣金'], ['隐性成本', '沟通内耗', '技术债'], ['优化路径', '自动化替代', '规模摊薄']] },
  { id: 'tpl-ana-ab', category: 'analysis', structureClass: 'org.xmind.ui.logic.right', skeletonId: 'sk-lg-classic', themeId: 'royal-amethyst', central: 'A/B 实验', branches: [['实验假设', '指标与方向', '最小可检测效应'], ['分流方案', '随机单元', '样本量'], ['护栏指标', '反向指标', '止损条件'], ['结论口径', '显著性水平', '后续决策']] },
  { id: 'tpl-ana-riskm', category: 'analysis', structureClass: 'org.xmind.ui.spreadsheet', skeletonId: 'sk-mx-swot', themeId: 'executive-navy', central: '风险矩阵', matrixCols: ['发生概率', '影响程度', '应对策略'], branches: [['进度风险', '中', '高', '增加缓冲'], ['质量风险', '低', '高', '设置评审门禁'], ['资源风险', '中', '中', '关键岗位备份'], ['合规风险', '低', '高', '合规前置审查']] },
  { id: 'tpl-ana-jtbd', category: 'analysis', structureClass: 'org.xmind.ui.fishbone.rightHeaded', skeletonId: 'sk-fb-right', themeId: 'deep-ocean', central: '用户雇产品做什么', branches: [['功能任务', '要完成的结果', '衡量标准'], ['情感任务', '想获得的感受', '想避免的焦虑'], ['社会任务', '想被如何看待', '他人评价'], ['使用情境', '何时何地使用', '触发条件']] },
]

const PREMIUM_SPECS: ScenarioSpec[] = [
  { id: 'tpl-biz-plan', category: 'business', structureClass: 'org.xmind.ui.map.unbalanced', skeletonId: 'sk-mm-classic', themeId: 'xmind-classic', sheetTitle: '商业计划书', central: '2026 年度商业计划', branches: [['市场洞察', '核心客群画像', '竞争格局拆解'], ['产品矩阵', '桌面端旗舰体验', 'AI 智能体协同'], ['增长引擎', '标杆大客户直签', '开发者社区口碑'], ['财务里程碑', 'ARR 年度目标', '研发投产比管控']] },
  { id: 'tpl-fish-rca', category: 'analysis', structureClass: 'org.xmind.ui.fishbone.leftHeaded', skeletonId: 'sk-fb-left', themeId: 'coral-studio', sheetTitle: '根因分析', central: '核心接口延迟飙升', branches: [['数据库层', '慢查询未命中索引', '连接池峰值耗尽'], ['微服务链路', '下游重试风暴', '熔断阈值偏高'], ['缓存架构', '热点 Key 集中击穿'], ['发布变更', '压测覆盖不足']] },
  { id: 'tpl-brace-arch', category: 'project', structureClass: 'org.xmind.ui.brace.right', skeletonId: 'sk-br-classic', themeId: 'business-cobalt', sheetTitle: '架构拆解', central: '智能办公底座', branches: [['桌面宿主层', '多页签视图调度', '原子落盘与监听'], ['排版内核', '19 结构几何算子', '零损矢量导出'], ['智能协同', 'Agent 工具编排', '本地知识库检索']] },
  // 1205/2.md：skeletonId 曾误写 sk-time-horiz（不在 ALL_SKELETONS 里），整套模板静默退化成普通导图
  { id: 'tpl-timeline-roadmap', category: 'project', structureClass: 'org.xmind.ui.timeline.horizontal', skeletonId: 'sk-tl-horiz', themeId: 'sage-forest', sheetTitle: '产品路线图', central: '2026 演进路线', branches: [['Q1 · 内核重构', '19 结构排版引擎'], ['Q2 · 协同编辑', '冲突合并 OT'], ['Q3 · AI 深耕', '导图专用算子矩阵'], ['Q4 · 生态开放', 'MCP 工具市场']] },
  { id: 'tpl-org-arch', category: 'business', structureClass: 'org.xmind.ui.org-chart.down', skeletonId: 'sk-org-classic', themeId: 'nordic-ink', sheetTitle: '组织架构', central: '智能平台事业部', branches: [['AI 智能平台组', 'Agent 编排与评测'], ['质量与体验组', '设计系统走查'], ['办公文档组', '六编辑器内核']] },
  { id: 'tpl-swot', category: 'analysis', structureClass: 'org.xmind.ui.spreadsheet', skeletonId: 'sk-mx-classic', themeId: 'executive-navy', sheetTitle: 'SWOT 分析', central: '战略象限推演', branches: [['优势 Strengths', '本地优先·数据不出域', '六编辑器一体化'], ['劣势 Weaknesses', '品牌认知度起步期'], ['机会 Opportunities', 'AI 办公渗透率上升'], ['威胁 Threats', '巨头生态挤压']] },
]

export const SCENARIO_TEMPLATES: TemplatePreset[] = [
  ...PREMIUM_SPECS.map(scenarioPreset),
  ...SCENARIO_SPECS.map(scenarioPreset),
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
    /* ignore quota */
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
