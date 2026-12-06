import { describe, expect, it } from 'vitest'
import { compatStyleProperties, projectCompatSheet } from '../src/xmind/compat'
import type { XMindSheet, XMindTopic } from '../src/types'

/** root → a, b（attached）+ 自由主题 f（detached）；可按需挂 summary */
function sheet(...styles: Array<Record<string, unknown> | undefined>): XMindSheet {
  const topic = (title: string, style?: Record<string, unknown>): XMindTopic =>
    ({ id: `t-${title}`, class: 'topic', title, ...(style ? { chamindStyle: style } : {}) }) as XMindTopic
  const [a, b] = styles
  return {
    id: 'sheet1',
    class: 'sheet',
    title: 'Sheet 1',
    rootTopic: {
      id: 'root',
      class: 'topic',
      title: '中心',
      children: {
        attached: [topic('a', a), topic('b', b)],
        detached: [topic('f')],
      },
    },
  } as XMindSheet
}

type Out = XMindSheet & { styles?: Array<{ id: string; type: string; properties: Record<string, unknown> }> }
const stylesOf = (s: XMindSheet): Out['styles'] => (s as Out).styles
const styleIdOf = (s: XMindSheet, id: string): unknown => {
  let found: unknown
  const walk = (t: XMindTopic): void => {
    if (t.id === id) found = (t as { styleId?: unknown }).styleId
    for (const list of ['attached', 'detached', 'summary'] as const) for (const c of t.children?.[list] ?? []) walk(c)
  }
  walk(s.rootTopic)
  return found
}
const a = 't-a'
const b = 't-b'

describe('compatStyleProperties：编辑器样式 → 标准属性', () => {
  it('只写编辑器显式设置的字段，没有可映射字段时返回 null', () => {
    expect(compatStyleProperties({})).toBeNull()
    expect(compatStyleProperties({ branchLineStyle: 'bSpline' })).toBeNull()
    expect(compatStyleProperties({ shape: 'cloud' })).toBeNull()
  })

  it('填充 / 文字色 / 字号 / 字重 / 斜体 / 对齐', () => {
    expect(
      compatStyleProperties({ fill: '#FF0000', textColor: '#FFFFFF', fontSize: 16, fontWeight: 700, italic: true, textAlign: 'left' }),
    ).toEqual({
      'svg:fill': '#FF0000',
      'fo:color': '#FFFFFF',
      'fo:font-size': '16pt',
      'fo:font-weight': 'bold',
      'fo:font-style': 'italic',
      'fo:text-align': 'left',
    })
    // 透明底 → none；字重 400 → normal、500/600 → 数字（官方主题里的写法）
    expect(compatStyleProperties({ fill: 'transparent', fontWeight: 400 })).toMatchObject({ 'svg:fill': 'none', 'fo:font-weight': 'normal' })
    expect(compatStyleProperties({ fontWeight: 600 })).toMatchObject({ 'fo:font-weight': '600' })
  })

  it('字体栈只取第一个具体字体', () => {
    expect(compatStyleProperties({ fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif' })).toEqual({
      'fo:font-family': 'PingFang SC',
    })
    expect(compatStyleProperties({ fontFamily: 'system-ui, sans-serif' })).toBeNull()
    expect(compatStyleProperties({ fontFamily: 'Arial, sans-serif' })).toEqual({ 'fo:font-family': 'Arial' })
  })

  it('下划线 / 删除线是空格分隔的记号列表；两者都关时沿用原值或显式清掉', () => {
    expect(compatStyleProperties({ underlineText: true })).toEqual({ 'fo:text-decoration': ' underline' })
    expect(compatStyleProperties({ strikethrough: true, underlineText: true })).toEqual({ 'fo:text-decoration': ' underline line-through' })
    // 两个都没开：原本没有装饰键 → 不产生任何属性；原本有 → 写 none
    expect(compatStyleProperties({ underlineText: false, strikethrough: false })).toBeNull()
    expect(compatStyleProperties({ underlineText: false, strikethrough: false }, { 'fo:text-decoration': ' line-through' })).toEqual({
      'fo:text-decoration': 'none',
    })
  })

  it('形状：只映射有依据的类名；「无框」= 不填色 + 不描边', () => {
    expect(compatStyleProperties({ shape: 'roundedRect' })).toEqual({ 'shape-class': 'org.xmind.topicShape.roundedRect' })
    expect(compatStyleProperties({ shape: 'underline' })).toEqual({ 'shape-class': 'org.xmind.topicShape.underline' })
    expect(compatStyleProperties({ shape: 'none' })).toEqual({ 'svg:fill': 'none', 'border-line-width': '0' })
  })

  it('边框与分支线：线宽带 pt、无边框写 0、线型 dash / dot', () => {
    expect(compatStyleProperties({ borderColor: '#123456', borderWidth: 2, borderStyle: 'dashed' })).toEqual({
      'border-line-color': '#123456',
      'border-line-width': '2pt',
      'border-line-pattern': 'dash',
    })
    expect(compatStyleProperties({ borderStyle: 'none' }, { 'border-line-width': '2pt', 'border-line-pattern': 'dash' })).toEqual({
      'border-line-width': '0',
    })
    expect(compatStyleProperties({ branchColor: '#ABCDEF', branchWidth: 3, branchLineStyle: 'curve' })).toEqual({
      'line-color': '#ABCDEF',
      'line-width': '3pt',
      'line-class': 'org.xmind.branchConnection.curve',
    })
    // bSpline / arc 正版没有对应连线：颜色与线宽照写，类名不写
    expect(compatStyleProperties({ branchColor: '#ABCDEF', branchLineStyle: 'arc' })).toEqual({ 'line-color': '#ABCDEF' })
  })

  it('编辑器设置的字段盖在原样式属性之上，原样式的其余键保留', () => {
    expect(compatStyleProperties({ fontSize: 18 }, { 'svg:fill': '#F00', 'fo:font-size': '10pt', shape: 'custom' })).toEqual({
      'svg:fill': '#F00',
      'fo:font-size': '18pt',
      shape: 'custom',
    })
  })
})

describe('projectCompatSheet：表级 styles[] + styleId', () => {
  const style = { fill: '#FF8800', fontSize: 14 }

  it('没有可投影的样式时不添任何键（字节保真的文档不会被无故改写）', () => {
    const input = sheet()
    const out = projectCompatSheet(input)
    expect(out).toEqual(input)
    expect(stylesOf(out)).toBeUndefined()
    expect(out).not.toBe(input)
  })

  it('生成一条 topic 样式并挂 styleId；入参不被改动', () => {
    const input = sheet(style)
    const before = JSON.stringify(input)
    const out = projectCompatSheet(input)
    expect(JSON.stringify(input)).toBe(before)
    expect(styleIdOf(input, a)).toBeUndefined()
    const entries = stylesOf(out)!
    expect(entries).toHaveLength(1)
    expect(entries[0]).toEqual({ id: expect.stringMatching(/^[0-9a-f]{16}$/), type: 'topic', properties: { 'svg:fill': '#FF8800', 'fo:font-size': '14pt' } })
    expect(styleIdOf(out, a)).toBe(entries[0]!.id)
    expect(styleIdOf(out, b)).toBeUndefined()
    // 登记：生成过哪些条目、t-a 原本没有 styleId
    expect((out as unknown as { chamindConfig: Record<string, unknown> }).chamindConfig).toEqual({ compatStyles: { ids: [entries[0]!.id], origin: { 't-a': null } } })
  })

  it('同属性的主题共用一条；id 由内容决定（确定性）', () => {
    const out = projectCompatSheet(sheet(style, { ...style }))
    expect(stylesOf(out)).toHaveLength(1)
    expect(styleIdOf(out, a)).toBe(styleIdOf(out, b))
    const again = projectCompatSheet(sheet(style, { ...style }))
    expect(JSON.stringify(again)).toBe(JSON.stringify(out))
    // 属性不同 → 不同条目
    expect(stylesOf(projectCompatSheet(sheet(style, { fill: '#00FF00' })))).toHaveLength(2)
  })

  it('反复投影是幂等的（存盘 → 重新打开 → 再存盘，字节不变）', () => {
    const once = projectCompatSheet(sheet(style, { fill: '#0000FF', shape: 'ellipse' }))
    const twice = projectCompatSheet(once)
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once))
    expect(stylesOf(twice)).toHaveLength(2)
  })

  it('属性表里的键按字典序输出（同一属性的条目字节稳定）', () => {
    const x = stylesOf(projectCompatSheet(sheet({ fontSize: 14, fill: '#FF8800', textColor: '#111111' })))
    const y = stylesOf(projectCompatSheet(sheet({ textColor: '#111111', fill: '#FF8800', fontSize: 14 })))
    expect(JSON.stringify(x)).toBe(JSON.stringify(y))
    // 登记信息同样与编辑器里字段的书写顺序无关
    const cfg = (s: XMindSheet): unknown => (s as unknown as { chamindConfig?: unknown }).chamindConfig
    const sx = projectCompatSheet(sheet({ fontSize: 14, fill: '#FF8800' }))
    const sy = projectCompatSheet(sheet({ fill: '#FF8800', fontSize: 14 }))
    expect(JSON.stringify(cfg(sx))).toBe(JSON.stringify(cfg(sy)))
  })

  it('自由主题与概要主题一并处理', () => {
    const input = sheet()
    ;(input.rootTopic.children!.detached![0] as XMindTopic & { chamindStyle?: unknown }).chamindStyle = { fill: '#010203' }
    input.rootTopic.children!.summary = [{ id: 't-sum', class: 'topic', title: '小结', chamindStyle: { fill: '#040506' } } as XMindTopic]
    input.rootTopic.summaries = [{ id: 'sum-1', range: '(0,0)' as never, topicId: 't-sum' }]
    const out = projectCompatSheet(input)
    expect(styleIdOf(out, 't-f')).toBeDefined()
    expect(styleIdOf(out, 't-sum')).toBeDefined()
    expect(stylesOf(out)).toHaveLength(2)
  })

  it('正版写出的 styles 条目原样保留；主题原有的 styleId 作为底稿被合并', () => {
    const input = sheet({ fontSize: 18 }) as XMindSheet & { styles?: unknown[] }
    input.styles = [{ id: 'foreign-1', type: 'topic', properties: { 'svg:fill': '#FF0000' } }] as never
    ;(input.rootTopic.children!.attached![0] as XMindTopic & { styleId?: string }).styleId = 'foreign-1'
    const out = projectCompatSheet(input)
    const entries = stylesOf(out)!
    expect(entries).toHaveLength(2)
    expect(entries[0]).toEqual({ id: 'foreign-1', type: 'topic', properties: { 'svg:fill': '#FF0000' } })
    // 新条目 = 正版样式 + 编辑器设置
    expect(entries[1]!.properties).toEqual({ 'svg:fill': '#FF0000', 'fo:font-size': '18pt' })
    expect(styleIdOf(out, a)).toBe(entries[1]!.id)
    // 原来的引用记在登记信息里
    expect((out as unknown as { chamindConfig: { compatStyles: { origin: Record<string, string | null> } } }).chamindConfig.compatStyles.origin).toEqual({ 't-a': 'foreign-1' })
  })

  it('样式被重置后：回收自己生成的条目、styleId 还原成生成之前的引用、登记清空', () => {
    const input = sheet({ fontSize: 18 }) as XMindSheet & { styles?: unknown[] }
    input.styles = [{ id: 'foreign-1', type: 'topic', properties: { 'svg:fill': '#FF0000' } }] as never
    const topicA = input.rootTopic.children!.attached![0] as XMindTopic & { styleId?: string; chamindStyle?: unknown }
    topicA.styleId = 'foreign-1'

    const saved = projectCompatSheet(input)
    // 重新打开后用户在编辑器里「重置样式」
    const reopened = structuredClone(saved)
    delete (reopened.rootTopic.children!.attached![0] as XMindTopic & { chamindStyle?: unknown }).chamindStyle
    const out = projectCompatSheet(reopened)
    expect(stylesOf(out)).toEqual([{ id: 'foreign-1', type: 'topic', properties: { 'svg:fill': '#FF0000' } }])
    expect(styleIdOf(out, a)).toBe('foreign-1')
    expect((out as { chamindConfig?: unknown }).chamindConfig).toBeUndefined()
  })

  it('全部回收后不留下空的 styles 键', () => {
    const saved = projectCompatSheet(sheet(style))
    const reopened = structuredClone(saved)
    delete (reopened.rootTopic.children!.attached![0] as XMindTopic & { chamindStyle?: unknown }).chamindStyle
    const out = projectCompatSheet(reopened)
    expect(stylesOf(out)).toBeUndefined()
    expect('styles' in out).toBe(false)
    expect(styleIdOf(out, a)).toBeUndefined()
    expect('styleId' in (out.rootTopic.children!.attached![0] as object)).toBe(false)
  })

  it('重新打开后删掉的主题不再占登记位：登记随之收缩，最后一个也删光时整份登记消失', () => {
    const saved = projectCompatSheet(sheet({ fontSize: 18 }, { fontSize: 18 }))
    const originOf = (s: XMindSheet): Record<string, string | null> | undefined =>
      (s as { chamindConfig?: { compatStyles?: { origin: Record<string, string | null> } } }).chamindConfig?.compatStyles?.origin
    expect(originOf(saved)).toEqual({ 't-a': null, 't-b': null })
    // 重新打开 → 删掉主题 b → 再存盘：b 的登记位不该留着
    const reopened = structuredClone(saved)
    reopened.rootTopic.children!.attached = reopened.rootTopic.children!.attached!.filter((t) => t.id !== b)
    const once = projectCompatSheet(reopened)
    expect(originOf(once)).toEqual({ 't-a': null })
    expect(stylesOf(once)).toHaveLength(1)
    expect(styleIdOf(once, a)).toBe(styleIdOf(saved, a))
    // 再删掉 a：条目全部回收、登记整份消失
    const again = structuredClone(once)
    again.rootTopic.children!.attached = []
    const last = projectCompatSheet(again)
    expect(stylesOf(last)).toBeUndefined()
    expect((last as { chamindConfig?: unknown }).chamindConfig).toBeUndefined()
  })

  it('markerId 归一钩子：只改钩子返回不同值的标记', () => {
    const input = sheet() as XMindSheet & { styles?: unknown[] }
    const topicA = input.rootTopic.children!.attached![0] as XMindTopic & { markers?: Array<{ markerId: string }> }
    topicA.markers = [{ markerId: 'emo-smile' }, { markerId: 'priority-1' }]
    const out = projectCompatSheet(input, { markerId: (id) => (id === 'emo-smile' ? 'smiley-smile' : id) })
    expect((out.rootTopic.children!.attached![0] as { markers: Array<{ markerId: string }> }).markers).toEqual([
      { markerId: 'smiley-smile' },
      { markerId: 'priority-1' },
    ])
    // 不给钩子时不动标记
    expect(projectCompatSheet(input)).toEqual(input)
  })
})
