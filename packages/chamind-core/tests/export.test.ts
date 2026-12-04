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
})
