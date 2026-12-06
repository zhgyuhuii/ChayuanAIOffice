import { describe, expect, it } from 'vitest'
import { layoutSheet, layoutToSvg, workbookToOutline } from '../src/index'
import { newSheet, reduceSheet } from '../src/model/reducer'
import type { Measure } from '../src/layout/engine'

const measure: Measure = (topic) => ({
  w: Math.max(60, topic.title.length * 14 + 40),
  h: 34,
})

describe('svg export', () => {
  it('emits pure vector primitives (no foreignObject) with nodes/edges', () => {
    let sheet = newSheet('导出')
    const rootId = sheet.rootTopic.id
    for (const t of ['甲', '乙']) {
      sheet = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: t }).sheet
    }
    const result = layoutSheet(sheet, measure)
    const svg = layoutToSvg(result, sheet.title)
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('<rect')
    expect(svg).toContain('<text')
    expect(svg).toContain('<path')
    expect(svg).not.toContain('foreignObject')
    expect(svg).toContain('甲')
    expect(svg).toContain('导出')
  })

  it('escapes XML entities in titles', () => {
    const sheet = newSheet('a<b & "c"')
    const result = layoutSheet(sheet, measure)
    const svg = layoutToSvg(result, sheet.title)
    expect(svg).toContain('a&lt;b &amp; &quot;c&quot;')
    expect(svg).not.toContain('a<b')
  })
})

describe('outline export', () => {
  it('serializes the workbook as a nested markdown list', () => {
    let sheet = newSheet('工作簿')
    const rootId = sheet.rootTopic.id
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: '儿子' })
    sheet = a.sheet
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: a.createdId!, title: '孙子' }).sheet
    const text = workbookToOutline([sheet])
    expect(text).toContain('# 工作簿')
    expect(text).toContain('- 儿子')
    expect(text).toContain('  - 孙子')
  })

  it('carries task state, links, notes and floating topics (1205/4-6.md)', () => {
    let sheet = newSheet('任务')
    const rootId = sheet.rootTopic.id
    const a = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: '已办' })
    sheet = reduceSheet(a.sheet, { op: 'setTodo', topicId: a.createdId!, enable: true }).sheet
    sheet = reduceSheet(sheet, { op: 'setTodo', topicId: a.createdId!, checked: true }).sheet
    sheet = reduceSheet(sheet, { op: 'setNotes', topicId: a.createdId!, content: '第一行\n第二行' }).sheet
    const b = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: '待办' })
    sheet = reduceSheet(b.sheet, { op: 'setTodo', topicId: b.createdId!, enable: true }).sheet
    sheet = reduceSheet(sheet, { op: 'setHref', topicId: b.createdId!, href: 'https://example.com/a b' }).sheet
    sheet = reduceSheet(sheet, { op: 'addDetached', position: { x: 1, y: 2 }, title: '自由' }).sheet
    const text = workbookToOutline([sheet])
    expect(text).toContain('- [x] 已办')
    expect(text).toContain('  > 第一行')
    expect(text).toContain('  > 第二行')
    expect(text).toContain('- [ ] 待办 [↗](https://example.com/a%20b)')
    expect(text).toContain('- 自由')
    // 中心主题自己没有待办 / 链接时，输出与旧版一致
    const plain = workbookToOutline([newSheet('干净')])
    expect(plain).toBe('# 干净\n')
  })

  it('exports summary topics (and their subtrees) right after the range they bracket', () => {
    let sheet = newSheet('概要')
    const rootId = sheet.rootTopic.id
    const ids: string[] = []
    for (const t of ['甲', '乙', '丙', '丁']) {
      const r = reduceSheet(sheet, { op: 'addChild', parentId: rootId, title: t })
      sheet = r.sheet
      ids.push(r.createdId!)
    }
    sheet = reduceSheet(sheet, { op: 'addSummary', parentId: rootId, start: 0, end: 1, title: '小结' }).sheet
    const sum = sheet.rootTopic.children!.summary![0]!
    sheet = reduceSheet(sheet, { op: 'addChild', parentId: sum.id, title: '结论' }).sheet
    const text = workbookToOutline([sheet])
    expect(text).toBe(
      ['# 概要', '', '- 甲', '- 乙', '- 〔概要〕小结', '  - 结论', '- 丙', '- 丁'].join('\n'),
    )
  })
})
