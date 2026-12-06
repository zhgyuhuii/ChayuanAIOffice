import { describe, expect, it } from 'vitest'
import { newSheet, reduceSheet, type SheetOp } from '../src/model/reducer'
import { attachedOf, findParentOf, findTopic } from '../src/model/topic'
import type { XMindTopic } from '../src/types'

/** seed: root with 3 children, a summary over (0,1) and a boundary over (0,2) */
function seed() {
  let sheet = newSheet('t')
  for (const title of ['甲', '乙', '丙']) {
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title }).sheet
  }
  sheet = reduceSheet(sheet, { op: 'addSummary', parentId: sheet.rootTopic.id, start: 0, end: 1, title: '小结' }).sheet
  sheet = reduceSheet(sheet, { op: 'addBoundary', parentId: sheet.rootTopic.id, start: 0, end: 2, title: '范围' }).sheet
  sheet = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '丁' }).sheet
  sheet = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '戊' }).sheet
  return sheet
}

describe('reducer', () => {
  it('master 范围的外框 / 概要在插入、删除、排序后原样保留（全量范围仍是全量）', () => {
    let sheet = newSheet('t')
    for (const title of ['甲', '乙', '丙']) sheet = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title }).sheet
    sheet.rootTopic.boundaries = [{ id: 'b-master', range: 'master' as never, title: '全部' }]
    sheet.rootTopic.summaries = [{ id: 's-master', range: 'master' as never, topicId: 'e-master' }]
    sheet.rootTopic.children!.summary = [{ id: 'e-master', title: '总' }]
    const before = JSON.stringify(sheet)
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '新', index: 0 }).sheet
    sheet = reduceSheet(sheet, { op: 'delete', topicIds: [attachedOf(sheet.rootTopic)[1]!.id] }).sheet
    sheet = reduceSheet(sheet, { op: 'move', topicId: attachedOf(sheet.rootTopic)[0]!.id, newParentId: sheet.rootTopic.id, index: 2 }).sheet
    expect(sheet.rootTopic.boundaries?.[0]?.range).toBe('master')
    expect(sheet.rootTopic.summaries?.[0]?.range).toBe('master')
    expect(JSON.parse(before).rootTopic.boundaries[0].range).toBe('master')
  })

  it('带气泡标注（children.callout）的主题复制后，副本的标注重签 id、内容保留', () => {
    let sheet = newSheet('t')
    const a = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: 'A' })
    sheet = a.sheet
    const source = findTopic(sheet.rootTopic, a.createdId!)!
    source.children = { callout: [{ id: 'callout-orig', class: 'topic', title: '备注一句' }] }
    const out = reduceSheet(sheet, { op: 'duplicate', topicId: a.createdId! })
    expect(out.ok).toBe(true)
    const clone = findTopic(out.sheet.rootTopic, out.createdId!)!
    const callout = clone.children?.callout?.[0]
    expect(callout?.title).toBe('备注一句')
    expect(callout?.id).not.toBe('callout-orig')
    // 副本根上不留原件的标注列表引用之外的东西；原件不受影响
    expect(source.children?.callout?.[0]?.id).toBe('callout-orig')
  })

  it('addChild + addSibling keeps order and focuses the new topic', () => {
    let sheet = newSheet()
    const rootId = sheet.rootTopic.id
    const r1 = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'A' })
    expect(r1.ok).toBe(true)
    sheet = r1.sheet
    const r2 = reduceSheet(sheet, { op: 'addSibling', topicId: r1.createdId!, title: 'B' })
    sheet = r2.sheet
    expect(attachedOf(sheet.rootTopic).map((t) => t.title)).toEqual(['A', 'B'])
    expect(r2.createdId).toBe(r2.focusId)
  })

  it('insert before a summary range shifts the range', () => {
    const sheet = seed()
    const root = sheet.rootTopic
    expect(root.summaries?.[0]?.range).toBe('(0,1)')
    expect(root.boundaries?.[0]?.range).toBe('(0,2)')
    // insert at index 0
    const out = reduceSheet(sheet, { op: 'addChild', parentId: root.id, title: '新首', index: 0 })
    expect(out.ok).toBe(true)
    expect(out.sheet.rootTopic.summaries?.[0]?.range).toBe('(1,2)')
    expect(out.sheet.rootTopic.boundaries?.[0]?.range).toBe('(1,3)')
  })

  it('delete inside a range clips it; deleting everything of a summary drops the entity', () => {
    const sheet = seed()
    const root = sheet.rootTopic
    // delete child '乙' (index 1): summary (0,1) loses its end → collapses; boundary (0,2) clips to (0,1)
    const child = attachedOf(root)[1]!
    const out = reduceSheet(sheet, { op: 'delete', topicIds: [child.id] })
    expect(out.ok).toBe(true)
    expect(out.sheet.rootTopic.summaries).toBeUndefined()
    expect(out.sheet.rootTopic.children?.summary).toBeUndefined()
    expect(out.sheet.rootTopic.boundaries?.[0]?.range).toBe('(0,1)')
  })

  it('delete prunes relationships into the deleted subtree', () => {
    let sheet = newSheet()
    const rootId = sheet.rootTopic.id
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'A' })
    sheet = a.sheet
    const b = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'B' })
    sheet = b.sheet
    sheet = reduceSheet(sheet, { op: 'addRelationship', end1Id: a.createdId!, end2Id: b.createdId!, title: '因' }).sheet
    expect(sheet.relationships).toHaveLength(1)
    sheet = reduceSheet(sheet, { op: 'delete', topicIds: [b.createdId!] }).sheet
    expect(sheet.relationships).toBeUndefined()
  })

  it('move within a parent reorders and keeps ranges consistent', () => {
    const sheet = seed()
    const root = sheet.rootTopic
    const ids = attachedOf(root).map((t) => t.id)
    const out = reduceSheet(sheet, { op: 'move', topicId: ids[2]!, newParentId: root.id, index: 0 })
    expect(out.ok).toBe(true)
    expect(attachedOf(out.sheet.rootTopic).map((t) => t.title)).toEqual(['丙', '甲', '乙', '丁', '戊'])
    // boundary was (0,2) → after moving 丙 from 2 to 0, ranges: summary (0,1) unchanged, boundary (0,2) unchanged
    expect(out.sheet.rootTopic.boundaries?.[0]?.range).toBe('(0,2)')
  })

  it('fold toggles and foldAll(depth) applies to children only', () => {
    let sheet = newSheet()
    const rootId = sheet.rootTopic.id
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'A' })
    sheet = a.sheet
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: a.createdId!, title: 'A1' }).sheet
    sheet = reduceSheet(sheet, { op: 'toggleFold', topicId: a.createdId! }).sheet
    expect(findTopic(sheet.rootTopic, a.createdId!)?.branch).toBe('folded')
    sheet = reduceSheet(sheet, { op: 'toggleFold', topicId: a.createdId! }).sheet
    expect(findTopic(sheet.rootTopic, a.createdId!)?.branch).toBeUndefined()
    sheet = reduceSheet(sheet, { op: 'foldAll', topicId: rootId, folded: true }).sheet
    expect(findTopic(sheet.rootTopic, a.createdId!)?.branch).toBe('folded')
  })

  it('rejects illegal operations', () => {
    const sheet = seed()
    expect(reduceSheet(sheet, { op: 'delete', topicIds: [sheet.rootTopic.id] }).ok).toBe(false)
    expect(reduceSheet(sheet, { op: 'addSibling', topicId: sheet.rootTopic.id }).ok).toBe(false)
    // start beyond the child count is rejected (end is clamped, start is not)
    expect(reduceSheet(sheet, { op: 'addSummary', parentId: sheet.rootTopic.id, start: 7, end: 9 }).ok).toBe(false)
    expect(reduceSheet(sheet, { op: 'addSummary', parentId: sheet.rootTopic.id, start: 4, end: 9 }).ok).toBe(true)
  })

  it('input sheet is never mutated', () => {
    const sheet = seed()
    const snapshot = JSON.stringify(sheet)
    const ops: SheetOp[] = [
      { op: 'addChild', parentId: sheet.rootTopic.id, title: 'X' },
      { op: 'delete', topicIds: [attachedOf(sheet.rootTopic)[0]!.id] },
      { op: 'setStructure', topicId: sheet.rootTopic.id, structureClass: 'org.xmind.ui.logic.right' },
    ]
    for (const op of ops) reduceSheet(sheet, op)
    expect(JSON.stringify(sheet)).toBe(snapshot)
  })
})

describe('reducer · task checkbox rollup (1205/4-6.md)', () => {
  /** root → 父(启用待办) → 子1 / 子2（均启用待办） */
  function todoTree() {
    let sheet = newSheet('t')
    const rootId = sheet.rootTopic.id
    const parent = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: '父' })
    sheet = parent.sheet
    const c1 = reduceSheet(sheet, { op: 'addChild', parentId: parent.createdId!, title: '子1' })
    sheet = c1.sheet
    const c2 = reduceSheet(sheet, { op: 'addChild', parentId: parent.createdId!, title: '子2' })
    sheet = c2.sheet
    for (const id of [parent.createdId!, c1.createdId!, c2.createdId!]) {
      sheet = reduceSheet(sheet, { op: 'setTodo', topicId: id, enable: true }).sheet
    }
    return { sheet, parentId: parent.createdId!, c1: c1.createdId!, c2: c2.createdId! }
  }

  it('enabling adds the checkbox, disabling removes it', () => {
    const sheet = newSheet('t')
    const a = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: 'A' })
    const on = reduceSheet(a.sheet, { op: 'setTodo', topicId: a.createdId!, enable: true })
    expect(findTopic(on.sheet.rootTopic, a.createdId!)?.todo).toEqual({ enabled: true, checked: false })
    const off = reduceSheet(on.sheet, { op: 'setTodo', topicId: a.createdId!, enable: false })
    expect(findTopic(off.sheet.rootTopic, a.createdId!)?.todo).toBeUndefined()
    // 未启用待办也没有下属待办的主题：勾选被拒
    expect(reduceSheet(off.sheet, { op: 'setTodo', topicId: a.createdId!, checked: true }).ok).toBe(false)
  })

  it('a parent checkbox follows its subtasks (rollup both ways)', () => {
    const { sheet, parentId, c1, c2 } = todoTree()
    const todoOf = (s: typeof sheet, id: string) => findTopic(s.rootTopic, id)?.todo
    const s1 = reduceSheet(sheet, { op: 'setTodo', topicId: c1, checked: true }).sheet
    expect(todoOf(s1, parentId)).toEqual({ enabled: true, checked: false })
    const s2 = reduceSheet(s1, { op: 'setTodo', topicId: c2, checked: true }).sheet
    expect(todoOf(s2, parentId)).toEqual({ enabled: true, checked: true })
    // 取消一个子任务 → 父任务回到未完成
    const s3 = reduceSheet(s2, { op: 'setTodo', topicId: c1, checked: false }).sheet
    expect(todoOf(s3, parentId)).toEqual({ enabled: true, checked: false })
  })

  it('checking a parent cascades to its subtasks; cascade can be turned off', () => {
    const { sheet, parentId, c1, c2 } = todoTree()
    const down = reduceSheet(sheet, { op: 'setTodo', topicId: parentId, checked: true }).sheet
    expect(findTopic(down.rootTopic, c1)?.todo?.checked).toBe(true)
    expect(findTopic(down.rootTopic, c2)?.todo?.checked).toBe(true)
    const solo = reduceSheet(sheet, { op: 'setTodo', topicId: parentId, checked: true, cascade: false }).sheet
    expect(findTopic(solo.rootTopic, parentId)?.todo?.checked).toBe(true)
    expect(findTopic(solo.rootTopic, c1)?.todo?.checked).toBe(false)
  })

  it('a topic without its own checkbox drives all subtask checkboxes', () => {
    let sheet = newSheet('t')
    const parent = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '父' })
    sheet = parent.sheet
    const child = reduceSheet(sheet, { op: 'addChild', parentId: parent.createdId!, title: '子' })
    sheet = reduceSheet(child.sheet, { op: 'setTodo', topicId: child.createdId!, enable: true }).sheet
    // 父自身未启用待办：checked 作用于全部下属待办，且不会给父凭空加复选框
    const out = reduceSheet(sheet, { op: 'setTodo', topicId: parent.createdId!, checked: true })
    expect(out.ok).toBe(true)
    expect(findTopic(out.sheet.rootTopic, child.createdId!)?.todo?.checked).toBe(true)
    expect(findTopic(out.sheet.rootTopic, parent.createdId!)?.todo).toBeUndefined()
  })

  it('omitting checked flips: own box on the topic, the aggregate box on a checkbox-less parent', () => {
    const { sheet, c1 } = todoTree()
    const flipped = reduceSheet(sheet, { op: 'setTodo', topicId: c1 }).sheet
    expect(findTopic(flipped.rootTopic, c1)?.todo?.checked).toBe(true)
    // 自身没有框、只有汇总框的父任务：第一次点 = 下属全部完成，再点 = 全部取消
    const blank = newSheet('t')
    const parent = reduceSheet(blank, { op: 'addChild', parentId: blank.rootTopic.id, title: '父' })
    const a = reduceSheet(parent.sheet, { op: 'addChild', parentId: parent.createdId!, title: 'a' })
    const b = reduceSheet(a.sheet, { op: 'addChild', parentId: parent.createdId!, title: 'b' })
    let cur = b.sheet
    for (const id of [a.createdId!, b.createdId!]) cur = reduceSheet(cur, { op: 'setTodo', topicId: id, enable: true }).sheet
    const all = reduceSheet(cur, { op: 'setTodo', topicId: parent.createdId! })
    expect(all.ok).toBe(true)
    expect(findTopic(all.sheet.rootTopic, a.createdId!)?.todo?.checked).toBe(true)
    expect(findTopic(all.sheet.rootTopic, parent.createdId!)?.todo).toBeUndefined()
    const none = reduceSheet(all.sheet, { op: 'setTodo', topicId: parent.createdId! }).sheet
    expect(findTopic(none.rootTopic, b.createdId!)?.todo?.checked).toBe(false)
  })
})

describe('reducer · clipboard landing ops (1205/5.md 方案 5)', () => {
  it('insertTopics pastes deep copies with fresh ids, drops range decorations, shifts sibling ranges and unfolds', () => {
    const sheet = seed()
    const root = sheet.rootTopic
    const src = attachedOf(root)[0]!
    // 被复制的子树自带一条概要：副本不应带着它
    let rich = reduceSheet(sheet, { op: 'addChild', parentId: src.id, title: 'x' }).sheet
    rich = reduceSheet(rich, { op: 'addChild', parentId: src.id, title: 'y' }).sheet
    rich = reduceSheet(rich, { op: 'addSummary', parentId: src.id, start: 0, end: 1, title: 's' }).sheet
    rich = reduceSheet(rich, { op: 'toggleFold', topicId: root.id }).sheet
    const topicToPaste = findTopic(rich.rootTopic, src.id)!
    const out = reduceSheet(rich, { op: 'insertTopics', parentId: root.id, index: 1, topics: [topicToPaste, topicToPaste] })
    expect(out.ok).toBe(true)
    expect(out.focusId).toBe(out.createdId)
    const kids = attachedOf(out.sheet.rootTopic)
    // 原 5 个 + 2 个副本
    expect(kids.length).toBe(7)
    const ids = kids.map((t) => t.id)
    expect(new Set(ids).size).toBe(7)
    expect(kids[1]!.title).toBe(src.title)
    expect(kids[1]!.id).not.toBe(src.id)
    expect(kids[1]!.summaries).toBeUndefined()
    expect(attachedOf(kids[1]!).map((t) => t.title)).toEqual(['x', 'y'])
    // 根上原有区间 (0,1) 的概要：在下标 1 处插入 2 个 → 末端右移为 (0,3)；外框 (0,2) → (0,4)
    expect(out.sheet.rootTopic.summaries?.[0]?.range).toBe('(0,3)')
    expect(out.sheet.rootTopic.boundaries?.[0]?.range).toBe('(0,4)')
    // 粘贴目标此前是折叠的：粘贴后要看得见
    expect(out.sheet.rootTopic.branch).toBeUndefined()
    // 输入未被改动
    expect(findTopic(rich.rootTopic, src.id)!.summaries?.length).toBe(1)
  })

  it('refuses to paste a subtree into itself', () => {
    const sheet = seed()
    const src = attachedOf(sheet.rootTopic)[0]!
    const inner = attachedOf(src)[0]
    if (!inner) return
    expect(reduceSheet(sheet, { op: 'insertTopics', parentId: inner.id, topics: [src] }).ok).toBe(false)
  })

  it('duplicate clones a topic right after itself; a floating copy is offset', () => {
    const sheet = seed()
    const src = attachedOf(sheet.rootTopic)[0]!
    const out = reduceSheet(sheet, { op: 'duplicate', topicId: src.id })
    expect(out.ok).toBe(true)
    const kids = attachedOf(out.sheet.rootTopic)
    expect(kids.length).toBe(6)
    expect(kids[1]!.title).toBe(src.title)
    expect(kids[1]!.id).toBe(out.createdId)
    expect(kids[1]!.id).not.toBe(src.id)
    // 中心主题没有副本
    expect(reduceSheet(sheet, { op: 'duplicate', topicId: sheet.rootTopic.id }).ok).toBe(false)

    const floating = reduceSheet(sheet, { op: 'addDetached', position: { x: 100, y: 80 }, title: '自由' })
    const fid = floating.createdId!
    const dup = reduceSheet(floating.sheet, { op: 'duplicate', topicId: fid })
    const copies = dup.sheet.rootTopic.children!.detached!
    expect(copies.length).toBe(2)
    expect(copies[1]!.position).toEqual({ x: 128, y: 108 })
  })

  it('setBoundaryTitle renames and clears the title', () => {
    const sheet = seed()
    const root = sheet.rootTopic
    const id = root.boundaries![0]!.id
    const renamed = reduceSheet(sheet, { op: 'setBoundaryTitle', parentId: root.id, boundaryId: id, title: '  新名 ' }).sheet
    expect(renamed.rootTopic.boundaries![0]!.title).toBe('新名')
    const cleared = reduceSheet(renamed, { op: 'setBoundaryTitle', parentId: root.id, boundaryId: id, title: '' }).sheet
    expect(cleared.rootTopic.boundaries![0]!.title).toBeUndefined()
    expect(reduceSheet(sheet, { op: 'setBoundaryTitle', parentId: root.id, boundaryId: 'nope', title: 'x' }).ok).toBe(false)
  })
  it('a summary topic is a real parent: its subtree takes siblings, moves, deletes and rolls todos up', () => {
    const sumOf = (s: ReturnType<typeof seed>): XMindTopic => s.rootTopic.children!.summary![0]!
    let sheet = seed()
    // 概要上挂子主题 → 再给这个子主题建同级（此前 findParentAndIndex 不下钻 summary，一律 topic not found）
    let r = reduceSheet(sheet, { op: 'addChild', parentId: sumOf(sheet).id, title: '结论一' })
    sheet = r.sheet
    r = reduceSheet(sheet, { op: 'addSibling', topicId: attachedOf(sumOf(sheet))[0]!.id, title: '结论二' })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    expect(attachedOf(sumOf(sheet)).map((t) => t.title)).toEqual(['结论一', '结论二'])
    // 概要子主题自己的子树：同样能建同级 / 换位
    const c2 = attachedOf(sumOf(sheet))[1]!
    r = reduceSheet(sheet, { op: 'addChild', parentId: c2.id, title: '论据甲' })
    sheet = r.sheet
    r = reduceSheet(sheet, { op: 'addChild', parentId: c2.id, title: '论据乙' })
    sheet = r.sheet
    r = reduceSheet(sheet, { op: 'move', topicId: attachedOf(sumOf(sheet))[1]!.children!.attached![1]!.id, newParentId: c2.id, index: 0 })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    expect(attachedOf(sumOf(sheet))[1]!.children!.attached!.map((t) => t.title)).toEqual(['论据乙', '论据甲'])
    // 删除概要的子主题（连同其子树）
    r = reduceSheet(sheet, { op: 'delete', topicIds: [attachedOf(sumOf(sheet))[1]!.id] })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    expect(attachedOf(sumOf(sheet)).map((t) => t.title)).toEqual(['结论一'])
    // 待办汇总把概要子树算进所属分支：两个待办都在概要下，根的汇总框 = 全部完成
    const last = attachedOf(sumOf(sheet))[0]!
    for (const op of [
      { op: 'setTodo', topicId: last.id, enable: true, checked: true, cascade: false },
      { op: 'setTodo', topicId: sumOf(sheet).id, enable: true, checked: true, cascade: false },
    ] as SheetOp[]) {
      r = reduceSheet(sheet, op)
      expect(r.ok).toBe(true)
      sheet = r.sheet
    }
    // 只把概要的子任务取消 → 还有未完成的下属待办
    r = reduceSheet(sheet, { op: 'setTodo', topicId: attachedOf(sumOf(sheet))[0]!.id, checked: false, cascade: false })
    sheet = r.sheet
    expect(sumOf(sheet).children!.attached![0]!.todo).toEqual({ enabled: true, checked: false })
  })
})

describe('reducer · summary entities are real topics (1205/4-6.md)', () => {
  it('deleting a summary that lives on a sub-topic removes it from that topic, not from the root', () => {
    // 回归：delete 的 summary 分支曾写死从 root.children.summary 里移除——
    // 概要挂在二级主题上而根上没有概要列表时直接 undefined.filter 抛异常（真机表现为整个编辑器白屏）
    let sheet = newSheet('t')
    let r = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '分支' })
    sheet = r.sheet
    const branchId = sheet.rootTopic.children!.attached![0]!.id
    // reduceSheet 每次返回新表：对象引用要按 id 重新取
    const branchOf = (sh: ReturnType<typeof seed>): XMindTopic => findTopic(sh.rootTopic, branchId)!
    for (const title of ['甲', '乙']) {
      r = reduceSheet(sheet, { op: 'addChild', parentId: branchId, title })
      sheet = r.sheet
    }
    r = reduceSheet(sheet, { op: 'addSummary', parentId: branchId, start: 0, end: 1, title: '小结' })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    const sumId = branchOf(sheet).children!.summary![0]!.id
    const sumOf = (sh: ReturnType<typeof seed>): XMindTopic => findTopic(sh.rootTopic, sumId)!
    expect(sheet.rootTopic.children!.summary).toBeUndefined()
    // 概要自己的子树：两个子主题，其中一个由更深一层的概要概括
    for (const title of ['论点一', '论点二']) {
      r = reduceSheet(sheet, { op: 'addChild', parentId: sumId, title })
      sheet = r.sheet
    }
    const pointId = attachedOf(sumOf(sheet))[1]!.id
    r = reduceSheet(sheet, { op: 'addChild', parentId: pointId, title: '论据' })
    sheet = r.sheet
    r = reduceSheet(sheet, { op: 'addSummary', parentId: pointId, start: 0, end: 0, title: '更深一层' })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    const pointOf = (sh: ReturnType<typeof seed>): XMindTopic => findTopic(sh.rootTopic, pointId)!
    const nestedId = pointOf(sheet).children!.summary![0]!.id
    // 核心层的父级查找同样下钻概要子树（检查器「更新至同级」靠它）：论点二的父级 = 概要，第 2 个子级
    const refOfPoint = findParentOf(sheet.rootTopic, pointId)
    expect(refOfPoint && { parent: refOfPoint.parent.id, list: refOfPoint.list, index: refOfPoint.index }).toEqual({ parent: sumId, list: 'attached', index: 1 })
    // 另一个子主题（论点一）自己再带一层概要，概要下还挂着主题：外层概要的子树里套着「概要里的主题」
    const headId = attachedOf(sumOf(sheet))[0]!.id
    for (const title of ['细节一', '细节二']) {
      r = reduceSheet(sheet, { op: 'addChild', parentId: headId, title })
      sheet = r.sheet
    }
    r = reduceSheet(sheet, { op: 'addSummary', parentId: headId, start: 0, end: 1, title: '另一层' })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    const headOf = (sh: ReturnType<typeof seed>): XMindTopic => findTopic(sh.rootTopic, headId)!
    const nested2Id = headOf(sheet).children!.summary![0]!.id
    r = reduceSheet(sheet, { op: 'addChild', parentId: nested2Id, title: '深层论据' })
    sheet = r.sheet
    const deepId = attachedOf(findTopic(sheet.rootTopic, nested2Id)!)[0]!.id
    // 联系线：根 → 概要里的论据（普通子树）、根 → 概要里的概要下的主题（嵌套概要的子树）——
    // 删外层概要时两条都要一并清掉，不能留悬空端点（子树展开必须下钻 summary，否则第二条会漏）
    for (const end2Id of [pointOf(sheet).children!.attached![0]!.id, deepId]) {
      r = reduceSheet(sheet, { op: 'addRelationship', end1Id: sheet.rootTopic.id, end2Id })
      expect(r.ok).toBe(true)
      sheet = r.sheet
    }
    expect(sheet.relationships).toHaveLength(2)

    // 先只删最里层的概要：从它自己的父级（论点二）列表里移除 + 区间引用清掉，其余原样
    r = reduceSheet(sheet, { op: 'delete', topicIds: [nestedId] })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    expect(findTopic(sheet.rootTopic, nestedId)).toBeNull()
    expect(pointOf(sheet).summaries).toBeUndefined()
    expect(pointOf(sheet).children!.summary).toBeUndefined()
    expect(attachedOf(sumOf(sheet)).map((t) => t.title)).toEqual(['论点一', '论点二'])
    expect(branchOf(sheet).summaries).toHaveLength(1)
    expect(headOf(sheet).children!.summary!.map((t) => t.id)).toEqual([nested2Id])
    expect(sheet.relationships).toHaveLength(2)

    // 再删外层概要：实体、区间引用、它的整棵子树（含嵌套概要及其下的主题）、指向子树的两条联系线一起走；分支的子主题不动
    r = reduceSheet(sheet, { op: 'delete', topicIds: [sumId] })
    expect(r.ok).toBe(true)
    sheet = r.sheet
    expect(branchOf(sheet).summaries).toBeUndefined()
    expect(branchOf(sheet).children!.summary).toBeUndefined()
    expect(attachedOf(branchOf(sheet)).map((t) => t.title)).toEqual(['甲', '乙'])
    expect(findTopic(sheet.rootTopic, sumId)).toBeNull()
    expect(findTopic(sheet.rootTopic, pointId)).toBeNull()
    expect(findTopic(sheet.rootTopic, nested2Id)).toBeNull()
    expect(findTopic(sheet.rootTopic, deepId)).toBeNull()
    expect(sheet.relationships).toBeUndefined()
    expect(sheet.rootTopic.children!.summary).toBeUndefined()
    expect(attachedOf(sheet.rootTopic).map((t) => t.title)).toEqual(['分支'])
  })

  it('a summary is pinned by its range: it cannot be dragged off, and nothing can move into its own summary', () => {
    let sheet = seed()
    const sumId = sheet.rootTopic.children!.summary![0]!.id
    // 根上的另一个子主题
    let r = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '目标' })
    sheet = r.sheet
    const targetId = attachedOf(sheet.rootTopic).find((t) => t.title === '目标')!.id
    // 概要作为移动来源：此前 move 不处理 summary 来源——概要从原位没摘、又被塞进目标的 attached，一个主题挂两处
    r = reduceSheet(sheet, { op: 'move', topicId: sumId, newParentId: targetId })
    expect(r.ok).toBe(false)
    expect(r.error).toBe('cannot move a summary topic')
    expect(r.sheet).toBe(sheet)
    expect(findParentOf(sheet.rootTopic, sumId)?.list).toBe('summary')
    expect(sheet.rootTopic.children!.summary!.map((t) => t.id)).toEqual([sumId])
    expect(attachedOf(findTopic(sheet.rootTopic, targetId)!)).toHaveLength(0)
    // 全表只有一个 id 等于它的主题（没被挂到第二处）
    let seen = 0
    const count = (t: XMindTopic): void => {
      if (t.id === sumId) seen += 1
      for (const list of ['attached', 'detached', 'summary'] as const) for (const c of t.children?.[list] ?? []) count(c)
    }
    count(sheet.rootTopic)
    expect(seen).toBe(1)
    // 自环：把主题拖进它自己区间上的概要（X → 概要 → X）。此前的子树检查不下钻 summary，放行后整棵树成环
    let deep = newSheet('t')
    r = reduceSheet(deep, { op: 'addChild', parentId: deep.rootTopic.id, title: 'X' })
    deep = r.sheet
    const xId = attachedOf(deep.rootTopic)[0]!.id
    for (const title of ['a', 'b']) {
      r = reduceSheet(deep, { op: 'addChild', parentId: xId, title })
      deep = r.sheet
    }
    r = reduceSheet(deep, { op: 'addSummary', parentId: xId, start: 0, end: 1 })
    deep = r.sheet
    const xOf = (): XMindTopic => findTopic(deep.rootTopic, xId)!
    const ownSummaryId = xOf().children!.summary![0]!.id
    r = reduceSheet(deep, { op: 'move', topicId: xId, newParentId: ownSummaryId })
    expect(r.ok).toBe(false)
    expect(r.error).toBe('cannot move a topic into its own subtree')
    expect(r.sheet).toBe(deep)
    expect(attachedOf(deep.rootTopic).map((t) => t.id)).toEqual([xId])
    expect(attachedOf(findTopic(deep.rootTopic, ownSummaryId)!)).toHaveLength(0)
  })

  it('todo roll-up and cascade cross the summary boundary (same rule as the canvas progress map)', () => {
    let sheet = newSheet('t')
    let r = reduceSheet(sheet, { op: 'addChild', parentId: sheet.rootTopic.id, title: '分支' })
    sheet = r.sheet
    const branchId = attachedOf(sheet.rootTopic)[0]!.id
    for (const title of ['甲', '乙']) {
      r = reduceSheet(sheet, { op: 'addChild', parentId: branchId, title })
      sheet = r.sheet
    }
    // 分支自己开待办框；甲、乙由一个概要概括，任务都挂在概要下面
    r = reduceSheet(sheet, { op: 'setTodo', topicId: branchId, enable: true })
    sheet = r.sheet
    r = reduceSheet(sheet, { op: 'addSummary', parentId: branchId, start: 0, end: 1 })
    sheet = r.sheet
    const sumId = findTopic(sheet.rootTopic, branchId)!.children!.summary![0]!.id
    const taskIds: string[] = []
    for (const title of ['任务一', '任务二']) {
      r = reduceSheet(sheet, { op: 'addChild', parentId: sumId, title })
      sheet = r.sheet
      const id = r.createdId!
      taskIds.push(id)
      r = reduceSheet(sheet, { op: 'setTodo', topicId: id, enable: true })
      sheet = r.sheet
    }
    const todoOf = (id: string): unknown => findTopic(sheet.rootTopic, id)!.todo
    // 两个任务都完成 → 分支的框汇总为完成（概要子树算在分支里）
    for (const id of taskIds) {
      r = reduceSheet(sheet, { op: 'setTodo', topicId: id, checked: true, cascade: false })
      sheet = r.sheet
    }
    expect(todoOf(branchId)).toEqual({ enabled: true, checked: true })
    // 取消其中一个 → 分支的框回到未完成
    r = reduceSheet(sheet, { op: 'setTodo', topicId: taskIds[0]!, checked: false, cascade: false })
    sheet = r.sheet
    expect(todoOf(branchId)).toEqual({ enabled: true, checked: false })
    // 勾上分支（向下级联）→ 概要下的任务一起勾上
    r = reduceSheet(sheet, { op: 'setTodo', topicId: branchId, checked: true })
    sheet = r.sheet
    expect(taskIds.map((id) => (todoOf(id) as { checked: boolean }).checked)).toEqual([true, true])
  })
})

