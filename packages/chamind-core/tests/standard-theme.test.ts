import { describe, expect, it } from 'vitest'
import {
  darkenInkHex,
  hexRgb,
  mapArrowClass,
  mapShapeClass,
  mixHex,
  parseRootBranchLayout,
  parseStandardTheme,
  parseXMindLengthPx,
  projectStandardTheme,
  relationshipControlOffsets,
  resolveStandardDecoration,
  resolveStandardRelationship,
  resolveStandardVisual,
  sheetStyleProperties,
  topicStandardStyle,
  wcagLuminance,
  type StandardThemeSpec,
} from '../src/xmind/standard-theme'
import { isMasterRange, resolveRange, type XMindRelationship } from '../src/types'
import type { XMindSheet, XMindTopic } from '../src/types'

/** 按 中心主题.xmind（XMind 24.01 真实产出）的 theme 块缩写的最小复刻 */
function rainbowSheet(): XMindSheet {
  const role = (props: Record<string, string>): unknown => ({ id: 'x', properties: props })
  return {
    id: 's1',
    class: 'sheet',
    title: '思维导图',
    rootTopic: { id: 'root', class: 'topic', title: '中心主题', structureClass: 'org.xmind.ui.map.clockwise' },
    theme: {
      map: role({
        'svg:fill': '#ffffff',
        'multi-line-colors': '#F9423A #F6A04D #F3D321 #00BC7B #486AFF #4D49BE',
        'color-list': '#000229 #1F2766 #52CC83 #4D86DB #99142F #245570',
        'line-tapered': 'none',
      }),
      centralTopic: role({
        'fo:font-size': '30pt',
        'fo:font-weight': '500',
        'fo:color': 'inherited',
        'svg:fill': '#000229',
        'line-width': '3pt',
        'line-color': '#000229',
        'line-class': 'org.xmind.branchConnection.curve',
        'border-line-width': '0pt',
        'shape-class': 'org.xmind.topicShape.roundedRect',
        'fo:text-align': 'center',
      }),
      mainTopic: role({
        'fo:font-size': '18pt',
        'fo:font-weight': '500',
        'fo:color': 'inherited',
        'svg:fill': 'inherited',
        'fill-pattern': 'solid',
        'line-width': '2pt',
        'line-class': 'org.xmind.branchConnection.roundedElbow',
        'border-line-width': '0pt',
        'shape-class': 'org.xmind.topicShape.roundedRect',
        'fo:text-align': 'left',
      }),
      subTopic: role({
        'fo:font-size': '14pt',
        'fo:font-weight': '400',
        'svg:fill': 'inherited',
        'fill-pattern': 'solid',
        'line-width': '2pt',
        'line-class': 'org.xmind.branchConnection.roundedElbow',
        'shape-class': 'org.xmind.topicShape.roundedRect',
        'fo:text-align': 'left',
      }),
      floatingTopic: role({ 'svg:fill': '#EEEBEE', 'fo:font-size': '14pt', 'fo:font-weight': '500', 'fo:color': 'inherited', 'border-line-width': '0pt' }),
      summaryTopic: role({ 'svg:fill': '#000229', 'fill-pattern': 'none', 'border-line-color': '#000229' }),
      importantTopic: role({ 'svg:fill': '#460400', 'border-line-color': '#460400' }),
      minorTopic: role({ 'svg:fill': '#703D00', 'border-line-color': '#703D00' }),
      expiredTopic: role({ 'fo:text-decoration': 'line-through', 'fill-pattern': 'none' }),
      boundary: role({ 'line-width': '2', 'line-color': '#000229', 'line-pattern': 'dash' }),
      summary: role({ 'line-width': '2pt', 'line-color': '#000229', 'line-pattern': 'solid' }),
      relationship: role({
        'line-width': '2',
        'line-color': '#000229',
        'line-pattern': 'dash',
        'fo:font-size': '13pt',
        'arrow-begin-class': 'org.xmind.arrowShape.none',
        'arrow-end-class': 'org.xmind.arrowShape.triangle',
      }),
    },
  } as unknown as XMindSheet
}

const specOf = (sheet: XMindSheet): StandardThemeSpec => parseStandardTheme(sheet)!

describe('parseStandardTheme', () => {
  it('显式选用 chaMind 主题的表不解析（自有协议优先）；只存了局部设置的表照常走标准主题', () => {
    const s = rainbowSheet() as XMindSheet & { chamindConfig?: Record<string, unknown> }
    // 1205/7.md 复审抓到的自伤：此前只要出现 chamindConfig 就整图变回默认外观——
    // 而标签色 / 演说配置 / 联系线手柄 / 落盘登记（compatStyles）都会往里写
    s.chamindConfig = { tabColor: '#FF0000', relControls: {}, compatStyles: { ids: [], origin: {} } }
    expect(parseStandardTheme(s)).not.toBeNull()
    s.chamindConfig = { themeId: 'xmind-classic' }
    expect(parseStandardTheme(s)).toBeNull()
    s.chamindConfig = { themeId: 42 }
    expect(parseStandardTheme(s)).not.toBeNull()
  })
  it('残缺 theme（无中心/主题/子题角色）不解析', () => {
    const s = { id: 's', class: 'sheet', rootTopic: { id: 'r', class: 'topic', title: 'x' }, theme: { map: { properties: { 'svg:fill': '#fff' } } } } as unknown as XMindSheet
    expect(parseStandardTheme(s)).toBeNull()
    expect(parseStandardTheme({ id: 's', class: 'sheet', rootTopic: { id: 'r', class: 'topic', title: 'x' } } as unknown as XMindSheet)).toBeNull()
  })
  it('解析色板 / 墨色 / 锥形开关 / 画布底色', () => {
    const spec = specOf(rainbowSheet())
    expect(spec.multiLine).toEqual(['#F9423A', '#F6A04D', '#F3D321', '#00BC7B', '#486AFF', '#4D49BE'])
    expect(spec.ink).toBe('#000229')
    expect(spec.canvasBg).toBe('#ffffff')
    expect(spec.lineTapered).toBe(false)
  })
  it('styles[] 引用层：角色只带 styleId、主题只带 styleId 的属性都读得到，内联属性盖在引用之上', () => {
    const s = rainbowSheet() as XMindSheet & { styles?: unknown[]; theme?: Record<string, unknown> }
    s.styles = [
      { id: 'st-main', type: 'topic', properties: { 'svg:fill': '#123456', 'fo:font-size': '20pt', 'fo:color': '#ABCDEF' } },
      { id: 'st-topic', type: 'topic', properties: { 'svg:fill': '#654321', 'fo:font-weight': 'bold' } },
    ]
    s.theme = { ...s.theme!, mainTopic: { styleId: 'st-main', type: 'topic' }, subTopic: (s.theme!.subTopic as Record<string, unknown>) }
    const spec = specOf(s)
    expect(spec.roles.mainTopic?.['svg:fill']).toBe('#123456')
    const main = resolveStandardVisual(spec, { role: 'mainTopic', level: 1, branchIndex: 0 })
    expect(main.fill).toBe('#123456')
    expect(main.fontSize).toBe(20)
    // 主题级：styleId 引用的条目 + 内联属性，内联优先
    const topic = { id: 't', styleId: 'st-topic', style: { properties: { 'fo:color': '#111111' } } } as unknown as XMindTopic
    expect(topicStandardStyle(s, topic)).toEqual({ 'svg:fill': '#654321', 'fo:font-weight': 'bold', 'fo:color': '#111111' })
    expect(sheetStyleProperties(s).get('st-topic')).toEqual({ 'svg:fill': '#654321', 'fo:font-weight': 'bold' })
    // 只带 id、没有属性的 style 引用（{ id }）也按引用查表
    expect(topicStandardStyle(s, { id: 't2', style: { id: 'st-topic' } } as unknown as XMindTopic)).toEqual({ 'svg:fill': '#654321', 'fo:font-weight': 'bold' })
    expect(topicStandardStyle(s, { id: 't3' } as unknown as XMindTopic)).toBeNull()
    expect(resolveStandardVisual(spec, { role: 'subTopic', level: 2, branchIndex: 0, inline: topicStandardStyle(s, topic)! }).fill).toBe('#654321')
  })
  it('styles[] 缓存按数组对象走：草稿读过样式表后整体替换 styles，读到的是新表（草稿期的结论不进已提交状态）', () => {
    const committed = rainbowSheet() as XMindSheet & { styles?: unknown[] }
    committed.styles = [{ id: 'st-topic', type: 'topic', properties: { 'svg:fill': '#654321' } }]
    // 编辑器的写路径：structuredClone 出草稿 → 配方先读后写 → 草稿原样成为状态
    const draft = structuredClone(committed)
    const topic = { id: 't', styleId: 'st-topic' } as unknown as XMindTopic
    expect(topicStandardStyle(draft, topic)).toEqual({ 'svg:fill': '#654321' })
    draft.styles = [{ id: 'st-topic', type: 'topic', properties: { 'svg:fill': '#123456', 'fo:font-weight': 'bold' } }]
    expect(topicStandardStyle(draft, topic)).toEqual({ 'svg:fill': '#123456', 'fo:font-weight': 'bold' })
    // 已提交的那张不受影响
    expect(topicStandardStyle(committed, topic)).toEqual({ 'svg:fill': '#654321' })
    // 没有 styles 的表不缓存
    expect(sheetStyleProperties({ id: 'x' } as unknown as XMindSheet).size).toBe(0)
  })
  it('表级 style（SDK Sheet.style）盖在 map 角色之上', () => {
    const s = rainbowSheet() as XMindSheet & { style?: unknown }
    s.style = { properties: { 'svg:fill': '#101010', 'line-tapered': 'tapered' } }
    const spec = specOf(s)
    expect(spec.canvasBg).toBe('#101010')
    expect(spec.lineTapered).toBe(true)
  })
})

describe('resolveStandardVisual：真实文件实测标定（缩略图比例尺 1.77，"18pt" = 18 世界像素）', () => {
  const spec = specOf(rainbowSheet())
  it('中心：#000229 白字 30px 居中，出线 curve 3px，盒子 177×69（内边距 26.7 / 13.5，圆角 9.5）', () => {
    const v = resolveStandardVisual(spec, { role: 'centralTopic', level: 0, branchIndex: 0 })
    expect(v.fill).toBe('#000229')
    expect(v.textColor).toBe('#FFFFFF')
    expect(v.fontSize).toBe(30)
    expect(v.fontWeight).toBe(500)
    expect(v.textAlign).toBe('center')
    expect(v.shape).toBe('roundedRect')
    expect(v.outLineClass).toBe('curve')
    expect(v.outLineWidth).toBe(3)
    expect(v.padX).toBeCloseTo(26.7, 1)
    expect(v.padY).toBeCloseTo(13.5, 1)
    expect(v.radius).toBe(9.5)
  })
  it('一级分支：分支 1 = #F9423A 白字（WCAG 亮度 0.24 < 0.32）；分支 4 = #00BC7B 墨色字（0.37 > 0.32，文档 0.52 阈值被此实测证伪）', () => {
    const red = resolveStandardVisual(spec, { role: 'mainTopic', level: 1, branchIndex: 0 })
    expect(red.fill).toBe('#F9423A')
    expect(red.textColor).toBe('#FFFFFF')
    expect(red.fontSize).toBe(18)
    expect(red.textAlign).toBe('left')
    expect(red.borderStyle).toBe('none')
    expect(red.outLineClass).toBe('roundedElbow')
    expect(red.outLineWidth).toBe(2)
    // 盒子实测 121×43.5：18 + 4 汉字 72 + 空格与数字 ≈ 85，余下左右各 ≈ 18；行高 1.42×18 = 25.6，余下上下各 ≈ 9
    expect(red.padX).toBeCloseTo(17.1, 1)
    expect(red.padY).toBeCloseTo(9, 1)
    expect(wcagLuminance('#00BC7B')).toBeGreaterThan(0.32)
    const green = resolveStandardVisual(spec, { role: 'mainTopic', level: 1, branchIndex: 3 })
    expect(green.fill).toBe('#00BC7B')
    expect(green.textColor).toBe('#000229')
  })
  it('子主题：全层级同一档 20% 淡底（实测 8 级同色，无阶梯），文字 = 加深的分支色（实测 #620703），14px', () => {
    for (const level of [2, 3, 4, 5, 8]) {
      const v = resolveStandardVisual(spec, { role: 'subTopic', level, branchIndex: 0 })
      expect(v.fill).toBe('#FED9D8')
      expect(v.branchBase).toBe('#F9423A')
      expect(v.fontSize).toBe(14)
      expect(v.fontWeight).toBe(400)
      expect(v.textAlign).toBe('left')
      // 盒子实测 63.3×30.5：内边距左右 ≈ 4.9、上下 ≈ 5.3
      expect(v.padX).toBeCloseTo(4.9, 1)
      expect(v.padY).toBeCloseTo(5.32, 1)
    }
    const ink = resolveStandardVisual(spec, { role: 'subTopic', level: 2, branchIndex: 0 }).textColor
    expect(ink).not.toBe('#000229')
    // 实测真实文件文字色 = #620703；拟合公式（HSV V×0.4、S×1.25）输出 #640804——每通道误差 ≤2/255，逐通道断言
    const got = hexRgb(darkenInkHex('#F9423A'))
    const want = hexRgb('#620703')
    expect(got.map((v, i) => Math.abs(v - want[i])).every((d) => d <= 2)).toBe(true)
  })
  it('自由主题：#EEEBEE 底 + 墨色字、无边框、14px w500（盒子实测 78×40）；概要：透明底 + 墨色描边', () => {
    const fl = resolveStandardVisual(spec, { role: 'floatingTopic', level: 1, branchIndex: 2 })
    expect(fl.fill).toBe('#EEEBEE')
    expect(fl.textColor).toBe('#000229')
    expect(fl.borderStyle).toBe('none')
    expect(fl.fontSize).toBe(14)
    expect(fl.fontWeight).toBe(500)
    expect(fl.padX).toBeCloseTo(10.99, 1)
    expect(fl.padY).toBeCloseTo(10.08, 1)
    const sum = resolveStandardVisual(spec, { role: 'summaryTopic', level: 2, branchIndex: 0 })
    expect(sum.fill).toBe('transparent')
    expect(sum.borderStyle).toBe('solid')
    expect(sum.borderWidth).toBeCloseTo(1.5, 1)
    expect(sum.borderColor).toBe('#000229')
  })
  it('概要实体在缺 summaryTopic 角色时也走透明底默认（不吃子主题淡底）', () => {
    const bare = structuredClone(rainbowSheet()) as Parameters<typeof parseStandardTheme>[0]
    delete (bare.theme as Record<string, unknown>).summaryTopic
    const v = resolveStandardVisual(parseStandardTheme(bare)!, { role: 'summaryTopic', level: 2, branchIndex: 0 })
    expect(v.fill).toBe('transparent')
    expect(v.borderStyle).toBe('solid')
    expect(v.borderWidth).toBeCloseTo(1.5, 1)
    expect(v.textColor).toBe('#000229')
  })
  it('`svg:fill` 整条链上都没有 = 不画底（官方 business / snowbrush 主题的子主题就是纯文字）', () => {
    const s = structuredClone(rainbowSheet()) as XMindSheet
    const sub = (s.theme as Record<string, Record<string, Record<string, string>>>).subTopic
    delete sub.properties['svg:fill']
    delete sub.properties['fill-pattern']
    sub.properties['fo:color'] = '#434B54'
    const v = resolveStandardVisual(parseStandardTheme(s)!, { role: 'subTopic', level: 3, branchIndex: 0 })
    expect(v.fill).toBe('transparent')
    expect(v.textColor).toBe('#434B54')
  })

  it('主题内联样式（styleId 引用的条目 + topic.style.properties）盖过角色样式', () => {
    const v = resolveStandardVisual(spec, { role: 'mainTopic', level: 1, branchIndex: 1, inline: { 'svg:fill': '#123456', 'fo:font-size': '22pt' } })
    expect(v.fill).toBe('#123456')
    expect(v.fontSize).toBe(22)
  })
  it('语义快捷样式（topic.class → important / minor / expired）盖过角色：实心底优先于淡底，过期 = 斜体 + 删除线', () => {
    const imp = resolveStandardVisual(spec, { role: 'subTopic', level: 2, branchIndex: 0, semantic: 'importantTopic' })
    expect(imp.fill).toBe('#460400')
    const expired = resolveStandardVisual(spec, { role: 'subTopic', level: 2, branchIndex: 0, semantic: 'expiredTopic' })
    expect(expired.fill).toBe('transparent')
    expect(expired.lineThrough).toBe(true)
    // 官方 business 主题的 expiredTopic 是斜体 + 删除线
    const business = {
      id: 's2',
      class: 'sheet',
      title: 'x',
      rootTopic: { id: 'r', title: 'x' },
      theme: {
        centralTopic: { properties: { 'svg:fill': '#5A729A' } },
        mainTopic: { properties: { 'svg:fill': '#96D2E7' } },
        subTopic: { properties: { 'fo:color': '#434B54', 'fo:font-size': '11pt' } },
        expiredTopic: { properties: { 'fo:font-style': 'italic', 'fo:text-decoration': ' line-through' } },
      },
    } as unknown as XMindSheet
    const bSpec = parseStandardTheme(business)!
    const bExpired = resolveStandardVisual(bSpec, { role: 'subTopic', level: 2, branchIndex: 0, semantic: 'expiredTopic' })
    expect(bExpired.italic).toBe(true)
    expect(bExpired.lineThrough).toBe(true)
    expect(bExpired.fontSize).toBe(11)
    // 单色主题没有彩虹色板：分支基色退到角色链上的 line-color
    const bMain = resolveStandardVisual(bSpec, { role: 'mainTopic', level: 1, branchIndex: 3 })
    expect(bMain.fill).toBe('#96D2E7')
  })
  it('levelN 角色：level3 对第 3 层及更深主题生效，level4 再盖住 level3', () => {
    const s = structuredClone(rainbowSheet()) as XMindSheet & { theme: Record<string, unknown> }
    s.theme.level3 = { properties: { 'fo:font-size': '12pt', 'fo:color': '#111111' } }
    s.theme.level5 = { properties: { 'fo:font-size': '10pt' } }
    const v = parseStandardTheme(s)!
    expect(resolveStandardVisual(v, { role: 'subTopic', level: 2, branchIndex: 0 }).fontSize).toBe(14)
    const l3 = resolveStandardVisual(v, { role: 'subTopic', level: 3, branchIndex: 0 })
    expect(l3.fontSize).toBe(12)
    expect(l3.textColor).toBe('#111111')
    const l6 = resolveStandardVisual(v, { role: 'subTopic', level: 6, branchIndex: 0 })
    expect(l6.fontSize).toBe(10)
    expect(l6.textColor).toBe('#111111')
  })
})

describe('工具函数', () => {
  it('长度解析："18pt" 就是 18 世界像素（三处实测标定），px 原值，inherited/none 走兜底', () => {
    expect(parseXMindLengthPx('18pt', 0)).toBe(18)
    expect(parseXMindLengthPx('2', 0)).toBe(2)
    expect(parseXMindLengthPx('0pt', 5)).toBe(0)
    expect(parseXMindLengthPx('inherited', 3)).toBe(3)
    expect(parseXMindLengthPx('none', 3)).toBe(3)
    expect(parseXMindLengthPx(undefined, 3)).toBe(3)
  })
  it('形状映射：官方类名 → 我们的 id，未知形状返回 null', () => {
    expect(mapShapeClass('org.xmind.topicShape.roundedRect')).toBe('roundedRect')
    expect(mapShapeClass('org.xmind.topicShape.underline')).toBe('underline')
    expect(mapShapeClass('org.xmind.topicShape.ellipserect')).toBe('ellipse')
    expect(mapShapeClass('org.xmind.topicShape.diamond')).toBe('diamond')
    expect(mapShapeClass('org.xmind.topicShape.cloud')).toBeNull()
    expect(mapShapeClass(undefined)).toBeNull()
  })
  it('箭头类别：none / triangle / open / diamond / dot / stealth，缺省回落到 triangle', () => {
    expect(mapArrowClass('org.xmind.arrowShape.none')).toBe('none')
    expect(mapArrowClass(undefined, 'none')).toBe('none')
    expect(mapArrowClass('org.xmind.arrowShape.triangle')).toBe('triangle')
    expect(mapArrowClass('org.xmind.arrowShape.open-arrow')).toBe('openArrow')
    expect(mapArrowClass('org.xmind.arrowShape.diamond')).toBe('diamond')
    expect(mapArrowClass('org.xmind.arrowShape.dot')).toBe('dot')
    expect(mapArrowClass('org.xmind.arrowShape.stealth-arrow')).toBe('stealth')
    expect(mapArrowClass(undefined)).toBe('triangle')
  })
  it('mixHex 20% 分支色叠白 = 实测的 #FED9D8', () => {
    expect(mixHex('#F9423A', '#FFFFFF', 0.2).toUpperCase()).toBe('#FED9D8')
  })
  it('装饰样式：外框 2px 虚线、概要 2px 实线', () => {
    const spec = specOf(rainbowSheet())
    expect(resolveStandardDecoration(spec, 'boundary')).toMatchObject({ color: '#000229', width: 2, dash: true })
    expect(resolveStandardDecoration(spec, 'summary').width).toBe(2)
    expect(resolveStandardDecoration(spec, 'summary').dash).toBe(false)
  })
  it('联系线：theme.relationship 角色（真实文件：2px 虚线、起点无箭头、终点三角、13pt 标签），联系线自己的样式盖过角色', () => {
    const s = rainbowSheet() as XMindSheet & { relationships?: unknown[] }
    s.relationships = [{ id: 'r1', end1Id: 'a', end2Id: 'b' }]
    const spec = specOf(s)
    expect(resolveStandardRelationship(s, spec)).toEqual({ color: '#000229', width: 2, dash: true, beginArrow: 'none', endArrow: 'triangle', fontSize: 13 })
    s.relationships = [
      {
        id: 'r2',
        end1Id: 'a',
        end2Id: 'b',
        style: { properties: { 'line-color': '#FF0000', 'line-pattern': 'solid', 'arrow-begin-class': 'org.xmind.arrowShape.open-arrow', 'arrow-end-class': 'org.xmind.arrowShape.none' } },
      },
    ]
    expect(resolveStandardRelationship(s, spec, s.relationships[0] as XMindRelationship)).toEqual({ color: '#FF0000', width: 2, dash: false, beginArrow: 'openArrow', endArrow: 'none', fontSize: 13 })
  })
  it('官方 controlPoints：键 0 / 1 各是相对自己端点的偏移；缺键、非数都不出', () => {
    expect(relationshipControlOffsets({ id: 'r', end1Id: 'a', end2Id: 'b', controlPoints: { '0': { x: 10, y: -5 }, '1': { x: -20, y: 3 } } })).toEqual({
      cp1: { dx: 10, dy: -5 },
      cp2: { dx: -20, dy: 3 },
    })
    expect(relationshipControlOffsets({ id: 'r', end1Id: 'a', end2Id: 'b' })).toEqual({})
    expect(relationshipControlOffsets({ id: 'r', end1Id: 'a', end2Id: 'b', controlPoints: { '0': { x: 'a', y: 1 } as unknown as { x: number; y: number } } })).toEqual({})
  })
  it('master 范围 = 全部子主题', () => {
    expect(isMasterRange('master')).toBe(true)
    expect(resolveRange('master', 4)).toEqual([0, 3])
    expect(resolveRange('master', 0)).toBeNull()
    expect(resolveRange('(1,2)', 4)).toEqual([1, 2])
  })
})

describe('projectStandardTheme：表级主题回写', () => {
  it('只写规格里给的键；角色原有 id / type / 未知属性保留；缺的角色按确定性 id 新建；不改入参', () => {
    const sheet = {
      id: 'sheet-1',
      theme: {
        centralTopic: { id: 'keep-me', type: 'topic', properties: { 'svg:fill': '#OLDOLD', 'custom-key': 'v' } },
        map: { id: 'keep-map', type: 'map', properties: { 'svg:fill': '#FFFFFF', 'multi-line-colors': '#111111' } },
      },
    } as unknown as XMindSheet
    const out = projectStandardTheme(sheet, {
      canvasBg: '#FBF8F1',
      multiLineColors: ['#AABBCC', '#DDEEFF'],
      lineTapered: false,
      roles: {
        centralTopic: { fill: '#123456', textColor: '#FFFFFF', fontSize: 22, fontWeight: 600, textAlign: 'center', shape: 'roundedRect', borderStyle: 'none', lineClass: 'curve', lineWidth: 2.4 },
        mainTopic: { fill: 'inherited', textColor: 'inherited', fontSize: 16, shape: 'underline', borderStyle: 'solid', borderWidth: 2, borderColor: 'inherited' },
        subTopic: { fill: 'none' },
      },
    })
    const theme = out.theme as Record<string, Record<string, unknown>>
    expect(theme.centralTopic!.id).toBe('keep-me')
    expect(theme.centralTopic!.properties).toMatchObject({ 'svg:fill': '#123456', 'fo:color': '#FFFFFF', 'fo:font-size': '22pt', 'fo:font-weight': '600', 'fo:text-align': 'center', 'shape-class': 'org.xmind.topicShape.roundedRect', 'border-line-width': '0', 'line-class': 'org.xmind.branchConnection.curve', 'line-width': '2.4pt', 'custom-key': 'v' })
    expect(theme.mainTopic!.type).toBe('topic')
    // 已有角色不替它补 type / 不动未知键（正版写出的角色只有 id + properties）
    expect(theme.centralTopic!.type).toBe('topic')
    expect((theme.centralTopic!.properties as Record<string, unknown>)['fill-pattern']).toBe('solid')
    const bare = projectStandardTheme({ id: 's', theme: { map: { id: 'm', properties: { 'svg:fill': '#FFFFFF' } } } } as unknown as XMindSheet, { lineTapered: true })
    expect((bare.theme as Record<string, Record<string, unknown>>).map).toEqual({ id: 'm', properties: { 'svg:fill': '#FFFFFF', 'line-tapered': 'tapered' } })
    expect(theme.mainTopic!.properties).toMatchObject({ 'svg:fill': 'inherited', 'fill-pattern': 'solid', 'fo:color': 'inherited', 'fo:font-size': '16pt', 'shape-class': 'org.xmind.topicShape.underline', 'border-line-width': '2pt', 'border-line-color': 'inherited', 'border-line-pattern': 'solid' })
    expect(theme.subTopic!.properties).toMatchObject({ 'svg:fill': 'none', 'fill-pattern': 'none' })
    expect(theme.map!.id).toBe('keep-map')
    expect(theme.map!.type).toBe('map')
    expect(theme.map!.properties).toMatchObject({ 'svg:fill': '#FBF8F1', 'multi-line-colors': '#AABBCC #DDEEFF', 'line-tapered': 'none' })
    expect('color-list' in (theme.map!.properties as object)).toBe(false)
    // 入参不动
    expect(((sheet.theme as Record<string, { properties?: Record<string, unknown> }>).centralTopic!.properties!['svg:fill'])).toBe('#OLDOLD')
    expect((sheet.theme as Record<string, unknown>).subTopic).toBeUndefined()
    // 反复保存字节稳定：同一张表、同一规格 → 同一个结果；新建角色的 id 可复现
    const again = projectStandardTheme(sheet, {
      roles: { subTopic: { fill: 'none' } },
    })
    expect((again.theme as Record<string, Record<string, unknown>>).subTopic!.id).toBe(theme.subTopic!.id)
    expect(JSON.stringify(projectStandardTheme(out, {}))).toBe(JSON.stringify(out))
  })
})

describe('parseRootBranchLayout', () => {
  it('clockwise 结构 + right-number 扩展', () => {
    expect(parseRootBranchLayout(rainbowSheet())).toEqual({ clockwise: true, rightCount: null })
    const s = rainbowSheet()
    s.rootTopic.extensions = [{ provider: 'org.xmind.ui.map.unbalanced', content: { 'right-number': 3 } }]
    expect(parseRootBranchLayout(s)).toEqual({ clockwise: true, rightCount: 3 })
    s.rootTopic.extensions = [{ provider: 'org.xmind.ui.map.unbalanced', content: { 'right-number': -1 } }]
    expect(parseRootBranchLayout(s).rightCount).toBeNull()
    const plain = { ...rainbowSheet(), rootTopic: { ...rainbowSheet().rootTopic, structureClass: 'org.xmind.ui.map.unbalanced' } }
    expect(parseRootBranchLayout(plain)).toEqual({ clockwise: false, rightCount: null })
  })
})
