/** chaMind · 70+ structure registry (single source of truth) */

export type StructureKind =
  | 'mindmap'
  | 'logic'
  | 'brace'
  | 'orgchart'
  | 'tree'
  | 'fishbone'
  | 'timeline'
  | 'treetable'
  | 'spreadsheet'

export type StructureDirection = 'right' | 'left' | 'both' | 'down' | 'up'

export interface StructureDef {
  /** XMind official structureClass value, written verbatim into content.json */
  id: string
  /** zh label (en label carries to other UI languages via fallback) */
  label: string
  labelEn: string
  kind: StructureKind
  direction: StructureDirection
  /** P0 core trees · P1 special shapes · P2 table views · P3 whiteboard/mixed */
  stage: 'P0' | 'P1' | 'P2' | 'P3'
}

export const STRUCTURES: StructureDef[] = [
  // 思维导图（中心发散）
  { id: 'org.xmind.ui.map.unbalanced', label: '思维导图', labelEn: 'Mind Map', kind: 'mindmap', direction: 'both', stage: 'P0' },
  { id: 'org.xmind.ui.map.clockwise', label: '顺时针思维导图', labelEn: 'Clockwise Map', kind: 'mindmap', direction: 'both', stage: 'P0' },
  { id: 'org.xmind.ui.map.counter_clockwise', label: '逆时针思维导图', labelEn: 'Counter-clockwise Map', kind: 'mindmap', direction: 'both', stage: 'P0' },
  // 逻辑图
  { id: 'org.xmind.ui.logic.right', label: '向右逻辑图', labelEn: 'Logic Chart (Right)', kind: 'logic', direction: 'right', stage: 'P0' },
  { id: 'org.xmind.ui.logic.left', label: '向左逻辑图', labelEn: 'Logic Chart (Left)', kind: 'logic', direction: 'left', stage: 'P0' },
  // 括号图（整体—局部拆解）
  { id: 'org.xmind.ui.brace.right', label: '向右括号图', labelEn: 'Brace Map (Right)', kind: 'brace', direction: 'right', stage: 'P1' },
  { id: 'org.xmind.ui.brace.left', label: '向左括号图', labelEn: 'Brace Map (Left)', kind: 'brace', direction: 'left', stage: 'P1' },
  // 组织结构图
  { id: 'org.xmind.ui.org-chart.down', label: '组织结构图（向下）', labelEn: 'Org Chart (Down)', kind: 'orgchart', direction: 'down', stage: 'P0' },
  { id: 'org.xmind.ui.org-chart.up', label: '组织结构图（向上）', labelEn: 'Org Chart (Up)', kind: 'orgchart', direction: 'up', stage: 'P0' },
  // 树形目录（缩进树）
  { id: 'org.xmind.ui.tree.right', label: '树形目录（右缩进）', labelEn: 'Tree (Right)', kind: 'tree', direction: 'right', stage: 'P0' },
  { id: 'org.xmind.ui.tree.left', label: '树形目录（左缩进）', labelEn: 'Tree (Left)', kind: 'tree', direction: 'left', stage: 'P0' },
  // 鱼骨因果图
  { id: 'org.xmind.ui.fishbone.leftHeaded', label: '鱼骨图（鱼头朝左）', labelEn: 'Fishbone (Left-Headed)', kind: 'fishbone', direction: 'right', stage: 'P1' },
  { id: 'org.xmind.ui.fishbone.rightHeaded', label: '鱼骨图（鱼头朝右）', labelEn: 'Fishbone (Right-Headed)', kind: 'fishbone', direction: 'left', stage: 'P1' },
  // 时间轴
  { id: 'org.xmind.ui.timeline.horizontal', label: '水平时间轴', labelEn: 'Timeline (Horizontal)', kind: 'timeline', direction: 'right', stage: 'P1' },
  { id: 'org.xmind.ui.timeline.vertical', label: '垂直时间轴', labelEn: 'Timeline (Vertical)', kind: 'timeline', direction: 'down', stage: 'P1' },
  // 树型表格 / 表格矩阵（P2 双视图）
  { id: 'org.xmind.ui.treetable', label: '树型表格', labelEn: 'Tree Table', kind: 'treetable', direction: 'right', stage: 'P2' },
  { id: 'org.xmind.ui.spreadsheet', label: '表格矩阵（行优先）', labelEn: 'Spreadsheet (Row)', kind: 'spreadsheet', direction: 'down', stage: 'P2' },
  { id: 'org.xmind.ui.spreadsheet.column', label: '表格矩阵（列优先）', labelEn: 'Spreadsheet (Column)', kind: 'spreadsheet', direction: 'right', stage: 'P2' },
]

export const DEFAULT_STRUCTURE = 'org.xmind.ui.map.unbalanced'

const BY_ID = new Map(STRUCTURES.map((s) => [s.id, s]))

export function structureById(id: string | undefined): StructureDef | undefined {
  if (!id) return undefined
  return BY_ID.get(id)
}

/** Resolve any structureClass (incl. unknown future ids) to a renderable def. */
export function structureOf(id: string | undefined): StructureDef {
  return (id && BY_ID.get(id)) || BY_ID.get(DEFAULT_STRUCTURE)!
}

/** Structures offered in the toolbar/structure menu; later-stage entries stay
 *  in the registry for file fidelity but are not yet switchable in UI. */
export function selectableStructures(): StructureDef[] {
  return STRUCTURES.filter((s) => s.stage === 'P0' || s.stage === 'P1')
}

/** Structures the layout engine can position today (used by the renderer). */
export function isImplemented(id: string): boolean {
  const def = structureOf(id)
  return def.stage === 'P0' || def.stage === 'P1'
}
