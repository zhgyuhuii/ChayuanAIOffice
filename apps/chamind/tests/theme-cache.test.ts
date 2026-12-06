// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
import {
  ALL_SKELETONS,
  DEFAULT_SHEET_CONFIG,
  getSheetConfig,
  resolveTopicVisual,
  skeletonConfigPatch,
  standardThemeOf,
  usesStandardTheme,
} from '../src/renderer/chamind/theme'

/**
 * 表级派生缓存 × 草稿（1205/7.md 复审 R48x 真机抓到的一类缺陷）。
 * 编辑器的写路径是「structuredClone 出草稿 → 配方先读后写 → 草稿原样成为状态」。
 * 按表对象缓存的结论如果是在配方里读草稿时记下的，就会跟着草稿进入已提交状态。
 */

const SK_CLASSIC = ALL_SKELETONS.find((s) => s.id === 'sk-mm-classic')!
const SK_CAPSULE = ALL_SKELETONS.find((s) => s.id === 'sk-mm-capsule')!

type SheetExtras = XMindSheet & { chamindConfig?: Record<string, unknown>; styles?: unknown[] }

/** 按 中心主题.xmind（XMind 24.01 真实产出）的 theme 块缩写的最小复刻：中心 30px / 一级 18px / 子级 14px，锥形关 */
function standardSheet(): SheetExtras {
  const role = (properties: Record<string, string>): unknown => ({ id: 'x', properties })
  const main = (n: number): XMindTopic => ({ id: `m${n}`, class: 'topic', title: `分支主题 ${n}`, children: { attached: [{ id: `m${n}s`, class: 'topic', title: '子主题' }] } })
  return {
    id: 's1',
    class: 'sheet',
    title: '思维导图',
    rootTopic: {
      id: 'root',
      class: 'topic',
      title: '中心主题',
      structureClass: 'org.xmind.ui.map.clockwise',
      children: { attached: [main(1), main(2), main(3)] },
    } as XMindTopic,
    theme: {
      map: role({
        'svg:fill': '#ffffff',
        'multi-line-colors': '#F9423A #F6A04D #F3D321 #00BC7B #486AFF #4D49BE',
        'color-list': '#000229 #1F2766 #52CC83 #4D86DB #99142F #245570',
        'line-tapered': 'none',
      }),
      centralTopic: role({ 'fo:font-size': '30pt', 'fo:font-weight': '500', 'fo:color': 'inherited', 'svg:fill': '#000229', 'border-line-width': '0pt' }),
      mainTopic: role({ 'fo:font-size': '18pt', 'fo:font-weight': '500', 'fo:color': 'inherited', 'svg:fill': 'inherited', 'fill-pattern': 'solid', 'border-line-width': '0pt' }),
      subTopic: role({ 'fo:font-size': '14pt', 'fo:font-weight': '400', 'svg:fill': 'inherited', 'fill-pattern': 'solid', 'border-line-width': '0pt' }),
    },
  } as unknown as SheetExtras
}

const mainOf = (sheet: SheetExtras, n = 1): XMindTopic => sheet.rootTopic.children!.attached![n - 1]!

describe('标准主题缓存 × 草稿', () => {
  it('骨架卡（显式换皮）：配方里读过草稿再写 themeId，这张表随后原样成为状态——必须按 chaMind 主题解析', () => {
    const committed = standardSheet()
    const specCommitted = standardThemeOf(committed)!
    const draft = structuredClone(committed)
    const specBefore = standardThemeOf(draft)!
    expect(specBefore).toEqual(specCommitted)
    // 配方里的「读」：usesStandardTheme / getSheetConfig / skeletonConfigPatch 内部都走 standardThemeOf(draft)
    expect(usesStandardTheme(draft)).toBe(true)
    expect(getSheetConfig(draft).lineTapering).toBe(false)
    // 配方里的「写」：切到 chaMind 主题
    draft.chamindConfig = { ...skeletonConfigPatch(draft, SK_CLASSIC, { switchTheme: true }) }
    expect(draft.chamindConfig.themeId).toBe('xmind-classic')
    expect(standardThemeOf(draft)).toBeNull()
    expect(usesStandardTheme(draft)).toBe(false)
    expect(resolveTopicVisual(mainOf(draft), 1, 0, draft).fontSize).toBe(16)
    expect(resolveTopicVisual(draft.rootTopic, 0, 0, draft).fontSize).toBe(22)
    // 撤销 = 回到旧表对象：仍是文件自带的标准外观
    expect(standardThemeOf(committed)).toBe(specCommitted)
    expect(resolveTopicVisual(mainOf(committed), 1, 0, committed).fontSize).toBe(18)
  })

  it('结构下拉（不换皮）：标准文件只记骨架编号，外观仍是文件的 theme 块', () => {
    const draft = standardSheet()
    draft.chamindConfig = { ...skeletonConfigPatch(draft, SK_CLASSIC) }
    expect(draft.chamindConfig).toEqual({ skeletonId: 'sk-mm-classic' })
    expect(usesStandardTheme(draft)).toBe(true)
    expect(standardThemeOf(draft)!.lineTapered).toBe(false)
    expect(resolveTopicVisual(mainOf(draft), 1, 0, draft).fontSize).toBe(18)
    // 表上已有的局部设置原样保留
    const toggled = standardSheet()
    toggled.chamindConfig = { coloredBranch: false, tabColor: '#FF0000' }
    expect(skeletonConfigPatch(toggled, SK_CAPSULE)).toEqual({ coloredBranch: false, tabColor: '#FF0000', skeletonId: 'sk-mm-capsule' })
    expect(usesStandardTheme(toggled)).toBe(true)
  })

  it('显式换皮不带走文件自带主题推导出的画布底色 / 锥形，用户明确存下的设置保留', () => {
    const draft = standardSheet()
    // 文件 theme 块推导出的默认（getSheetConfig）：锥形关
    expect(getSheetConfig(draft).lineTapering).toBe(false)
    const patch = skeletonConfigPatch(draft, SK_CLASSIC, { switchTheme: true })
    expect(patch.themeId).toBe(DEFAULT_SHEET_CONFIG.themeId)
    expect(patch.lineTapering).toBe(SK_CLASSIC.lineTapering)
    expect(patch.canvasBg).toBe(DEFAULT_SHEET_CONFIG.canvasBg)
    expect(patch.skeletonId).toBe(SK_CLASSIC.id)
    // 用户在检查器里明确存下的开关不被默认值冲掉
    const toggled = standardSheet()
    toggled.chamindConfig = { coloredBranch: false, canvasBg: '#F0F0F0', tabColor: '#FF0000' }
    const kept = skeletonConfigPatch(toggled, SK_CLASSIC, { switchTheme: true })
    expect(kept).toMatchObject({ coloredBranch: false, canvasBg: '#F0F0F0', tabColor: '#FF0000', themeId: DEFAULT_SHEET_CONFIG.themeId, skeletonId: SK_CLASSIC.id })
  })

  it('已是 chaMind 主题的表：换结构 / 换皮都保持表上存的那个主题与设置', () => {
    const sheet = standardSheet()
    sheet.chamindConfig = { themeId: 'xmind-classic', coloredBranch: false, tabColor: '#FF0000' }
    expect(usesStandardTheme(sheet)).toBe(false)
    expect(skeletonConfigPatch(sheet, SK_CAPSULE)).toMatchObject({ themeId: 'xmind-classic', coloredBranch: false, tabColor: '#FF0000', skeletonId: 'sk-mm-capsule', branchLineStyle: SK_CAPSULE.branchStyle, lineTapering: SK_CAPSULE.lineTapering })
    expect(skeletonConfigPatch(sheet, SK_CAPSULE, { switchTheme: true })).toMatchObject({ themeId: 'xmind-classic', coloredBranch: false, tabColor: '#FF0000', skeletonId: 'sk-mm-capsule' })
  })
})

describe('标准主题缓存键 = 结论所依赖的对象', () => {
  it('chamindConfig 整体替换：现看、不进缓存（去掉 themeId 即回到标准主题）', () => {
    const sheet = standardSheet()
    sheet.chamindConfig = { themeId: 'xmind-classic' }
    expect(standardThemeOf(sheet)).toBeNull()
    sheet.chamindConfig = { tabColor: '#FF0000' }
    expect(standardThemeOf(sheet)).not.toBeNull()
    sheet.chamindConfig = undefined
    expect(standardThemeOf(sheet)).not.toBeNull()
  })

  it('theme 块整体替换后按新主题解析，不沿用旧 theme 对象上的结论', () => {
    const sheet = standardSheet()
    expect(standardThemeOf(sheet)!.ink).toBe('#000229')
    const theme = sheet.theme as Record<string, { properties: Record<string, string> }>
    sheet.theme = {
      ...theme,
      map: { ...theme.map!, properties: { ...theme.map!.properties, 'color-list': '#111111 #1F2766 #52CC83 #4D86DB #99142F #245570' } },
    }
    expect(standardThemeOf(sheet)!.ink).toBe('#111111')
    // 没有 theme 块 / theme 不是对象：不解析
    const bare = standardSheet()
    delete bare.theme
    expect(standardThemeOf(bare)).toBeNull()
    bare.theme = 'x'
    expect(standardThemeOf(bare)).toBeNull()
  })

  it('styles[] / 表级 style 整体替换后结论跟着走', () => {
    const sheet = standardSheet()
    const theme = sheet.theme as Record<string, unknown>
    sheet.theme = { ...theme, mainTopic: { styleId: 'st-main', type: 'topic' } }
    sheet.styles = [{ id: 'st-main', type: 'topic', properties: { 'svg:fill': '#123456', 'fo:font-size': '20pt' } }]
    expect(standardThemeOf(sheet)!.roles.mainTopic?.['fo:font-size']).toBe('20pt')
    expect(resolveTopicVisual(mainOf(sheet), 1, 0, sheet).fontSize).toBe(20)
    sheet.styles = [{ id: 'st-main', type: 'topic', properties: { 'svg:fill': '#123456', 'fo:font-size': '24pt' } }]
    expect(resolveTopicVisual(mainOf(sheet), 1, 0, sheet).fontSize).toBe(24)
    sheet.style = { properties: { 'line-tapered': 'tapered' } }
    expect(standardThemeOf(sheet)!.lineTapered).toBe(true)
  })
})
