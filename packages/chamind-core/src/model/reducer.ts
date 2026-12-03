/**
 * chaMind · single-writes transaction reducer
 *
 * Every mutation of `children.attached` flows through here so that sibling
 * summaries/boundaries keep their `(start,end)` closed ranges in sync, and
 * relationships pointing into deleted subtrees are pruned. All ops are pure:
 * the sheet in, a new sheet out (structuredClone then patch).
 */

import type { XMindRelationship, XMindSheet, XMindTopic, XMindTopicPosition } from '../types'
import { formatRange, parseRange, resolveRange } from '../types'
import { newId } from './topic'

// ---- range maintenance --------------------------------------------------

/** shift ranges after an insertion at `at` (count 1) */
function shiftRangesOnInsert(topic: XMindTopic, at: number): void {
  const bump = (r?: { range: ReturnType<typeof formatRange> }[]) => {
    if (!r) return
    for (const item of r) {
      const [a, b] = parseRange(item.range)
      item.range = formatRange(a >= at ? a + 1 : a, b >= at ? b + 1 : b)
    }
  }
  bump(topic.summaries as never)
  bump(topic.boundaries as never)
}

/** clip/remove ranges after deleting `count` children starting at `at`.
 *  Returns the summary refs whose range collapsed (their entity must go too). */
function clipRangesOnDelete(topic: XMindTopic, at: number, count: number): string[] {
  const deadSummaryIds: string[] = []
  const fix = (r?: Array<{ range: ReturnType<typeof formatRange>; topicId?: string }>, isSummary?: boolean) => {
    if (!r) return
    const keep: typeof r = []
    for (const item of r) {
      let [a, b] = parseRange(item.range)
      // deleted band [at, at+count-1]
      if (b < at) {
        keep.push(item)
        continue
      }
      if (a >= at + count) {
        a -= count
        b -= count
        item.range = formatRange(a, b)
        keep.push(item)
        continue
      }
      // overlap: clip both ends
      const removedBefore = Math.max(0, Math.min(at + count, b + 1) - Math.max(at, a))
      a = a > at ? Math.max(at, a - count) : a
      b = b - removedBefore
      if (a > b || b < at) {
        if (isSummary && item.topicId) deadSummaryIds.push(item.topicId)
        continue
      }
      item.range = formatRange(a, b)
      keep.push(item)
    }
    r.length = 0
    r.push(...keep)
  }
  fix(topic.summaries as never, true)
  fix(topic.boundaries as never)
  return deadSummaryIds
}

function dropSummaryEntities(topic: XMindTopic, ids: string[]): void {
  if (!ids.length) return
  const summary = topic.children?.summary
  if (summary) {
    topic.children!.summary = summary.filter((s) => !ids.includes(s.id))
    if (topic.children!.summary.length === 0) delete topic.children!.summary
  }
}

/** empty decoration arrays carry no information — drop them */
function cleanDecorArrays(topic: XMindTopic): void {
  if (topic.summaries && topic.summaries.length === 0) delete topic.summaries
  if (topic.boundaries && topic.boundaries.length === 0) delete topic.boundaries
}

/** same-parent reorder: map every index through the rotation so ranges keep
 *  framing the same siblings (a boundary over [0,2] still frames all three
 *  after one of them moves to the front). */
function rotateRangesOnMove(topic: XMindTopic, from: number, to: number): void {
  if (from === to) return
  const mapIndex = (i: number): number => {
    if (i === from) return to
    if (to < from && i >= to && i < from) return i + 1
    if (to > from && i > from && i <= to) return i - 1
    return i
  }
  const rotate = (r?: Array<{ range: ReturnType<typeof formatRange> }>) => {
    if (!r) return
    const lo = Math.min(from, to)
    const hi = Math.max(from, to)
    for (const item of r) {
      const [a, b] = parseRange(item.range)
      // a range spanning the whole move window frames the same set of
      // siblings before and after — leave it alone
      if (a <= lo && b >= hi) continue
      const na = mapIndex(a)
      const nb = mapIndex(b)
      item.range = formatRange(Math.min(na, nb), Math.max(na, nb))
    }
  }
  rotate(topic.summaries as never)
  rotate(topic.boundaries as never)
}

function dropRelationships(sheet: XMindSheet, ids: Set<string>): void {
  if (!sheet.relationships?.length || ids.size === 0) return
  sheet.relationships = sheet.relationships.filter((r) => !ids.has(r.end1Id) && !ids.has(r.end2Id))
  if (sheet.relationships.length === 0) delete sheet.relationships
}

function cloneSheet(sheet: XMindSheet): XMindSheet {
  return structuredClone(sheet)
}

// ---- ops ----------------------------------------------------------------

export interface AddChildOp {
  op: 'addChild'
  parentId: string
  title?: string
  index?: number
}
export interface AddSiblingOp {
  op: 'addSibling'
  topicId: string
  title?: string
}
export interface AddDetachedOp {
  op: 'addDetached'
  position: XMindTopicPosition
  title?: string
}
export interface DeleteOp {
  op: 'delete'
  topicIds: string[]
}
export interface SetTitleOp {
  op: 'setTitle'
  topicId: string
  title: string
}
export interface ToggleFoldOp {
  op: 'toggleFold'
  topicId: string
}
export interface FoldAllOp {
  op: 'foldAll'
  topicId: string
  folded: boolean
}
export interface MoveOp {
  op: 'move'
  topicId: string
  newParentId: string
  index?: number
  /** shift a sibling within the same parent */
  asSiblingOnly?: boolean
}
export interface SetStructureOp {
  op: 'setStructure'
  topicId: string
  structureClass: string
}
export interface AddSummaryOp {
  op: 'addSummary'
  parentId: string
  start: number
  end: number
  title?: string
}
export interface AddBoundaryOp {
  op: 'addBoundary'
  parentId: string
  start: number
  end: number
  title?: string
}
export interface RemoveDecorOp {
  op: 'removeDecor'
  parentId: string
  decorId: string
}
export interface AddRelationshipOp {
  op: 'addRelationship'
  end1Id: string
  end2Id: string
  title?: string
}
export interface SetRelationshipTitleOp {
  op: 'setRelationshipTitle'
  relationshipId: string
  title: string
}
export interface RemoveRelationshipOp {
  op: 'removeRelationship'
  relationshipId: string
}
export interface SetNotesOp {
  op: 'setNotes'
  topicId: string
  content: string | null
}
export interface ToggleLabelOp {
  op: 'toggleLabel'
  topicId: string
  label: string
}
export interface SetLabelsOp {
  op: 'setLabels'
  topicId: string
  labels: string[]
}
export interface SetHrefOp {
  op: 'setHref'
  topicId: string
  href: string | null
}
export interface RenameSheetOp {
  op: 'renameSheet'
  title: string
}

export type SheetOp =
  | AddChildOp
  | AddSiblingOp
  | AddDetachedOp
  | DeleteOp
  | SetTitleOp
  | ToggleFoldOp
  | FoldAllOp
  | MoveOp
  | SetStructureOp
  | AddSummaryOp
  | AddBoundaryOp
  | RemoveDecorOp
  | AddRelationshipOp
  | SetRelationshipTitleOp
  | RemoveRelationshipOp
  | SetNotesOp
  | ToggleLabelOp
  | SetLabelsOp
  | SetHrefOp
  | RenameSheetOp

/** Return of a reducer run; `focusId` suggests the topic to select/edit next. */
export interface OpResult {
  sheet: XMindSheet
  ok: boolean
  focusId?: string
  createdId?: string
  error?: string
}

function makeTopic(title: string): XMindTopic {
  return { id: newId('t'), class: 'topic', title }
}

function defaultRoot(title = '中心主题'): XMindTopic {
  return { id: newId('root'), class: 'topic', title, structureClass: 'org.xmind.ui.map.unbalanced' }
}

export function newSheet(title = '未命名导图'): XMindSheet {
  return { id: newId('sheet'), class: 'sheet', title, rootTopic: defaultRoot(title) }
}

/** Run one op against a sheet, returning a NEW sheet (input untouched). */
export function reduceSheet(input: XMindSheet, op: SheetOp): OpResult {
  const sheet = cloneSheet(input)
  const root = sheet.rootTopic
  const fail = (error: string): OpResult => ({ sheet: input, ok: false, error })

  const find = (id: string): XMindTopic | null => {
    const walk = (t: XMindTopic): XMindTopic | null => {
      if (t.id === id) return t
      for (const c of t.children?.attached ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      for (const c of t.children?.detached ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      for (const c of t.children?.summary ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      return null
    }
    return walk(root)
  }

  const findParentAndIndex = (id: string): { parent: XMindTopic; list: 'attached' | 'detached' | 'summary'; index: number } | null => {
    const walk = (parent: XMindTopic): { parent: XMindTopic; list: 'attached' | 'detached' | 'summary'; index: number } | null => {
      for (const [list, arr] of [
        ['attached', parent.children?.attached ?? []],
        ['detached', parent.children?.detached ?? []],
        ['summary', parent.children?.summary ?? []],
      ] as const) {
        const idx = arr.findIndex((c) => c.id === id)
        if (idx >= 0) return { parent, list, index: idx }
      }
      for (const c of parent.children?.attached ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      for (const c of parent.children?.detached ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      return null
    }
    return walk(root)
  }

  switch (op.op) {
    case 'addChild': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const child = makeTopic(op.title ?? '新主题')
      // inherit parent structure: children never redeclare unless explicitly set
      const arr = parent.children?.attached ?? []
      const index = Math.max(0, Math.min(op.index ?? arr.length, arr.length))
      if (!parent.children) parent.children = {}
      parent.children.attached = [...arr.slice(0, index), child, ...arr.slice(index)]
      shiftRangesOnInsert(parent, index)
      return { sheet, ok: true, focusId: child.id, createdId: child.id }
    }

    case 'addSibling': {
      if (op.topicId === root.id) return fail('root has no siblings')
      const ref = findParentAndIndex(op.topicId)
      if (!ref) return fail('topic not found')
      if (ref.list !== 'attached') return fail('only attached topics take siblings')
      const sibling = makeTopic(op.title ?? '新主题')
      const arr = ref.parent.children!.attached!
      const index = ref.index + 1
      ref.parent.children!.attached = [...arr.slice(0, index), sibling, ...arr.slice(index)]
      shiftRangesOnInsert(ref.parent, index)
      return { sheet, ok: true, focusId: sibling.id, createdId: sibling.id }
    }

    case 'addDetached': {
      const node = makeTopic(op.title ?? '自由主题')
      node.position = op.position
      if (!root.children) root.children = {}
      root.children.detached = [...(root.children.detached ?? []), node]
      return { sheet, ok: true, focusId: node.id, createdId: node.id }
    }

    case 'delete': {
      const ids = new Set(op.topicIds)
      if (ids.has(root.id)) return fail('cannot delete the central topic')
      // expand to subtrees (deleting a parent removes its whole branch)
      const all = new Set(ids)
      const collect = (x: XMindTopic): void => {
        for (const c of x.children?.attached ?? []) {
          all.add(c.id)
          collect(c)
        }
        for (const c of x.children?.detached ?? []) {
          all.add(c.id)
          collect(c)
        }
      }
      for (const id of ids) {
        const t = find(id)
        if (t) collect(t)
      }
      // delete one target at a time so each range fix sees a consistent list
      const targets = [...ids]
      for (const id of targets) {
        if (all.has(id) === false) continue
        const ref = findParentAndIndex(id)
        if (!ref) continue
        const { parent, list, index } = ref
        if (list === 'attached') {
          const removed = parent.children!.attached!.filter((c) => all.has(c.id))
          parent.children!.attached = parent.children!.attached!.filter((c) => !all.has(c.id))
          const dead = clipRangesOnDelete(parent, index, removed.length)
          dropSummaryEntities(parent, dead)
        } else if (list === 'detached') {
          root.children!.detached = root.children!.detached!.filter((c) => !all.has(c.id))
        } else {
          root.children!.summary = root.children!.summary!.filter((c) => !all.has(c.id))
          // drop any summary ref that pointed at it
          const purgeRefs = (t: XMindTopic): void => {
            if (t.summaries) t.summaries = t.summaries.filter((s) => !all.has(s.topicId))
            for (const c of t.children?.attached ?? []) purgeRefs(c)
          }
          purgeRefs(root)
        }
        cleanDecorArrays(parent)
        if (
          (parent.children?.attached?.length ?? 0) === 0 &&
          (parent.children?.detached?.length ?? 0) === 0 &&
          (parent.children?.summary?.length ?? 0) === 0
        ) {
          delete parent.children
        }
      }
      dropRelationships(sheet, all)
      return { sheet, ok: true }
    }

    case 'setTitle': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      t.title = op.title
      return { sheet, ok: true }
    }

    case 'toggleFold': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      if (t.branch === 'folded') delete t.branch
      else if ((t.children?.attached?.length ?? 0) > 0) t.branch = 'folded'
      return { sheet, ok: true }
    }

    case 'foldAll': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      const apply = (x: XMindTopic, depth: number): void => {
        if ((x.children?.attached?.length ?? 0) === 0) return
        if (depth >= 1) {
          if (op.folded) x.branch = 'folded'
          else delete x.branch
        }
        for (const c of x.children?.attached ?? []) apply(c, depth + 1)
      }
      delete t.branch
      for (const c of t.children?.attached ?? []) apply(c, 1)
      return { sheet, ok: true }
    }

    case 'move': {
      const moving = find(op.topicId)
      if (!moving) return fail('topic not found')
      if (moving.id === root.id) return fail('cannot move the central topic')
      // prevent moving into own subtree
      const inSubtree = (x: XMindTopic): boolean => {
        if (x.id === op.newParentId) return true
        return (x.children?.attached ?? []).some(inSubtree) || (x.children?.detached ?? []).some(inSubtree)
      }
      if (inSubtree(moving)) return fail('cannot move a topic into its own subtree')

      // detach from current parent first (with range fix)
      const ref = findParentAndIndex(moving.id)
      if (!ref) return fail('topic not found')
      // resolve the destination before detaching (index against the full list)
      const targetBefore = find(op.newParentId)
      if (!targetBefore) return fail('target parent not found')
      const arrBefore = targetBefore.children?.attached ?? []
      const index = Math.max(0, Math.min(op.index ?? arrBefore.length, arrBefore.length))
      const sameParentAttached =
        ref.list === 'attached' && targetBefore.id === ref.parent.id

      if (sameParentAttached) {
        rotateRangesOnMove(ref.parent, ref.index, index)
        ref.parent.children!.attached = ref.parent.children!.attached!.filter((c) => c.id !== moving.id)
      } else if (ref.list === 'attached') {
        ref.parent.children!.attached = ref.parent.children!.attached!.filter((c) => c.id !== moving.id)
        const dead = clipRangesOnDelete(ref.parent, ref.index, 1)
        dropSummaryEntities(ref.parent, dead)
      } else if (ref.list === 'detached') {
        root.children!.detached = root.children!.detached!.filter((c) => c.id !== moving.id)
      }

      const target = find(op.newParentId)
      if (!target) return fail('target parent not found')
      const arr = target.children?.attached ?? []
      const finalIndex = sameParentAttached ? index : Math.max(0, Math.min(index, arr.length))
      if (!target.children) target.children = {}
      target.children.attached = [...arr.slice(0, finalIndex), moving, ...arr.slice(finalIndex)]
      if (!sameParentAttached) shiftRangesOnInsert(target, finalIndex)
      return { sheet, ok: true, focusId: moving.id }
    }

    case 'setStructure': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      t.structureClass = op.structureClass
      return { sheet, ok: true }
    }

    case 'addSummary': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const count = parent.children?.attached?.length ?? 0
      const range = resolveRange(formatRange(op.start, op.end), count)
      if (!range) return fail('summary range out of bounds')
      const entity = makeTopic(op.title ?? '概要')
      if (!parent.children) parent.children = {}
      parent.children.summary = [...(parent.children.summary ?? []), entity]
      parent.summaries = [
        ...(parent.summaries ?? []),
        { id: newId('sum'), range: formatRange(range[0], range[1]), topicId: entity.id },
      ]
      return { sheet, ok: true, focusId: entity.id, createdId: entity.id }
    }

    case 'addBoundary': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const count = parent.children?.attached?.length ?? 0
      const range = resolveRange(formatRange(op.start, op.end), count)
      if (!range) return fail('boundary range out of bounds')
      parent.boundaries = [
        ...(parent.boundaries ?? []),
        { id: newId('bnd'), range: formatRange(range[0], range[1]), title: op.title },
      ]
      return { sheet, ok: true }
    }

    case 'removeDecor': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const deadSummaries: string[] = []
      if (parent.summaries) {
        const hit = parent.summaries.find((s) => s.id === op.decorId)
        if (hit) deadSummaries.push(hit.topicId)
        parent.summaries = parent.summaries.filter((s) => s.id !== op.decorId)
        if (parent.summaries.length === 0) delete parent.summaries
      }
      if (parent.boundaries) {
        parent.boundaries = parent.boundaries.filter((b) => b.id !== op.decorId)
        if (parent.boundaries.length === 0) delete parent.boundaries
      }
      dropSummaryEntities(parent, deadSummaries)
      return { sheet, ok: true }
    }

    case 'addRelationship': {
      if (!find(op.end1Id) || !find(op.end2Id)) return fail('relationship endpoint not found')
      if (op.end1Id === op.end2Id) return fail('cannot link a topic to itself')
      const rel: XMindRelationship = { id: newId('rel'), end1Id: op.end1Id, end2Id: op.end2Id }
      if (op.title) rel.title = op.title
      sheet.relationships = [...(sheet.relationships ?? []), rel]
      return { sheet, ok: true }
    }

    case 'setRelationshipTitle': {
      const rel = (sheet.relationships ?? []).find((r) => r.id === op.relationshipId)
      if (!rel) return fail('relationship not found')
      if (op.title) rel.title = op.title
      else delete rel.title
      return { sheet, ok: true }
    }

    case 'removeRelationship': {
      sheet.relationships = (sheet.relationships ?? []).filter((r) => r.id !== op.relationshipId)
      if ((sheet.relationships?.length ?? 0) === 0) delete sheet.relationships
      return { sheet, ok: true }
    }

    case 'setNotes': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      if (op.content == null || op.content === '') delete t.notes
      else t.notes = { plain: { content: op.content } }
      return { sheet, ok: true }
    }

    case 'toggleLabel': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      const labels = new Set(t.labels ?? [])
      if (labels.has(op.label)) labels.delete(op.label)
      else labels.add(op.label)
      if (labels.size === 0) delete t.labels
      else t.labels = [...labels]
      return { sheet, ok: true }
    }

    case 'setLabels': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      const labels = op.labels.map((l) => l.trim()).filter(Boolean)
      if (labels.length === 0) delete t.labels
      else t.labels = [...new Set(labels)]
      return { sheet, ok: true }
    }

    case 'setHref': {
      const t = find(op.topicId)
      if (!t) return fail('topic not found')
      if (op.href == null || op.href === '') delete t.href
      else t.href = op.href
      return { sheet, ok: true }
    }

    case 'renameSheet': {
      sheet.title = op.title
      return { sheet, ok: true }
    }

    default:
      return fail(`unknown op ${(op as { op: string }).op}`)
  }
}

/** A brand-new workbook payload (single sheet) for the "新建" path. */
export function blankWorkbook(): XMindSheet[] {
  return [newSheet('未命名导图')]
}
