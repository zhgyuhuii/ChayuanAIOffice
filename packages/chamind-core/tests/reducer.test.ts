import { describe, expect, it } from 'vitest'
import { newSheet, reduceSheet, type SheetOp } from '../src/model/reducer'
import { attachedOf, findTopic } from '../src/model/topic'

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
