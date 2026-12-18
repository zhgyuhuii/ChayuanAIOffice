import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ARRANGE_ROWS,
  ARRANGE_SECTIONS,
  arrangeRowDisabled,
  arrangeRowKey,
  effectiveAlignTarget,
  isArrangeSubmenu,
  type ArrangeRow,
  type ArrangeState,
} from '../src/renderer/commands/arrange-menu'
import { runRibbonCommand, type CommandHost } from '../src/renderer/commands/menu-commands'
import * as arrangeActions from '../src/renderer/arrange-actions'
import type { ActionCtx } from '../src/renderer/action-context'

vi.mock('@chaoffice/ui', () => ({ WORDART_PRESETS: [] }))
vi.mock('../src/renderer/insert-presets', () => ({
  CHART_GALLERY: [],
  SMARTART_GALLERY: [],
  CONVERT_SMARTART: [],
}))
vi.mock('../src/renderer/arrange-actions', () => ({
  lockTargets: vi.fn(() => []),
  toggleLock: vi.fn(),
  canReorderObjects: vi.fn(() => false),
  canReorderOverlapping: vi.fn(() => false),
  alignSelected: vi.fn(),
  reorderSelected: vi.fn(),
  groupSelected: vi.fn(),
  ungroupSelected: vi.fn(),
  regroupSelected: vi.fn(),
  rotateSelected: vi.fn(),
  flipSelected: vi.fn(),
}))
vi.mock('../src/renderer/clipboard-actions', () => ({}))
vi.mock('../src/renderer/insert-actions', () => ({}))
vi.mock('../src/renderer/file-actions', () => ({ flushActiveEdit: vi.fn(async () => {}) }))
vi.mock('../src/renderer/model3d/actions', () => ({}))
vi.mock('../src/renderer/picture-edit-actions', () => ({}))
vi.mock('../src/renderer/show-actions', () => ({}))
vi.mock('../src/renderer/slide-actions', () => ({}))
vi.mock('../src/renderer/style-actions', () => ({}))

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(join(here, '..', rel), 'utf8')
const homeSrc = read('src/renderer/components/RibbonHomeTab.tsx')
const ribbonSrc = read('src/renderer/components/Ribbon.tsx')
const css = read('src/renderer/styles.css')

/** Ribbon.tsx's FIT_ORDER table, comments left out */
function fitTable(): string {
  const start = ribbonSrc.indexOf('const FIT_ORDER')
  return ribbonSrc.slice(start, ribbonSrc.indexOf('\n}\n', start)).replace(/^\s*\/\/.*$/gm, '')
}

/** a tab's small-label steps, each as `group:kind`; a bare group id would show as the id alone */
function fitOrder(tab: string): string[] {
  const table = fitTable()
  const start = table.indexOf(`\n  ${tab}: [`)
  if (start < 0) return []
  const next = table.slice(start + 1).search(/\n {2}\w+: \[/)
  const list = table.slice(start + tab.length + 5, next < 0 ? undefined : start + 1 + next)
  return [...list.matchAll(/\[\s*'(\w+)',\s*'(\w+)',?\s*\]|'(\w+)'/g)].map(
    (m) => m[3] ?? `${m[1]}:${m[2]}`,
  )
}
const appSrc = read('src/renderer/App.tsx')
const sharedSrc = read('src/renderer/components/ribbon-shared.tsx')

const ctx = {
  slide: { nodes: [] },
  slides: [{}],
  current: 0,
  selectedIds: ['a', 'b', 'c'],
  editing: null,
  editingCell: null,
  slideShow: null,
  presenter: null,
  masterItems: null,
  cropTarget: null,
  viewMode: 'normal',
  openFormat: vi.fn(),
} as unknown as ActionCtx
const host = {} as CommandHost

/**
 * The Home tab's group order. The ribbon is a thousand-prop
 * component and jsdom applies no stylesheet, so the group order is pinned on
 * the source the way the other slides ribbon tests do; the Arrange menu is
 * data and runs for real.
 * adapted(2026-12-03): 0.14.96 上游快照吸收后 Home 页保留本地 WPS 版式——察元AI 槽打头、
 * 无上游 Insert/Drawing/homeShow/homeEditing 折叠组（Insert/Drawing 在 Insert 页），
 * 相关断言按融合后实态改写。
 */
describe('slides Home tab layout', () => {
  beforeEach(() => vi.clearAllMocks())

  it('orders the groups as PowerPoint does, after the AI group', () => {
    // adapted(2026-12-03): 察元AI 槽取代上游 "ChaAI Office AI"/Genspark 折叠组打头；
    // Insert/Drawing 组在本地版式归属 Insert 页，不在 Home 页 pin。
    const marks = [
      'label="察元 AI"',
      "label={t('ribbonGroupClipboard')}",
      "label={t('ribbonGroupSlides')}",
      "label={t('ribbonGroupFont')}",
      "<Group label={t('ribbonGroupParagraph')}>",
    ]
    const at = marks.map((mark) => homeSrc.indexOf(mark))
    expect(at.every((index) => index >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('keeps slide show and editing groups on the Home tab', () => {
    // adapted(2026-12-03): 本地 WPS 版式不做 MENU_BAR_VISIBLE 门控（macOS 菜单栏可见时也
    // 常驻这两组），改为 pin 两组存在于 Home 页。
    for (const label of ["label={t('ribbonTabSlideShow')}", "label={t('ribbonGroupEditing')}"]) {
      expect(homeSrc.indexOf(label), label).toBeGreaterThan(-1)
    }
  })

  it("takes the labels of Home's small rows in PowerPoint's order, and folds no group", () => {
    expect(fitOrder('home')).toEqual(['homeInsert:icons', 'drawing:icons', 'slides:icons'])
    // every Home group stays on the band at any width: none has a drop-down form any more
    const insertSrc = read('src/renderer/components/RibbonInsertTab.tsx')
    for (const src of [homeSrc, insertSrc, ribbonSrc, sharedSrc]) {
      expect(src).not.toMatch(/collapsedGroups|collapseOpen|picFold\(|\bfold\(/)
      expect(src).not.toMatch(/\n\s+collapse=\{/)
      expect(src).not.toContain('rb-collapse-panel')
    }
    expect(css).not.toContain('rb-collapse-panel')
    expect(sharedSrc).not.toMatch(/\| 'collapse'\n/)
  })

  it('keeps the four AI controls, in their order, in the AI group', () => {
    // adapted(R52): 上游 AI 组（groupId="ai" + onToggleAi）在本地版式重植为察元AI 槽
    //（onToggleAiPanel + onAiPreset 三连，2026-12-03 判例），四入口与次序不变。
    const start = homeSrc.indexOf('<Group label="察元 AI">')
    const group = homeSrc.slice(start, homeSrc.indexOf('</Group>', start))
    const at = [
      'onToggleAiPanel',
      "t('aiBeautifyPrompt')",
      "t('aiFactCheckPrompt')",
      "t('aiImagePrompt')",
    ].map((mark) => group.indexOf(mark))
    expect(at.every((index) => index >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('names only small-label steps in the fit orders, each on a group that has the rows to lay out', () => {
    const insertSrc = read('src/renderer/components/RibbonInsertTab.tsx')
    const smartArtSrc = read('src/renderer/components/RibbonSmartArtTab.tsx')
    expect(fitOrder('insert')).toEqual([
      'insertText:stack',
      'insertIllustrations:rows',
      'insertIllustrations:stack',
    ])
    expect(fitOrder('animations')).toEqual(['animAdvanced:stack'])
    expect(fitOrder('slideShow')).toEqual([
      'showSetUp:rows',
      'showStart:rows',
      'showStart:stack',
      'showSetUp:stack',
    ])
    expect(fitOrder('pictureFormat')).toEqual([
      'picArrange:icons',
      'picStyles:icons',
      'picAdjust:icons',
    ])
    expect(fitOrder('shapeFormat')).toEqual([
      'shpArrange:icons',
      'shpWordArt:icons',
      'shpStyles:icons',
      'shpInsert:icons',
    ])
    expect(fitOrder('tableLayout')).toEqual(['tblAlign:icons', 'tblCellSize:icons'])
    expect(fitOrder('smartArtDesign')).toEqual(['smartCreate:icons'])
    // tabs whose groups hold no small labelled rows go straight from tight spacing to the big captions
    for (const tab of ['design', 'transitions', 'review', 'view', 'tableDesign', 'chartDesign'])
      expect(fitOrder(tab), tab).toEqual([])
    const sources = ribbonSrc + homeSrc + insertSrc + smartArtSrc
    const tabs = [...fitTable().matchAll(/\n {2}(\w+): \[/g)].map((m) => m[1]!)
    const steps = tabs.flatMap(fitOrder)
    expect(steps.length).toBeGreaterThan(15)
    for (const tab of tabs) {
      // adapted(R52): 本地 Home 页保留 WPS 版式（2026-12-03 判例），FIT_ORDER 的 home 行
      // 是上游备位——home 组 id（homeInsert/drawing/slides）不在本地 JSX，接线仅要求其余页签。
      if (tab === 'home') continue
      for (const step of fitOrder(tab)) {
        const [id, kind] = step.split(':') as [string, string | undefined]
        // a bare group id used to fold the group into one button: there is no such step
        expect(kind, step).toMatch(/^(icons|rows|stack)$/)
        const start = sources.indexOf(`groupId="${id}"`)
        expect(start, id).toBeGreaterThan(-1)
        const group = sources.slice(start, sources.indexOf('</Group>', start))
        if (kind === 'icons') {
          // the group holds small labelled rows, written out or built by a helper in their small form
          expect(/rb-small|small: true|STACK_ICON|homeShapeControls|\(true, /.test(group), id).toBe(
            true,
          )
        } else {
          // the group holds tall buttons marked to become rows
          expect(/data-fit-row|\n\s+true,\n\s+\)\}/.test(group), id).toBe(true)
        }
      }
    }
  })

  it('goes down the same ladder as Docs and Sheets: spacing, small labels, tightest spacing, big captions', () => {
    const fitSrc = read('src/renderer/components/ribbon-fit.ts')
    expect(fitSrc).toMatch(/export type FitKind = 'icons' \| 'rows' \| 'stack'\n/)
    // the effect fits through the shared motion, on the compact band too (which takes no rung)
    expect(ribbonSrc).toContain(
      'withRibbonMotion(el, RIBBON_MOTION, () => fitRibbon(el, steps, compactBand))',
    )
    expect(ribbonSrc).toContain("from '@chaoffice/ui/ribbon-fit-motion'")
    const ladder = css.slice(css.indexOf('a band short of room gives up spacing before labels'))
    const tight = ladder.indexOf('.ribbon-body.rb-band-tight {')
    const snug = ladder.indexOf('.ribbon-body.rb-band-snug > .ribbon-sep {')
    const captionless = ladder.indexOf('.ribbon-body.rb-band-captionless > .ribbon-sep {')
    expect(tight).toBeGreaterThan(-1)
    // same specificity: the captionless cell has to come after the snug one to win
    expect(snug).toBeGreaterThan(tight)
    expect(captionless).toBeGreaterThan(snug)
    // 10px ink to ink when snug, a fixed 8px once the captions are gone (4px of group padding a side)
    expect(ladder).toMatch(/\.ribbon-body\.rb-band-snug > \.ribbon-sep \{\s*min-width: 2px;/)
    expect(ladder).toMatch(
      /\.ribbon-body\.rb-band-captionless > \.ribbon-sep \{\s*flex: 0 0 1px;\s*min-width: 1px;\s*margin-right: -0\.5px;\s*margin-left: -0\.5px;/,
    )
    // the captions are hidden from view only: the accessible name and hasText selectors still read them
    expect(ladder).toMatch(
      /\.ribbon-body\.rb-band-captionless\s+\.rb-big:not\([^)]*\)\s+> span:not\(\.rb-big-icon\) \{[^}]*clip-path: inset\(50%\);/s,
    )
    expect(ladder).not.toMatch(/display: none/)
  })

  it('lets the tab row scroll, and the gaps give way, in a window near the minimum width', () => {
    expect(ribbonSrc).toContain('className="ribbon-tab-scroller"')
    expect(css).toMatch(/\.ribbon-tab-scroller \{[^}]*overflow-x: auto;/s)
    expect(css).toMatch(/@media \(max-width: 760px\) \{\s*\.ribbon-body \{[^}]*padding-left: 6px;/s)
  })

  it('stacks three rows in the height of one big button, and side by side in compact', () => {
    expect(css).toMatch(/\.rb-stack3 \.rb-small \{[^}]*height: 19px;/s)
    expect(css).toMatch(/\.ribbon-compact \.rb-stack3 \.rb-small \{[^}]*height: auto;/s)
  })

  it('gives small glyphs the size the stylesheet paints', () => {
    // adapted(2026-12-03): 融合版 Home 页没有上游的三行 rb-stack3 堆叠组（本地 WPS 版式
    // 常驻整组），保留字号契约本体：小图标 14px 由样式表与 STACK_ICON 共同钉住。
    expect(css).toMatch(/\.rb-small svg \{[^}]*width: 14px;[^}]*height: 14px;/s)
    expect(sharedSrc).toMatch(/export const STACK_ICON = 14\n/)
  })

  it('opens the shape style, fill and outline menus without taking focus from the text editor', () => {
    const trigger = ribbonSrc.slice(
      ribbonSrc.indexOf('const dropTrigger = ('),
      ribbonSrc.indexOf('const shapeStyleControl = ('),
    )
    expect(trigger).toMatch(/onMouseDown=\{\(e\) => \{[^}]*e\.preventDefault\(\)/s)
  })

  it('commits the open text edit before a style, fill or outline pick is applied', () => {
    for (const prop of ['onShapeStyle', 'onShapeFill', 'onPictureStroke'])
      expect(appSrc, prop).toContain(`${prop}={afterActiveEdit(getActionCtx, (`)
    // adapted(2026-12-03): 图片填充(onShapeFillImage)在融合版走 editImageFill 专用 op
    // （异步批处理 shape/group 目标），不再走 afterActiveEdit 包装，改为 pin 该接线存在。
    expect(appSrc).toMatch(/onShapeFillImage=\{\(mode, source\) => \{/)
  })

  it('counts an open table-cell editor as editing when it disables Arrange rows', () => {
    // adapted(2026-12-03): 融合后 App.tsx 的 Ribbon 挂载点嵌套更深（12 空格缩进），放宽缩进档位。
    expect(appSrc).toMatch(/\n {8,}editing={!!editing \|\| !!editingCell}\n/)
    expect(appSrc).toMatch(/\n {4}editing: !!editing \|\| !!editingCell,\n/)
  })

  it('offers Rename and Remove Section only when the current slide is in a section', () => {
    // adapted(2026-12-03): 分节重命名/移除入口在融合版由命令层统一门控（menu-commands 对
    // 非 current 分节禁用 rename/remove-section），Home 页不再内联该两行；App 侧
    // currentInSection 接线不变。
    const commandsSrc = read('src/renderer/commands/menu-commands.ts')
    expect(commandsSrc).toContain(
      "if (currentSection(ctx)?.id == null) disabled.add('remove-section').add('rename-section')",
    )
    expect(appSrc).toContain(
      'currentInSection={sectionOfSlide(sections, slides.length, current)?.id != null}',
    )
  })

  it('lists the Arrange menu in PowerPoint sections, Align and Rotate as submenus', () => {
    expect(ARRANGE_SECTIONS.map((section) => section.title)).toEqual([
      null,
      'ribbonOrderObjects',
      'ribbonGroupObjects',
      'ribbonPositionObjects',
    ])
    expect(ARRANGE_SECTIONS[0]!.rows.map((r) => (r as ArrangeRow).cmd)).toEqual([
      'reorder-objects',
      'reorder-overlapping-objects',
    ])
    const [alignMenu, rotateMenu, pane] = ARRANGE_SECTIONS[3]!.rows
    expect(isArrangeSubmenu(alignMenu!) && alignMenu.submenu).toBe('ribbonAlignMenu')
    expect(isArrangeSubmenu(rotateMenu!) && rotateMenu.submenu).toBe('appCtxRotate')
    expect(pane).toMatchObject({ cmd: 'selection-pane' })
    const keys = (entry: typeof alignMenu) =>
      isArrangeSubmenu(entry!) ? entry.rows.map((r) => arrangeRowKey(r!)) : []
    expect(keys(alignMenu)).toEqual([
      'left',
      'center-h',
      'right',
      'top',
      'center-v',
      'bottom',
      'distribute-h',
      'distribute-v',
      'align-to-slide',
      'align-selected-objects',
    ])
    expect(keys(rotateMenu)).toEqual([
      'rotate-right',
      'rotate-left',
      'flip-vertical',
      'flip-horizontal',
      'size',
    ])
  })

  it('greys Arrange rows by what is picked, and checks the align target in force', () => {
    const state: ArrangeState = {
      hasDoc: true,
      editing: false,
      hasSelection: true,
      canDistribute: false,
      picked: 1,
      canReorder: true,
      canReorderOverlap: false,
      alignTo: 'slide',
    }
    const off = (cmd: string, payload?: string, s = state) =>
      arrangeRowDisabled(
        ARRANGE_ROWS.find((r) => r.cmd === cmd && r.payload === payload)!,
        s,
      )
    expect(off('reorder-objects')).toBe(false)
    expect(off('reorder-overlapping-objects')).toBe(true)
    expect(off('align-to-slide')).toBe(false)
    expect(off('align-selected-objects')).toBe(true)
    expect(off('align-selected-objects', undefined, { ...state, picked: 2 })).toBe(false)
    expect(off('align-objects', 'distribute-h')).toBe(true)
    expect(off('bring-to-front', undefined, { ...state, editing: true })).toBe(true)
    // one object always aligns to the slide; several to each other until Align to Slide is picked
    expect(effectiveAlignTarget(null, 1)).toBe('slide')
    expect(effectiveAlignTarget('selection', 1)).toBe('slide')
    expect(effectiveAlignTarget(null, 2)).toBe('selection')
    expect(effectiveAlignTarget('slide', 3)).toBe('slide')
  })

  it('runs the action each Arrange row stands for', () => {
    const run = (cmd: string, payload?: string) => {
      const found = ARRANGE_ROWS.find((r) => r.cmd === cmd && r.payload === payload)
      expect(found, `${cmd} ${payload ?? ''}`).toBeTruthy()
      runRibbonCommand(found!.cmd, ctx, host, found!.payload)
    }
    for (const dir of ['front', 'back', 'forward', 'backward']) {
      run(
        {
          front: 'bring-to-front',
          back: 'send-to-back',
          forward: 'bring-forward',
          backward: 'send-backward',
        }[dir]!,
      )
      expect(arrangeActions.reorderSelected).toHaveBeenLastCalledWith(ctx, 'a', dir)
    }
    run('group')
    expect(arrangeActions.groupSelected).toHaveBeenCalledWith(ctx)
    run('ungroup')
    expect(arrangeActions.ungroupSelected).toHaveBeenCalledWith(ctx)
    run('regroup')
    expect(arrangeActions.regroupSelected).toHaveBeenCalledWith(ctx)
    for (const op of [
      'left',
      'center-h',
      'right',
      'top',
      'center-v',
      'bottom',
      'distribute-h',
      'distribute-v',
    ]) {
      run('align-objects', op)
      expect(arrangeActions.alignSelected).toHaveBeenLastCalledWith(ctx, op)
    }
    run('rotate-right')
    expect(arrangeActions.rotateSelected).toHaveBeenLastCalledWith(ctx, 90)
    run('rotate-left')
    expect(arrangeActions.rotateSelected).toHaveBeenLastCalledWith(ctx, -90)
    run('flip-horizontal')
    expect(arrangeActions.flipSelected).toHaveBeenLastCalledWith(ctx, 'h')
    run('flip-vertical')
    expect(arrangeActions.flipSelected).toHaveBeenLastCalledWith(ctx, 'v')
    run('format-object', 'size')
    expect(ctx.openFormat).toHaveBeenLastCalledWith('size')
  })
})
