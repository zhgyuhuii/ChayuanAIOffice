// src/renderer/ai/chamind-skill.ts
// chaMind 的 AgentSkill（base apps/html ai/tools.ts 的 createDocumentSkill）：
// 对话栏与导图的「对接层」——把思维导图的读写收成一组工具交给 AgentLoop。
//   读：get_outline（带 topic id 的缩进大纲）
//   写：add_topics / update_topic / delete_topics / move_topic / build_map
//   图面：set_structure / set_style / decorate（概要、外框）
// 所有写入都经 ChamindDocAccess 落到 workbook reducer（进撤销历史，可整轮回滚）。

import type { AgentSkill, ToolExecution } from '@chaoffice/agent-core'
import type { AgentToolCall, AgentToolDef } from '@chaoffice/agent-core'
import type { SheetOp, XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
import {
  ALL_SKELETONS,
  ALL_STRUCTURES,
  MARKER_GROUPS,
  SMART_PALETTES,
  VARIATION_MODES,
  skeletonConfigPatch,
  makeUid,
  type SmartVariationMode,
} from '../chamind/theme'
import { t } from '../i18n/locale'
import type { StringKey } from '../i18n/locale'
import type { ChamindTopicStyle, SheetWithExtras } from '../chamind/theme'

/** chaMind 写在 topic 上的扩展字段（与 App 内的写法同口径） */
type TopicWithExtras = XMindTopic & {
  chamindStyle?: ChamindTopicStyle
  todo?: { enabled: boolean; checked: boolean }
}

/** 导图访问面：App 用 workbook 实现，skill 只认这个接口 */
export interface ChamindDocAccess {
  getSheet(): XMindSheet
  /** 主选中主题 id（多选时取最后一个）；null = 无选中 */
  getSelectedId(): string | null
  /** 用户消息指向的选中主题（非中心主题才有效）；null = 没有可引用的选中 */
  getSelectionScope(): { title: string; notes?: string } | null
  getFilePath(): string | null
  /** 结构化编辑当前画布（draft 变更，进撤销历史） */
  mutate(recipe: (draft: XMindSheet) => void): void
  /** 一条 reducer op（进撤销历史）；false = 被 reducer 拒绝 */
  applyOp(op: SheetOp): boolean
  /** 整图替换：新根树 + 可选结构/配色；返回新的中心主题 id */
  replaceMap(opts: {
    root: XMindTopic
    structureClass: string
    paletteId?: string
    variation?: SmartVariationMode
  }): string
  select(id: string | null): void
}

const MAX_TITLE = 80
/** 一次 add_topics 最多写入的节点数（含嵌套） */
const MAX_TOPICS_PER_CALL = 60
/** build_map 是整图生成，额度单独给 */
const MAX_TOPICS_PER_MAP = 400
const MAX_DEPTH = 4
const OUTLINE_MAX_LINES = 400

const SYSTEM_PROMPT = `## Mind map editing (chaMind)
The document is a mind map: a tree of topics. Every topic has a stable id; the outline tool prints it in brackets before the title, e.g. \`- [id] Title\`. Use those ids to address topics.
- Call get_outline when you need the current structure (ids, titles, nesting). Re-read it when you are unsure or the user edited the map by hand.
- To add content, call add_topics with nested \`topics\` (up to 3 levels each call). Titles are short phrases (2-12 words), never sentences; sibling topics share one grammatical form and one level of detail.
- build_map replaces the whole map with a new tree. Use it whenever the user asks for a map from a topic, an outline or pasted material ("做一张关于…的导图"). Give it a complete, well-balanced tree (3-7 main branches, each with 2-5 sub-topics).
- update_topic edits one topic in place (title / notes / labels / marker / link / style); delete_topics removes topics (never the central topic); move_topic re-parents a topic.
- set_structure and set_style change the layout or the color scheme without touching the content; decorate adds a summary or a boundary over a run of consecutive siblings (0-based child indices).
- The current selection is described in the context block. "这个主题 / 当前主题 / it" refers to the selected topic when one exists.
- Act, don't narrate: write the requested content into the map with tools, then answer in one or two short sentences. Never paste the whole map into the reply.
- In replies you may point at topics as markdown links: \`[标题](chamindnav://<topicId>)\` — clicking one selects that topic on the canvas.`

/** 结构别名 → structureClass（模型记不住 org.xmind.ui.* 全名，给短名） */
const STRUCTURE_ALIASES: Record<string, string> = {
  mindmap: 'org.xmind.ui.map.unbalanced',
  'map-unbalanced': 'org.xmind.ui.map.unbalanced',
  clockwise: 'org.xmind.ui.map.clockwise',
  'logic-right': 'org.xmind.ui.logic.right',
  'logic-left': 'org.xmind.ui.logic.left',
  'brace-right': 'org.xmind.ui.brace.right',
  'brace-left': 'org.xmind.ui.brace.left',
  'org-chart-down': 'org.xmind.ui.org-chart.down',
  'org-chart-up': 'org.xmind.ui.org-chart.up',
  'tree-right': 'org.xmind.ui.tree.right',
  'tree-left': 'org.xmind.ui.tree.left',
  'fishbone-left': 'org.xmind.ui.fishbone.leftHeaded',
  'fishbone-right': 'org.xmind.ui.fishbone.rightHeaded',
  'timeline-horizontal': 'org.xmind.ui.timeline.horizontal',
  'timeline-vertical': 'org.xmind.ui.timeline.vertical',
  'treetable': 'org.xmind.ui.treetable',
  spreadsheet: 'org.xmind.ui.spreadsheet',
}

const STRUCTURE_NAMES = Object.keys(STRUCTURE_ALIASES).join(', ')
const PALETTE_NAMES = SMART_PALETTES.map((p) => p.id).join(', ')
const VARIATION_NAMES = VARIATION_MODES.map((v) => v.id).join(', ')

// ---- schema helpers ---------------------------------------------------------

/** 节点入参 schema：显式展开到 depth 层（不用 $ref——各家函数调用对 $ref 支持不一） */
function nodeSchema(depth: number): Record<string, unknown> {
  const props: Record<string, unknown> = {
    title: { type: 'string', description: 'Topic title: a short phrase (2-12 words)' },
    notes: { type: 'string', description: 'Optional note shown on the topic' },
  }
  if (depth > 1) props.children = { type: 'array', items: nodeSchema(depth - 1), description: 'Nested sub-topics' }
  return { type: 'object', properties: props, required: ['title'] }
}

const ID = { type: 'string', description: 'Topic id as printed by get_outline, e.g. "main-abc123"' }

const TOOLS: AgentToolDef[] = [
  {
    name: 'get_outline',
    description: 'Read the current mind map as an indented outline with topic ids. Optional topic_id limits the read to that subtree; max_depth limits nesting (default 4).',
    inputSchema: {
      type: 'object',
      properties: {
        topic_id: { ...ID },
        max_depth: { type: 'integer', minimum: 1, maximum: 8, description: 'Nesting limit, default 4' },
      },
    },
  },
  {
    name: 'add_topics',
    description: 'Add child topics under an existing topic (use the central topic id to add main branches). Nested children create whole subtrees in one call.',
    inputSchema: {
      type: 'object',
      properties: {
        parent_id: { ...ID, description: 'Topic that receives the new children' },
        index: { type: 'integer', minimum: 0, description: 'Insert position among the existing children (default: append)' },
        topics: { type: 'array', items: nodeSchema(3), description: 'Topics to add (each may carry nested children)' },
      },
      required: ['parent_id', 'topics'],
    },
  },
  {
    name: 'update_topic',
    description: 'Edit one existing topic in place: any subset of title, notes, labels, marker, link, task state and style fields.',
    inputSchema: {
      type: 'object',
      properties: {
        topic_id: { ...ID },
        title: { type: 'string', description: 'New title (a short phrase)' },
        notes: { type: 'string', description: 'New note body ("") clears it' },
        labels: { type: 'array', items: { type: 'string' }, description: 'Replace the labels' },
        marker_id: {
          type: 'string',
          description: `Marker to attach, one per group. Groups: ${MARKER_GROUPS.map((g) => `${g.key}: ${g.items.map((m) => m.id).join('/')}`).join(' | ')}`,
        },
        clear_markers: { type: 'boolean', description: 'Remove every marker from the topic' },
        href: { type: 'string', description: 'Link URL ("") clears it' },
        done: { type: 'boolean', description: 'Task checkbox state (also enables the checkbox)' },
        fill: { type: 'string', description: 'Topic fill color as #RRGGBB' },
        text_color: { type: 'string', description: 'Title color as #RRGGBB' },
        bold: { type: 'boolean', description: 'Bold title' },
      },
      required: ['topic_id'],
    },
  },
  {
    name: 'delete_topics',
    description: 'Delete topics together with their subtrees. The central topic cannot be deleted.',
    inputSchema: {
      type: 'object',
      properties: { topic_ids: { type: 'array', items: { type: 'string' }, description: 'Topic ids to delete' } },
      required: ['topic_ids'],
    },
  },
  {
    name: 'move_topic',
    description: 'Move a topic (with its subtree) under another parent, or reorder it among its siblings.',
    inputSchema: {
      type: 'object',
      properties: {
        topic_id: { ...ID },
        new_parent_id: { ...ID, description: 'Target parent' },
        index: { type: 'integer', minimum: 0, description: 'Position among the new parent children (default: append)' },
      },
      required: ['topic_id', 'new_parent_id'],
    },
  },
  {
    name: 'build_map',
    description: 'Replace the whole mind map with a new tree. Use for "make a map about …" requests and for turning an outline into a map.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Central topic title' },
        root: { ...nodeSchema(3), description: 'The central topic with its branches' },
        structure: { type: 'string', description: `Layout short name, default mindmap. One of: ${STRUCTURE_NAMES}` },
        palette: { type: 'string', description: `Color palette id (optional). One of: ${PALETTE_NAMES}` },
        variation: { type: 'string', description: `Color variation (optional). One of: ${VARIATION_NAMES}` },
      },
      required: ['root'],
    },
  },
  {
    name: 'set_structure',
    description: 'Change the layout of the whole map or of one branch (mixed structures).',
    inputSchema: {
      type: 'object',
      properties: {
        structure: { type: 'string', description: `One of: ${STRUCTURE_NAMES}` },
        topic_id: { ...ID, description: 'Branch to restyle; omit for the whole map' },
      },
      required: ['structure'],
    },
  },
  {
    name: 'set_style',
    description: 'Change the color scheme of the map, or the fill / title color of one topic. Content is untouched.',
    inputSchema: {
      type: 'object',
      properties: {
        palette: { type: 'string', description: `Color palette id. One of: ${PALETTE_NAMES}` },
        variation: { type: 'string', description: `Light/dark rendering. One of: ${VARIATION_NAMES}` },
        topic_id: { ...ID, description: 'Limit fill/text_color to this topic' },
        fill: { type: 'string', description: 'Topic fill color as #RRGGBB' },
        text_color: { type: 'string', description: 'Title color as #RRGGBB' },
      },
    },
  },
  {
    name: 'decorate',
    description: 'Add a summary or a boundary over a run of consecutive children of one topic (0-based indices, inclusive).',
    inputSchema: {
      type: 'object',
      properties: {
        parent_id: { ...ID },
        kind: { type: 'string', enum: ['summary', 'boundary'] },
        start: { type: 'integer', minimum: 0 },
        end: { type: 'integer', minimum: 0 },
        title: { type: 'string', description: 'Boundary title (summaries take their text from the range)' },
      },
      required: ['parent_id', 'kind', 'start', 'end'],
    },
  },
]

// ---- tree helpers -----------------------------------------------------------

function attached(topic: XMindTopic): XMindTopic[] {
  return topic.children?.attached ?? []
}

function findTopic(root: XMindTopic, id: string): XMindTopic | null {
  if (root.id === id) return root
  for (const c of attached(root)) {
    const hit = findTopic(c, id)
    if (hit) return hit
  }
  for (const c of root.children?.detached ?? []) {
    const hit = findTopic(c, id)
    if (hit) return hit
  }
  return null
}

/** path titles from the root down to the topic (inclusive) */
function pathOf(root: XMindTopic, id: string): string[] | null {
  if (root.id === id) return [root.title]
  for (const c of attached(root)) {
    const sub = pathOf(c, id)
    if (sub) return [root.title, ...sub]
  }
  return null
}

const clip = (s: unknown): string => (typeof s === 'string' ? s.trim().slice(0, MAX_TITLE) : '')

function toTopic(input: unknown, depth: number, counter: { n: number }, cap: number): XMindTopic | null {
  if (counter.n >= cap) return null
  if (!input || typeof input !== 'object') return null
  const rec = input as Record<string, unknown>
  const title = clip(rec.title) || (typeof rec.name === 'string' ? clip(rec.name) : '')
  if (!title) return null
  counter.n += 1
  const topic: XMindTopic = { id: makeUid(depth === 0 ? 'main' : 'sub'), class: 'topic', title }
  const notes = typeof rec.notes === 'string' ? rec.notes.trim() : ''
  if (notes) topic.notes = { plain: { content: notes } }
  if (Array.isArray(rec.children) && depth < MAX_DEPTH - 1) {
    const kids = rec.children.map((c) => toTopic(c, depth + 1, counter, cap)).filter((k): k is XMindTopic => k !== null)
    if (kids.length > 0) topic.children = { attached: kids }
  }
  return topic
}

/** parse the model's node list; stops at the per-call cap */
function parseTopics(raw: unknown, cap = MAX_TOPICS_PER_CALL): { topics: XMindTopic[]; count: number; truncated: boolean } {
  const counter = { n: 0 }
  const list = Array.isArray(raw) ? raw : []
  const topics: XMindTopic[] = []
  for (const item of list) {
    if (counter.n >= cap) break
    const topic = toTopic(item, 0, counter, cap)
    if (topic) topics.push(topic)
  }
  return { topics, count: counter.n, truncated: counter.n >= cap }
}

function outlineText(root: XMindTopic, maxDepth: number): { text: string; lines: number; truncated: boolean } {
  const lines: string[] = []
  let truncated = false
  const walk = (topic: XMindTopic, depth: number): void => {
    if (lines.length >= OUTLINE_MAX_LINES) {
      truncated = true
      return
    }
    const extras = [
      topic.branch === 'folded' ? '(folded)' : '',
      topic.notes?.plain?.content ? `(note: ${topic.notes.plain.content.replace(/\s+/g, ' ').slice(0, 60)})` : '',
      topic.labels?.length ? `{${topic.labels.join(', ')}}` : '',
      topic.markers?.length ? `[${topic.markers.map((m) => m.markerId).join(' ')}]` : '',
      topic.href ? `(link)` : '',
    ].filter(Boolean).join(' ')
    lines.push(`${'  '.repeat(depth)}- [${topic.id}] ${topic.title}${extras ? ` ${extras}` : ''}`)
    if (depth >= maxDepth) {
      if (attached(topic).length > 0) truncated = true
      return
    }
    for (const c of attached(topic)) walk(c, depth + 1)
  }
  walk(root, 0)
  return { text: lines.join('\n'), lines: lines.length, truncated }
}

// ---- executors ---------------------------------------------------------------

type Exec = (access: ChamindDocAccess, call: AgentToolCall) => ToolExecution

const summaryKey: Record<string, StringKey> = {
  get_outline: 'aiToolOutline',
  add_topics: 'aiToolAddTopics',
  update_topic: 'aiToolUpdateTopic',
  delete_topics: 'aiToolDeleteTopics',
  move_topic: 'aiToolMoveTopic',
  build_map: 'aiToolBuildMap',
  set_structure: 'aiToolSetStructure',
  set_style: 'aiToolSetStyle',
  decorate: 'aiToolDecorate',
}

const markerGroupOf = (markerId: string): string | undefined =>
  MARKER_GROUPS.find((g) => g.items.some((x) => x.id === markerId))?.key
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const int = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : undefined
}

function resolveStructure(raw: string): string | null {
  const key = raw.trim().toLowerCase()
  if (ALL_STRUCTURES.some((s) => s.id === key)) return key
  return STRUCTURE_ALIASES[key] ?? null
}

/** root 级结构切换时联动骨架预设（与 Ribbon 的结构菜单同口径） */
function applyStructure(draft: XMindSheet, structureClass: string): void {
  draft.rootTopic.structureClass = structureClass
  const sk = ALL_SKELETONS.find((x) => x.structureClass === structureClass)
  const d = draft as SheetWithExtras
  // 与检查器的结构下拉同口径（skeletonConfigPatch）：标准文件只记骨架编号，不把整套默认配置铺进表里
  d.chamindConfig = sk ? { ...skeletonConfigPatch(draft, sk) } : { ...(d.chamindConfig ?? {}) }
}

const EXEC: Record<string, Exec> = {
  get_outline: (access, call) => {
    const sheet = access.getSheet()
    const rootId = str(call.input.topic_id)
    const start = rootId ? findTopic(sheet.rootTopic, rootId) : sheet.rootTopic
    if (!start) return { output: `topic not found: ${rootId}`, isError: true, summary: t('aiToolInvalidTopic') }
    const depth = Math.min(int(call.input.max_depth) ?? MAX_DEPTH, 8)
    const { text, lines, truncated } = outlineText(start, depth)
    const head = rootId ? `Subtree of "${start.title}":\n` : `Map "${sheet.title}" (${lines} topics shown):\n`
    return {
      output: head + text + (truncated ? '\n(…outline truncated; call again with a topic_id to read a subtree)' : ''),
      mutated: false,
      summary: t('aiToolOutline'),
    }
  },

  add_topics: (access, call) => {
    const parentId = str(call.input.parent_id)
    const sheet = access.getSheet()
    const parent = findTopic(sheet.rootTopic, parentId)
    if (!parent) return { output: `parent topic not found: ${parentId}`, isError: true, summary: t('aiToolInvalidTopic') }
    const { topics, count, truncated } = parseTopics(call.input.topics)
    if (topics.length === 0) return { output: 'no valid topics: every topic needs a non-empty "title"', isError: true, summary: t('aiToolAddTopics') }
    const at = int(call.input.index)
    access.mutate((draft) => {
      const target = findTopic(draft.rootTopic, parentId)
      if (!target) return
      const kids = attached(target).slice()
      if (at !== undefined && at >= 0 && at <= kids.length) kids.splice(at, 0, ...topics)
      else kids.push(...topics)
      target.children = { ...target.children, attached: kids }
      delete target.branch
    })
    access.select(topics[topics.length - 1]!.id)
    return {
      output: `added ${count} topics (${topics.length} at top level) under "${parent.title}"${truncated ? ` (input truncated at ${MAX_TOPICS_PER_CALL} topics)` : ''}; new top-level ids: ${topics.map((x) => x.id).join(', ')}`,
      mutated: true,
      summary: t('aiToolAddTopics'),
    }
  },

  update_topic: (access, call) => {
    const id = str(call.input.topic_id)
    const sheet = access.getSheet()
    const target = findTopic(sheet.rootTopic, id)
    if (!target) return { output: `topic not found: ${id}`, isError: true, summary: t('aiToolInvalidTopic') }
    const fields: string[] = []
    const markerId = str(call.input.marker_id)
    if (markerId && !MARKER_GROUPS.some((g) => g.items.some((m) => m.id === markerId))) {
      return { output: `unknown marker_id "${markerId}"; use one of: ${MARKER_GROUPS.map((g) => g.items.map((m) => m.id).join('/')).join(' | ')}`, isError: true, summary: t('aiToolUpdateTopic') }
    }
    const clearMarkers = call.input.clear_markers === true
    access.mutate((draft) => {
      const topic = findTopic(draft.rootTopic, id) as TopicWithExtras | null
      if (!topic) return
      const title = str(call.input.title)
      if (title) {
        topic.title = title
        fields.push('title')
      }
      if (typeof call.input.notes === 'string') {
        const notes = call.input.notes.trim()
        if (notes) topic.notes = { plain: { content: notes } }
        else delete topic.notes
        fields.push('notes')
      }
      if (Array.isArray(call.input.labels)) {
        const labels = call.input.labels.map(str).filter(Boolean)
        if (labels.length > 0) topic.labels = labels
        else delete topic.labels
        fields.push('labels')
      }
      if (typeof call.input.href === 'string') {
        const href = call.input.href.trim()
        if (href) topic.href = href
        else delete topic.href
        fields.push('href')
      }
      if (markerId || clearMarkers) {
        // 同组互斥：新标记所在组只留这一枚（与 Ribbon 标记面板同规则）
        const group = markerId ? markerGroupOf(markerId) : undefined
        const kept = clearMarkers ? [] : (topic.markers ?? []).filter((m) => (group ? markerGroupOf(m.markerId) !== group : true))
        const next = markerId ? [...kept, { markerId }] : kept
        if (next.length > 0) topic.markers = next
        else delete topic.markers
        fields.push('markers')
      }
      if (typeof call.input.done === 'boolean') {
        topic.todo = { enabled: true, checked: call.input.done }
        fields.push('task')
      }
      const style: ChamindTopicStyle = { ...(topic.chamindStyle ?? {}) }
      const fill = str(call.input.fill)
      if (/^#[0-9a-f]{6}$/i.test(fill)) {
        style.fill = fill
        fields.push('fill')
      }
      const textColor = str(call.input.text_color)
      if (/^#[0-9a-f]{6}$/i.test(textColor)) {
        style.textColor = textColor
        fields.push('text_color')
      }
      if (typeof call.input.bold === 'boolean') {
        style.fontWeight = call.input.bold ? 700 : 400
        fields.push('bold')
      }
      if (Object.keys(style).length > 0) topic.chamindStyle = style
    })
    if (fields.length === 0) return { output: 'nothing to update: pass at least one editable field', isError: true, summary: t('aiToolUpdateTopic') }
    return { output: `updated "${target.title}": ${fields.join(', ')}`, mutated: true, summary: t('aiToolUpdateTopic') }
  },

  delete_topics: (access, call) => {
    const ids = Array.isArray(call.input.topic_ids) ? call.input.topic_ids.map(str).filter(Boolean) : []
    const sheet = access.getSheet()
    const rootId = sheet.rootTopic.id
    const targets = ids.filter((id) => id !== rootId && findTopic(sheet.rootTopic, id))
    if (targets.length === 0) return { output: 'no deletable topics (the central topic cannot be deleted)', isError: true, summary: t('aiToolDeleteTopics') }
    access.select(null)
    access.applyOp({ op: 'delete', topicIds: targets })
    return {
      output: `deleted ${targets.length} topic(s)${targets.length < ids.length ? `; not found or central: ${ids.length - targets.length}` : ''}`,
      mutated: true,
      summary: t('aiToolDeleteTopics'),
    }
  },

  move_topic: (access, call) => {
    const id = str(call.input.topic_id)
    const newParentId = str(call.input.new_parent_id)
    const sheet = access.getSheet()
    const topic = findTopic(sheet.rootTopic, id)
    const parent = findTopic(sheet.rootTopic, newParentId)
    if (!topic || !parent) return { output: `topic not found: ${!topic ? id : newParentId}`, isError: true, summary: t('aiToolInvalidTopic') }
    if (id === sheet.rootTopic.id) return { output: 'the central topic cannot be moved', isError: true, summary: t('aiToolMoveTopic') }
    if (id === newParentId || findTopic(topic, newParentId)) {
      return { output: `cannot move "${topic.title}" under itself or one of its own descendants`, isError: true, summary: t('aiToolMoveTopic') }
    }
    const index = int(call.input.index)
    const ok = access.applyOp({ op: 'move', topicId: id, newParentId, ...(index !== undefined ? { index } : {}) })
    if (!ok) return { output: `cannot move "${topic.title}" under "${parent.title}"`, isError: true, summary: t('aiToolMoveTopic') }
    access.select(id)
    return { output: `moved "${topic.title}" under "${parent.title}"`, mutated: true, summary: t('aiToolMoveTopic') }
  },

  build_map: (access, call) => {
    const rootInput = call.input.root
    const title = clip((rootInput as Record<string, unknown> | null | undefined)?.title)
    if (!title) return { output: 'root needs a non-empty "title"', isError: true, summary: t('aiToolBuildMap') }
    const structureName = str(call.input.structure)
    const structure = structureName ? resolveStructure(structureName) : ALL_STRUCTURES[0]!.id
    if (!structure) return { output: `unknown structure "${structureName}"; use one of: ${STRUCTURE_NAMES}`, isError: true, summary: t('aiToolBuildMap') }
    const palette = str(call.input.palette)
    if (palette && !SMART_PALETTES.some((p) => p.id === palette)) return { output: `unknown palette "${palette}"; use one of: ${PALETTE_NAMES}`, isError: true, summary: t('aiToolBuildMap') }
    const variation = str(call.input.variation) as SmartVariationMode | ''
    if (variation && !VARIATION_MODES.some((v) => v.id === variation)) return { output: `unknown variation "${variation}"; use one of: ${VARIATION_NAMES}`, isError: true, summary: t('aiToolBuildMap') }
    const { topics, count, truncated } = parseTopics([rootInput], MAX_TOPICS_PER_MAP)
    const root = topics[0]
    if (!root) return { output: 'root needs a non-empty "title"', isError: true, summary: t('aiToolBuildMap') }
    const rootId = access.replaceMap({
      root,
      structureClass: structure,
      ...(palette ? { paletteId: palette } : {}),
      ...(variation ? { variation } : {}),
    })
    access.select(rootId)
    return {
      output: `map rebuilt: "${title}" with ${attached(root).length} main branches, ${count} topics in total${truncated ? ' (input truncated)' : ''}; call get_outline for the new topic ids`,
      mutated: true,
      summary: t('aiToolBuildMap'),
    }
  },

  set_structure: (access, call) => {
    const structure = resolveStructure(str(call.input.structure))
    if (!structure) return { output: `unknown structure "${str(call.input.structure)}"; use one of: ${STRUCTURE_NAMES}`, isError: true, summary: t('aiToolSetStructure') }
    const topicId = str(call.input.topic_id)
    const sheet = access.getSheet()
    const target = topicId ? findTopic(sheet.rootTopic, topicId) : sheet.rootTopic
    if (!target) return { output: `topic not found: ${topicId}`, isError: true, summary: t('aiToolInvalidTopic') }
    if (target.id === sheet.rootTopic.id) {
      access.mutate((draft) => applyStructure(draft, structure))
    } else {
      access.applyOp({ op: 'setStructure', topicId: target.id, structureClass: structure })
    }
    return { output: `structure of "${target.title}" set to ${structure}`, mutated: true, summary: t('aiToolSetStructure') }
  },

  set_style: (access, call) => {
    const palette = str(call.input.palette)
    if (palette && !SMART_PALETTES.some((p) => p.id === palette)) return { output: `unknown palette "${palette}"; use one of: ${PALETTE_NAMES}`, isError: true, summary: t('aiToolSetStyle') }
    const variation = str(call.input.variation) as SmartVariationMode | ''
    if (variation && !VARIATION_MODES.some((v) => v.id === variation)) return { output: `unknown variation "${variation}"; use one of: ${VARIATION_NAMES}`, isError: true, summary: t('aiToolSetStyle') }
    const topicId = str(call.input.topic_id)
    const fill = str(call.input.fill)
    const textColor = str(call.input.text_color)
    const sheet = access.getSheet()
    if (topicId && !findTopic(sheet.rootTopic, topicId)) return { output: `topic not found: ${topicId}`, isError: true, summary: t('aiToolInvalidTopic') }
    if (!palette && !variation && !fill && !textColor) return { output: 'nothing to change: pass palette, variation, fill or text_color', isError: true, summary: t('aiToolSetStyle') }
    access.mutate((draft) => {
      const d = draft as SheetWithExtras
      if (palette || variation) {
        // 只在表上实际存下的配置上打补丁（只调明暗变体不该把 themeId 的推导默认值写进标准文件）
        d.chamindConfig = { ...(d.chamindConfig ?? {}), ...(palette ? { themeId: palette } : {}), ...(variation ? { variation } : {}) }
      }
      if ((fill || textColor) && topicId) {
        const topic = findTopic(draft.rootTopic, topicId) as TopicWithExtras | null
        if (!topic) return
        const style: ChamindTopicStyle = { ...(topic.chamindStyle ?? {}) }
        if (/^#[0-9a-f]{6}$/i.test(fill)) style.fill = fill
        if (/^#[0-9a-f]{6}$/i.test(textColor)) style.textColor = textColor
        topic.chamindStyle = style
      }
    })
    return { output: 'style updated', mutated: true, summary: t('aiToolSetStyle') }
  },

  decorate: (access, call) => {
    const parentId = str(call.input.parent_id)
    const kind = str(call.input.kind)
    const start = int(call.input.start)
    const end = int(call.input.end)
    const sheet = access.getSheet()
    const parent = findTopic(sheet.rootTopic, parentId)
    if (!parent) return { output: `parent topic not found: ${parentId}`, isError: true, summary: t('aiToolInvalidTopic') }
    const count = attached(parent).length
    if (start === undefined || end === undefined || start < 0 || end < start || end >= count) {
      return { output: `range ${start}-${end} is invalid; "${parent.title}" has ${count} children (0..${Math.max(count - 1, 0)})`, isError: true, summary: t('aiToolDecorate') }
    }
    const op: SheetOp =
      kind === 'boundary'
        ? { op: 'addBoundary', parentId, start, end, ...(str(call.input.title) ? { title: str(call.input.title) } : {}) }
        : { op: 'addSummary', parentId, start, end }
    const ok = access.applyOp(op)
    if (!ok) return { output: 'the range is already covered by a summary or boundary', isError: true, summary: t('aiToolDecorate') }
    return { output: `${kind} added over children ${start}-${end} of "${parent.title}"`, mutated: true, summary: t('aiToolDecorate') }
  },
}

/** 当前选中主题的上下文块（随每条用户消息附带） */
function selectionContext(access: ChamindDocAccess): string {
  const sheet = access.getSheet()
  const id = access.getSelectedId()
  if (!id) return '## Current selection\n- nothing is selected; "the current topic" has no referent — ask which branch the user means, or act on the whole map.'
  const topic = findTopic(sheet.rootTopic, id)
  if (!topic) return ''
  const path = pathOf(sheet.rootTopic, id)?.join(' / ') ?? topic.title
  const kids = attached(topic)
  const lines = [
    '## Current selection',
    `- Selected topic: "${topic.title}" (id: ${topic.id})`,
    `- Path: ${path}`,
    `- Children (${kids.length}): ${kids.length > 0 ? kids.map((k) => `"${k.title}" [${k.id}]`).join(', ') : '(none — expanding it is a natural next step)'}`,
  ]
  if (topic.notes?.plain?.content) lines.push(`- Notes: ${topic.notes.plain.content.slice(0, 300)}`)
  if (topic.labels?.length) lines.push(`- Labels: ${topic.labels.join(', ')}`)
  return lines.join('\n')
}

/** 浅层大纲（两级分支），让模型不用先调工具就知道整图骨架 */
function skeletonContext(access: ChamindDocAccess): string {
  const sheet = access.getSheet()
  const mains = attached(sheet.rootTopic)
  const lines = [`## Map skeleton (${sheet.rootTopic.title} → ${mains.length} main branches)`]
  mains.slice(0, 12).forEach((m) => {
    const kids = attached(m)
    lines.push(`- [${m.id}] ${m.title}${kids.length > 0 ? ` (${kids.length} sub-topics)` : ''}`)
  })
  if (mains.length > 12) lines.push(`- … ${mains.length - 12} more main branches (call get_outline)`)
  return lines.join('\n')
}

export function createChamindSkill(access: ChamindDocAccess): AgentSkill {
  return {
    id: 'chamind',
    systemPrompt: SYSTEM_PROMPT,
    tools: TOOLS,
    buildContext: () => [skeletonContext(access), selectionContext(access)].filter(Boolean).join('\n\n'),
    executeTool: async (call) => {
      const run = EXEC[call.name]
      if (!run) return { output: `Unknown tool: ${call.name}`, isError: true, summary: call.name }
      try {
        return run(access, call)
      } catch (err) {
        return { output: `tool failed: ${err instanceof Error ? err.message : String(err)}`, isError: true, summary: t(summaryKey[call.name] ?? 'aiToolUpdateTopic') }
      }
    },
  }
}
