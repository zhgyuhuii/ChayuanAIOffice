// src/renderer/chamind/use-workbook.ts
// chaMind workbook store: multi-sheet + multi-selection + outliner/zen/pitch + undo/redo
// LOCAL(2026-12-04): launcher 屏退役（「新建」改为编辑页上的模板弹窗），screen 状态删除；
// 新增 restoreSheets —— AI 面板整轮回滚的落点（替换全部画布并进撤销历史）。
import { useCallback, useMemo, useReducer } from 'react'
import { reduceSheet, type SheetOp, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import { createStandardSheet, type ChamindTopicStyle } from './theme'
import { t } from '../i18n/locale'
const UNDO_CAP = 100
export interface EditingState {
id: string
initialText?: string
}
export interface EditorState {
viewMode: 'mindmap' | 'outliner'
inspectorOpen: boolean
zenMode: boolean
pitchMode: boolean
sheets: XMindSheet[]
activeSheet: number
past: XMindSheet[][]
future: XMindSheet[][]
selectedIds: string[]
selectedRelId: string | null
/** 1205/4-6.md：被选中的外框（改名 / 删除的落点）。与主题、联系线三选一 */
selectedBoundary: { parentId: string; id: string } | null
editing: EditingState | null
linkingFrom: string | null
/** 收割 11.md：样式剪贴板（复制/粘贴/重置样式闭环） */
copiedStyle: ChamindTopicStyle | null
/** 收割 14.md：分支聚焦（只显示该子树） */
focusRootId: string | null
revision: number
}
export type EditorAction =
| { type: 'setViewMode'; viewMode: 'mindmap' | 'outliner' }
| { type: 'toggleInspector'; open?: boolean }
| { type: 'setZenMode'; on: boolean }
| { type: 'setPitchMode'; on: boolean }
| { type: 'load'; sheets: XMindSheet[] }
| { type: 'reset'; sheets?: XMindSheet[] }
/** AI 回滚：整体换回某一快照的画布集（选中项清空，进撤销历史） */
| { type: 'restoreSheets'; sheets: XMindSheet[]; activeSheet: number }
| { type: 'op'; op: SheetOp; select?: string | null; edit?: boolean }
| { type: 'mutateSheet'; recipe: (draft: XMindSheet) => void; recordHistory?: boolean }
| { type: 'selectSheet'; index: number }
| { type: 'addSheet'; title?: string }
| { type: 'duplicateSheet'; index: number }
| { type: 'deleteSheet'; index: number }
| { type: 'renameSheetByIndex'; index: number; title: string }
| { type: 'undo' }
| { type: 'redo' }
| { type: 'select'; id: string | null }
| { type: 'toggleSelect'; id: string }
| { type: 'setSelection'; ids: string[] }
| { type: 'setCopiedStyle'; style: ChamindTopicStyle | null }
| { type: 'setFocusRoot'; topicId: string | null }
| { type: 'selectRelationship'; id: string | null }
| { type: 'selectBoundary'; target: { parentId: string; id: string } | null }
| { type: 'setEditing'; editing: EditingState | null }
| { type: 'setLinking'; from: string | null }
export function initialEditorState(sheets?: XMindSheet[]): EditorState {
const initialSheets = sheets && sheets.length > 0 ? sheets : [createStandardSheet()]
const rootId = initialSheets[0]!.rootTopic.id
return {
viewMode: 'mindmap',
inspectorOpen: true,
zenMode: false,
pitchMode: false,
sheets: initialSheets,
activeSheet: 0,
past: [],
future: [],
selectedIds: [rootId],
selectedRelId: null,
selectedBoundary: null,
editing: null,
linkingFrom: null,
copiedStyle: null,
focusRootId: null,
revision: 0,
}
}
function activeSheetOf(state: EditorState): XMindSheet {
return state.sheets[state.activeSheet] ?? state.sheets[0] ?? createStandardSheet()
}
function cloneSubtreeWithFreshIds(topic: XMindTopic): XMindTopic {
const copy = structuredClone(topic)
const reId = (node: XMindTopic): void => {
node.id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
for (const c of node.children?.attached ?? []) reId(c)
for (const c of node.children?.detached ?? []) reId(c)
for (const c of node.children?.summary ?? []) reId(c)
}
reId(copy)
return copy
}
function applyOp(state: EditorState, action: Extract<EditorAction, { type: 'op' }>): EditorState {
const sheet = activeSheetOf(state)
const result = reduceSheet(sheet, action.op)
if (!result.ok) return state
const sheets = [...state.sheets]
sheets[state.activeSheet] = result.sheet
const focus =
action.select === null
? []
: action.select
? [action.select]
: result.createdId
? [result.createdId]
: result.focusId
? [result.focusId]
: state.selectedIds
const editTarget = result.createdId ?? result.focusId
return {
...state,
sheets,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
selectedIds: focus,
selectedRelId: null,
selectedBoundary: null,
editing: action.edit && editTarget ? { id: editTarget, initialText: '' } : state.editing,
linkingFrom: null,
revision: state.revision + 1,
}
}
export function editorReducer(state: EditorState, action: EditorAction): EditorState {
switch (action.type) {
case 'setViewMode':
return { ...state, viewMode: action.viewMode, editing: null, linkingFrom: null }
case 'toggleInspector':
return { ...state, inspectorOpen: action.open ?? !state.inspectorOpen }
case 'setZenMode':
return { ...state, zenMode: action.on }
case 'setPitchMode':
return { ...state, pitchMode: action.on }
case 'load':
return { ...initialEditorState(action.sheets), revision: state.revision + 1 }
case 'reset':
return { ...initialEditorState(action.sheets), revision: state.revision + 1 }
case 'restoreSheets': {
const nextActive = Math.max(0, Math.min(action.activeSheet, action.sheets.length - 1))
return {
...state,
sheets: action.sheets,
activeSheet: nextActive,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
selectedIds: [],
selectedRelId: null,
selectedBoundary: null,
editing: null,
linkingFrom: null,
revision: state.revision + 1,
}
}
case 'op':
return applyOp(state, action)
case 'mutateSheet': {
const current = activeSheetOf(state)
const draft = structuredClone(current)
action.recipe(draft)
const sheets = [...state.sheets]
sheets[state.activeSheet] = draft
const record = action.recordHistory !== false
return {
...state,
sheets,
past: record ? [...state.past, state.sheets].slice(-UNDO_CAP) : state.past,
future: record ? [] : state.future,
revision: state.revision + 1,
}
}
case 'selectSheet': {
const idx = Math.max(0, Math.min(action.index, state.sheets.length - 1))
const target = state.sheets[idx]!
return {
...state,
activeSheet: idx,
selectedIds: [target.rootTopic.id],
selectedRelId: null,
selectedBoundary: null,
editing: null,
linkingFrom: null,
revision: state.revision + 1,
}
}
case 'addSheet': {
const nextIndex = state.sheets.length
const created = createStandardSheet({
sheetTitle: action.title ?? t('sbSheetN', { n: nextIndex + 1 }),
})
const sheets = [...state.sheets, created]
return {
...state,
sheets,
activeSheet: nextIndex,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
selectedIds: [created.rootTopic.id],
selectedRelId: null,
selectedBoundary: null,
editing: null,
revision: state.revision + 1,
}
}
case 'duplicateSheet': {
const src = state.sheets[action.index]
if (!src) return state
const cloned = structuredClone(src)
cloned.id = `sheet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
cloned.title = t('sheetCopySuffix', { n: src.title })
cloned.rootTopic = cloneSubtreeWithFreshIds(src.rootTopic)
delete cloned.relationships
const sheets = [
...state.sheets.slice(0, action.index + 1),
cloned,
...state.sheets.slice(action.index + 1),
]
return {
...state,
sheets,
activeSheet: action.index + 1,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
selectedIds: [cloned.rootTopic.id],
selectedRelId: null,
selectedBoundary: null,
editing: null,
revision: state.revision + 1,
}
}
case 'deleteSheet': {
if (state.sheets.length <= 1) return state
const sheets = state.sheets.filter((_, i) => i !== action.index)
const nextActive = Math.max(0, Math.min(state.activeSheet, sheets.length - 1))
return {
...state,
sheets,
activeSheet: nextActive,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
selectedIds: [sheets[nextActive]!.rootTopic.id],
selectedRelId: null,
selectedBoundary: null,
editing: null,
revision: state.revision + 1,
}
}
case 'renameSheetByIndex': {
const target = state.sheets[action.index]
const trimmed = action.title.trim()
if (!target || !trimmed) return state
const sheets = [...state.sheets]
sheets[action.index] = { ...target, title: trimmed }
return {
...state,
sheets,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future: [],
revision: state.revision + 1,
}
}
case 'undo': {
if (state.past.length === 0) return state
const past = [...state.past]
const previous = past.pop()!
const nextIdx = Math.min(state.activeSheet, previous.length - 1)
return {
...state,
sheets: previous,
activeSheet: nextIdx,
past,
future: [state.sheets, ...state.future].slice(0, UNDO_CAP),
selectedIds: [],
selectedRelId: null,
selectedBoundary: null,
editing: null,
linkingFrom: null,
revision: state.revision + 1,
}
}
case 'redo': {
if (state.future.length === 0) return state
const future = [...state.future]
const next = future.shift()!
const nextIdx = Math.min(state.activeSheet, next.length - 1)
return {
...state,
sheets: next,
activeSheet: nextIdx,
past: [...state.past, state.sheets].slice(-UNDO_CAP),
future,
selectedIds: [],
selectedRelId: null,
selectedBoundary: null,
editing: null,
linkingFrom: null,
revision: state.revision + 1,
}
}
case 'select':
return {
...state,
selectedIds: action.id ? [action.id] : [],
selectedRelId: null,
selectedBoundary: null,
editing: null,
}
case 'toggleSelect': {
const exists = state.selectedIds.includes(action.id)
const nextIds = exists
? state.selectedIds.filter((x) => x !== action.id)
: [...state.selectedIds, action.id]
return { ...state, selectedIds: nextIds, selectedRelId: null, selectedBoundary: null, editing: null }
}
case 'setSelection':
return { ...state, selectedIds: [...new Set(action.ids)], selectedRelId: null, selectedBoundary: null, editing: null }
case 'setCopiedStyle':
return { ...state, copiedStyle: action.style }
case 'setFocusRoot':
return { ...state, focusRootId: action.topicId, selectedIds: [], selectedRelId: null, selectedBoundary: null, editing: null }
case 'selectRelationship':
return { ...state, selectedRelId: action.id, selectedIds: [], selectedBoundary: null, editing: null }
case 'selectBoundary':
return { ...state, selectedBoundary: action.target, selectedIds: [], selectedRelId: null, editing: null }
case 'setEditing':
return { ...state, editing: action.editing }
case 'setLinking':
return { ...state, linkingFrom: action.from }
default:
return state
}
}
export interface WorkbookApi {
state: EditorState
sheet: XMindSheet
selection: string | null
selectedIds: string[]
dispatch: React.Dispatch<EditorAction>
run: (op: SheetOp, opts?: { select?: string | null; edit?: boolean }) => void
mutateSheet: (recipe: (draft: XMindSheet) => void, recordHistory?: boolean) => void
indentTopic: (topicId: string) => void
outdentTopic: (topicId: string) => void
canUndo: boolean
canRedo: boolean
}
export function useWorkbook(): WorkbookApi {
const [state, dispatch] = useReducer(editorReducer, undefined, () => initialEditorState())
const sheet = state.sheets[state.activeSheet] ?? state.sheets[0]!
const selection = state.selectedIds.length > 0 ? state.selectedIds[state.selectedIds.length - 1]! : null
const run = useCallback(
(op: SheetOp, opts?: { select?: string | null; edit?: boolean }) => {
dispatch({ type: 'op', op, ...opts })
},
[dispatch],
)
const mutateSheet = useCallback(
(recipe: (draft: XMindSheet) => void, recordHistory = true) => {
dispatch({ type: 'mutateSheet', recipe, recordHistory })
},
[dispatch],
)
const indentTopic = useCallback(
(topicId: string) => {
const ctx = findAttachedParent(sheet.rootTopic, topicId)
if (!ctx || ctx.index <= 0) return
const prevSibling = ctx.siblings[ctx.index - 1]
if (!prevSibling) return
const targetIdx = prevSibling.children?.attached?.length ?? 0
dispatch({
type: 'op',
op: { op: 'move', topicId, newParentId: prevSibling.id, index: targetIdx },
select: topicId,
})
},
[sheet.rootTopic],
)
const outdentTopic = useCallback(
(topicId: string) => {
const ctx = findAttachedParent(sheet.rootTopic, topicId)
if (!ctx || ctx.parent.id === sheet.rootTopic.id) return
const grandCtx = findAttachedParent(sheet.rootTopic, ctx.parent.id)
if (!grandCtx) return
dispatch({
type: 'op',
op: { op: 'move', topicId, newParentId: grandCtx.parent.id, index: grandCtx.index + 1 },
select: topicId,
})
},
[sheet.rootTopic],
)
return useMemo(
() => ({
state,
sheet,
selection,
selectedIds: state.selectedIds,
dispatch,
run,
mutateSheet,
indentTopic,
outdentTopic,
canUndo: state.past.length > 0,
canRedo: state.future.length > 0,
}),
[state, sheet, selection, run, mutateSheet, indentTopic, outdentTopic],
)
}
function findAttachedParent(
root: XMindTopic,
targetId: string,
): { parent: XMindTopic; siblings: XMindTopic[]; index: number } | null {
const attached = root.children?.attached ?? []
const idx = attached.findIndex((c) => c.id === targetId)
if (idx >= 0) return { parent: root, siblings: attached, index: idx }
for (const c of attached) {
const hit = findAttachedParent(c, targetId)
if (hit) return hit
}
// 概要主题是真实主题，它的子主题也要能缩进（Tab 落到上一个同级之下）。
// 只下钻、不在这里匹配概要实体本身——否则对概要实体按 Tab 会把它挪进另一个概要的子级，
// 而 summaries[] 里对它的引用还指着原位（悬空）
for (const s of root.children?.summary ?? []) {
const hit = findAttachedParent(s, targetId)
if (hit) return hit
}
return null
}
