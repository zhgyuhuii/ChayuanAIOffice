/**
 * chaMind · single-writes transaction reducer
 *
 * Every mutation of `children.attached` flows through here so that sibling
 * summaries/boundaries keep their `(start,end)` closed ranges in sync, and
 * relationships pointing into deleted subtrees are pruned. All ops are pure:
 * the sheet in, a new sheet out (structuredClone then patch).
 */

import type { XMindRelationship, XMindSheet, XMindTopic, XMindTopicPosition } from '../types'
import { formatRange, isMasterRange, parseRange, resolveRange } from '../types'
import { newId } from './topic'
import { coreDefaultTitle } from '../core-defaults'

// ---- range maintenance --------------------------------------------------

/** shift ranges after inserting `count` children at `at` */
function shiftRangesOnInsert(topic: XMindTopic, at: number, count = 1): void {
  const bump = (r?: { range: ReturnType<typeof formatRange> }[]) => {
    if (!r) return
    for (const item of r) {
      // master（全部子主题）在增删后仍是全部——不改写
      if (isMasterRange(item.range)) continue
      const [a, b] = parseRange(item.range)
      item.range = formatRange(a >= at ? a + count : a, b >= at ? b + count : b)
    }
  }
  bump(topic.summaries as never)
  bump(topic.boundaries as never)
}

/** 子树里启用了待办的主题数 / 已完成数（不含自身） */
function todoStatOfDescendants(topic: XMindTopic): { done: number; total: number } {
  let done = 0
  let total = 0
  const walk = (t: XMindTopic): void => {
    // 概要主题及其子树算在所属分支里（与渲染层 computeTodoProgressMap 同口径）
    for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
      if (c.todo?.enabled) {
        total += 1
        if (c.todo.checked) done += 1
      }
      walk(c)
    }
  }
  walk(topic)
  return { done, total }
}

/**
 * 深拷贝一棵子树并重签全部 id。区间类装饰（概要 / 外框）引用的是「兄弟下标 + 实体 id」，
 * 离开原位置后不再对应——粘贴 / 克隆出来的副本一律不带，内容（标题 / 标记 / 待办 / 笔记 / 图片 / 样式）保留。
 */
function cloneSubtreeFresh(topic: XMindTopic, opts?: { keepPosition?: boolean }): XMindTopic {
  const copy = structuredClone(topic)
  const reId = (t: XMindTopic): void => {
    t.id = newId('t')
    delete t.summaries
    delete t.boundaries
    if (t.children) delete t.children.summary
    for (const c of t.children?.attached ?? []) reId(c)
    for (const c of t.children?.detached ?? []) reId(c)
    // 气泡标注（children.callout）是真实子主题：副本必须重签 id，否则文件里出现重复 id
    for (const c of t.children?.callout ?? []) reId(c)
  }
  reId(copy)
  // 粘出来的内容要看得见：副本根不再折叠；落到 attached 树里时也不再是自由位
  delete copy.branch
  if (!opts?.keepPosition) delete copy.position
  return copy
}

/** clip/remove ranges after deleting `count` children starting at `at`.
 *  Returns the summary refs whose range collapsed (their entity must go too). */
function clipRangesOnDelete(topic: XMindTopic, at: number, count: number): string[] {
  const deadSummaryIds: string[] = []
  const fix = (r?: Array<{ range: ReturnType<typeof formatRange>; topicId?: string }>, isSummary?: boolean) => {
    if (!r) return
    const keep: typeof r = []
    for (const item of r) {
      if (isMasterRange(item.range)) {
        keep.push(item)
        continue
      }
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
      if (isMasterRange(item.range)) continue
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
export interface SetPositionOp {
  op: 'setPosition'
  topicId: string
  /** free position relative to the root (floating topics) */
  x: number
  y: number
}
export interface DetachTopicOp {
  op: 'detachTopic'
  topicId: string
  /** drop position relative to the root */
  x: number
  y: number
}
export interface InsertParentOp {
  op: 'insertParent'
  topicId: string
  title?: string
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

export interface SetTodoOp {
  op: 'setTodo'
  topicId: string
  /** 设置是否启用复选框（缺省不改） */
  enable?: boolean
  /** 设置完成态（缺省翻转）。主题自身未启用待办但下属有待办时，作用对象 = 全部下属待办 */
  checked?: boolean
  /** 勾选 / 取消父任务时是否级联下属待办（默认级联） */
  cascade?: boolean
}

export interface InsertTopicsOp {
  op: 'insertTopics'
  parentId: string
  index?: number
  /** 待插入子树：复制后重签全部 id（粘贴 / 拖入 / 文本转导图的落点） */
  topics: XMindTopic[]
}

export interface DuplicateOp {
  op: 'duplicate'
  topicId: string
}

export interface SetBoundaryTitleOp {
  op: 'setBoundaryTitle'
  parentId: string
  boundaryId: string
  title: string | null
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
  | SetPositionOp
  | DetachTopicOp
  | InsertParentOp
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
  | SetTodoOp
  | InsertTopicsOp
  | DuplicateOp
  | SetBoundaryTitleOp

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

function defaultRoot(title = coreDefaultTitle('centralTopic')): XMindTopic {
  return { id: newId('root'), class: 'topic', title, structureClass: 'org.xmind.ui.map.unbalanced' }
}

export function newSheet(title = coreDefaultTitle('unnamedMap')): XMindSheet {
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
      // 概要主题是真实主题，自己也能挂子主题（1205/5.md #07）：概要子树里的主题同样要找得到父级。
      // 此前不下钻 summary，概要的子主题按 Enter / 拖拽换位 / 删除一律「topic not found」
      for (const c of parent.children?.summary ?? []) {
        const hit = walk(c)
        if (hit) return hit
      }
      return null
    }
    return walk(root)
  }

  /** 自根到目标的路径（含两端）；待办向上回算用 */
  const findPath = (id: string): XMindTopic[] | null => {
    if (root.id === id) return [root]
    for (const c of [...(root.children?.attached ?? []), ...(root.children?.detached ?? []), ...(root.children?.summary ?? [])]) {
      // reuse the generic search below each child by walking with an accumulator
      const acc: XMindTopic[] = []
      const walk = (t: XMindTopic): boolean => {
        acc.push(t)
        if (t.id === id) return true
        for (const ch of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
          if (walk(ch)) return true
        }
        acc.pop()
        return false
      }
      if (walk(c)) return [root, ...acc]
    }
    return null
  }

  switch (op.op) {
    case 'addChild': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const child = makeTopic(op.title ?? coreDefaultTitle('newTopic'))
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
      const sibling = makeTopic(op.title ?? coreDefaultTitle('newTopic'))
      const arr = ref.parent.children!.attached!
      const index = ref.index + 1
      ref.parent.children!.attached = [...arr.slice(0, index), sibling, ...arr.slice(index)]
      shiftRangesOnInsert(ref.parent, index)
      return { sheet, ok: true, focusId: sibling.id, createdId: sibling.id }
    }

    case 'addDetached': {
      const node = makeTopic(op.title ?? coreDefaultTitle('floatingTopic'))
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
      // 概要实体也是真主题、也能带子树：删概要时它下面挂的东西与指向它们的联系线要一并清掉
      const collect = (x: XMindTopic): void => {
        for (const list of ['attached', 'detached', 'summary'] as const) {
          for (const c of x.children?.[list] ?? []) {
            all.add(c.id)
            collect(c)
          }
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
          parent.children!.detached = parent.children!.detached!.filter((c) => !all.has(c.id))
        } else {
          // 概要实体挂在各自父主题的 children.summary 下（哪一级都能有概要，不只在根上）。
          // 此前写死从 root.children.summary 里移除：根上没有概要列表时这里直接 undefined.filter 抛异常，
          // 整个编辑器崩掉（真机实测：二级主题上建概要 → Delete → 白屏）；根上有列表时则删错对象、留下孤儿实体
          parent.children!.summary = parent.children!.summary!.filter((c) => !all.has(c.id))
          // 空列表不占键（与 summaries / boundaries 的清理口径一致）
          if (parent.children!.summary.length === 0) delete parent.children!.summary
          // drop any summary ref that pointed at it
          const purgeRefs = (t: XMindTopic): void => {
            if (t.summaries) t.summaries = t.summaries.filter((s) => !all.has(s.topicId))
            for (const c of t.children?.attached ?? []) purgeRefs(c)
            for (const c of t.children?.detached ?? []) purgeRefs(c)
            for (const c of t.children?.summary ?? []) purgeRefs(c)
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
      // prevent moving into own subtree（概要实体也在子树里：把主题拖进它自己区间上的概要 = X → 概要 → X 自环）
      const inSubtree = (x: XMindTopic): boolean => {
        if (x.id === op.newParentId) return true
        for (const list of ['attached', 'detached', 'summary'] as const) {
          for (const c of x.children?.[list] ?? []) if (inSubtree(c)) return true
        }
        return false
      }
      if (inSubtree(moving)) return fail('cannot move a topic into its own subtree')

      // detach from current parent first (with range fix)
      const ref = findParentAndIndex(moving.id)
      if (!ref) return fail('topic not found')
      // 概要实体是父主题 summaries[] 区间引用钉住的，挪不走：此前 move 不处理 summary 来源——
      // 概要从原位没摘、又被塞进目标的 attached，同一个主题挂两处（拖一下概要即复现）
      if (ref.list === 'summary') return fail('cannot move a summary topic')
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

    case 'setPosition': {
      const moving = find(op.topicId)
      if (!moving) return fail('topic not found')
      moving.position = { x: op.x, y: op.y }
      return { sheet, ok: true, focusId: moving.id }
    }

    case 'insertParent': {
      // 收割 12/13.md：插入父主题——原主题降级为其子级，占据原挂载位
      const child = find(op.topicId)
      if (!child) return fail('topic not found')
      if (child.id === root.id) return fail('cannot insert parent of the central topic')
      const ref = findParentAndIndex(child.id)
      if (!ref || ref.list !== 'attached') return fail('topic must be an attached topic')
      const parentTopic = makeTopic(op.title ?? coreDefaultTitle('newTopic'))
      ref.parent.children!.attached![ref.index] = parentTopic
      if (!parentTopic.children) parentTopic.children = {}
      parentTopic.children.attached = [child]
      return { sheet, ok: true, focusId: parentTopic.id, createdId: parentTopic.id }
    }

    case 'detachTopic': {
      const moving = find(op.topicId)
      if (!moving) return fail('topic not found')
      if (moving.id === root.id) return fail('cannot detach the central topic')
      const ref = findParentAndIndex(moving.id)
      if (!ref) return fail('topic not found')
      if (ref.list === 'summary') return fail('cannot detach a summary topic')
      if (ref.list === 'detached') {
        // already floating: just update the free position
        moving.position = { x: op.x, y: op.y }
        return { sheet, ok: true, focusId: moving.id }
      }
      // remove from the attached sibling list (with range fix + summary cleanup)
      ref.parent.children!.attached = ref.parent.children!.attached!.filter((c) => c.id !== moving.id)
      const dead = clipRangesOnDelete(ref.parent, ref.index, 1)
      dropSummaryEntities(ref.parent, dead)
      moving.position = { x: op.x, y: op.y }
      if (!root.children) root.children = {}
      root.children.detached = [...(root.children.detached ?? []), moving]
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
      const entity = makeTopic(op.title ?? coreDefaultTitle('summaryTopic'))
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

    case 'setTodo': {
      const path = findPath(op.topicId)
      if (!path) return fail('topic not found')
      const target = path[path.length - 1]!
      if (op.enable === false) delete target.todo
      else if (op.enable === true && !target.todo?.enabled) target.todo = { enabled: true, checked: false }
      // 只改启用态（没给 checked）就不动完成态——新加的框是空的
      if (op.enable !== undefined && op.checked === undefined) return { sheet, ok: true }
      const ownEnabled = Boolean(target.todo?.enabled)
      const stat = todoStatOfDescendants(target)
      if (!ownEnabled && stat.total === 0) return fail('topic has no task checkbox')
      // 缺省 = 翻转：自身有框看自身；只有汇总框（自身未启用、下属有待办）看下属是否已全部完成
      const nextChecked = op.checked ?? (ownEnabled ? !target.todo?.checked : stat.done < stat.total)
      if (target.todo?.enabled) target.todo = { enabled: true, checked: nextChecked }
      // 向下级联：该分支下已启用的待办跟随父任务
      if (op.cascade !== false) {
        const cascade = (t: XMindTopic): void => {
          for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? []), ...(t.children?.summary ?? [])]) {
            if (c.todo?.enabled) c.todo = { enabled: true, checked: nextChecked }
            cascade(c)
          }
        }
        cascade(target)
      }
      // 向上回算：自身也启用了待办、且下属有待办的祖先，完成态 = 下属是否全部完成
      for (let i = path.length - 2; i >= 0; i--) {
        const ancestor = path[i]!
        if (!ancestor.todo?.enabled) continue
        const stat = todoStatOfDescendants(ancestor)
        if (stat.total > 0) ancestor.todo = { enabled: true, checked: stat.done === stat.total }
      }
      return { sheet, ok: true }
    }

    case 'insertTopics': {
      const parent = find(op.parentId)
      if (!parent) return fail('parent not found')
      const sourceIds = new Set<string>()
      const collect = (t: XMindTopic): void => {
        sourceIds.add(t.id)
        for (const c of [...(t.children?.attached ?? []), ...(t.children?.detached ?? [])]) collect(c)
      }
      op.topics.forEach(collect)
      // 粘贴目标落在被粘贴子树自身里面 = 自环
      if (sourceIds.has(parent.id)) return fail('cannot paste a topic into its own subtree')
      const clones = op.topics.map((t) => cloneSubtreeFresh(t))
      if (clones.length === 0) return fail('nothing to insert')
      const arr = parent.children?.attached ?? []
      const index = Math.max(0, Math.min(op.index ?? arr.length, arr.length))
      if (!parent.children) parent.children = {}
      parent.children.attached = [...arr.slice(0, index), ...clones, ...arr.slice(index)]
      shiftRangesOnInsert(parent, index, clones.length)
      // 粘进去的内容要看得见
      delete parent.branch
      return { sheet, ok: true, focusId: clones[0]!.id, createdId: clones[0]!.id }
    }

    case 'duplicate': {
      const ref = findParentAndIndex(op.topicId)
      if (!ref || ref.list === 'summary') return fail('topic not found')
      const source = (ref.parent.children as Record<string, XMindTopic[] | undefined>)[ref.list]![ref.index]!
      // 自由主题的副本仍是自由主题：保留落点再错开
      const clone = cloneSubtreeFresh(source, { keepPosition: ref.list === 'detached' })
      const list = [...(ref.parent.children![ref.list] ?? [])]
      list.splice(ref.index + 1, 0, clone)
      ref.parent.children![ref.list] = list
      if (ref.list === 'attached') shiftRangesOnInsert(ref.parent, ref.index + 1)
      else if (clone.position) clone.position = { x: clone.position.x + 28, y: clone.position.y + 28 }
      return { sheet, ok: true, focusId: clone.id, createdId: clone.id }
    }

    case 'setBoundaryTitle': {
      const parent = find(op.parentId)
      if (!parent?.boundaries) return fail('boundary not found')
      const boundary = parent.boundaries.find((b) => b.id === op.boundaryId)
      if (!boundary) return fail('boundary not found')
      const title = op.title?.trim()
      if (title) boundary.title = title
      else delete boundary.title
      return { sheet, ok: true }
    }

    default:
      return fail(`unknown op ${(op as { op: string }).op}`)
  }
}

/** A brand-new workbook payload (single sheet) for the "新建" path. */
export function blankWorkbook(): XMindSheet[] {
  return [newSheet(coreDefaultTitle('unnamedMap'))]
}
