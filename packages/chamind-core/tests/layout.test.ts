import { describe, expect, it } from 'vitest'
import { layoutSheet, type Measure } from '../src/layout/engine'
import { newSheet, reduceSheet } from '../src/model/reducer'
import { DEFAULT_STRUCTURE } from '../src/structures'

const measure: Measure = (topic) => ({
  w: Math.max(60, topic.title.length * 14 + 40),
  h: 34,
})

describe('layout engine', () => {
  it('mindmap splits children across two sides', () => {
    let sheet = newSheet()
    const rootId = sheet.rootTopic.id
    for (const t of ['一', '二', '三', '四']) {
      sheet = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: t }).sheet
    }
    const result = layoutSheet(sheet, measure)
    const root = result.nodes.find((n) => n.isRoot)!
    const sides = result.nodes.filter((n) => n.level === 1).map((n) => n.side)
    expect(sides.filter((s) => s === 1).length).toBe(2)
    expect(sides.filter((s) => s === -1).length).toBe(2)
    expect(root.x).toBe(0)
    // children on the SAME side never overlap vertically (sides mirror by design)
    for (const side of [1, -1]) {
      const ys = result.nodes.filter((n) => n.level === 1 && n.side === side).map((n) => n.y).sort((a, b) => a - b)
      const uniq = new Set(ys)
      expect(uniq.size).toBe(ys.length)
    }
    const right = result.nodes.filter((n) => n.level === 1 && n.side === 1)
    const left = result.nodes.filter((n) => n.level === 1 && n.side === -1)
    for (const n of right) expect(n.x).toBeGreaterThan(root.x)
    for (const n of left) expect(n.x).toBeLessThan(root.x)
  })

  it('logic.right grows to the right, logic.left to the left', () => {
    let sheet = newSheet('logic')
    const rootId = sheet.rootTopic.id
    sheet = reduceSheet(sheet, { op: 'setStructure', topicId: rootId, structureClass: 'org.xmind.ui.logic.right' }).sheet
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'A' })
    sheet = a.sheet
    const b = reduceSheet(sheet, { op: 'addChild', parentId: a.createdId!, title: 'A1' })
    sheet = b.sheet
    const right = layoutSheet(sheet, measure)
    const root = right.nodes.find((n) => n.isRoot)!
    const a1 = right.nodes.find((n) => n.topic.title === 'A1')!
    expect(a1.x).toBeGreaterThan(root.x)

    sheet = reduceSheet(sheet, { op: 'setStructure', topicId: rootId, structureClass: 'org.xmind.ui.logic.left' }).sheet
    const left = layoutSheet(sheet, measure)
    const lroot = left.nodes.find((n) => n.isRoot)!
    const la1 = left.nodes.find((n) => n.topic.title === 'A1')!
    expect(la1.x).toBeLessThan(lroot.x)
  })

  it('org-chart stacks children below the parent', () => {
    let sheet = newSheet('org')
    const rootId = sheet.rootTopic.id
    sheet = reduceSheet(sheet, { op: 'setStructure', topicId: rootId, structureClass: 'org.xmind.ui.org-chart.down' }).sheet
    let first: string | undefined
    for (const t of ['A', 'B']) {
      const r = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: t })
      sheet = r.sheet
      first ??= r.createdId
    }
    const result = layoutSheet(sheet, measure)
    const root = result.nodes.find((n) => n.isRoot)!
    const kids = result.nodes.filter((n) => n.level === 1)
    expect(kids).toHaveLength(2)
    for (const k of kids) {
      expect(k.y).toBeGreaterThan(root.y)
    }
    expect(kids[0]!.x).toBeLessThan(kids[1]!.x)
  })

  it('fold hides descendants and reports hiddenCount', () => {
    let sheet = newSheet('fold')
    const rootId = sheet.rootTopic.id
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: 'A' })
    sheet = a.sheet
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: a.createdId!, title: 'A1' }).sheet
    sheet = reduceSheet(sheet, { op: 'toggleFold', topicId: a.createdId! }).sheet
    const result = layoutSheet(sheet, measure)
    expect(result.nodes.find((n) => n.id === a.createdId!)?.hiddenCount).toBe(1)
    expect(result.nodes.find((n) => n.topic.title === 'A1')).toBeUndefined()
  })

  it('structure registry sanity', async () => {
    const { STRUCTURES, structureOf, selectableStructures, isImplemented } = await import('../src/structures')
    expect(STRUCTURES.length).toBeGreaterThanOrEqual(15)
    expect(structureOf(undefined).id).toBe(DEFAULT_STRUCTURE)
    expect(selectableStructures().every((s) => s.stage !== 'P2')).toBe(true)
    expect(isImplemented('org.xmind.ui.logic.right')).toBe(true)
    expect(isImplemented('org.xmind.ui.treetable')).toBe(false)
  })
})
