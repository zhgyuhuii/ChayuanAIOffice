import { existsSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { LANGS } from '@chaoffice/i18n'
import { mathjaxSources } from '../electron.vite.config'
import { boardSchema, blankBoard, encodeBoard, type Board } from '../src/shared/board'
import {
  mathjaxReady,
  mathjaxSetup,
  MATHJAX_COMPONENT,
  MATHJAX_DIR,
  MATHJAX_EXTENSIONS,
  MATHJAX_FONTS,
  TEX_PRELOAD,
  TEX_REMOVED,
  TEX_UNSUPPORTED,
} from '../src/shared/mathjax'
import { whiteboardNames } from '../src/shared/name'
import {
  findSlot,
  formulaEditorStyle,
  FORMULA_EDITOR_MIN,
  FORMULA_EDITOR_SIZE,
  insertSnippet,
  naturalSize,
} from '../src/renderer/formula/edit'
import {
  FORMULA_PRESETS,
  palettePreview,
  STRUCTURE_SECTIONS,
  SYMBOL_SECTIONS,
} from '../src/renderer/formula/palettes'

describe('whiteboard name', () => {
  it('names the format in every UI language, without the old "AI" prefix', () => {
    expect(LANGS.length).toBeGreaterThanOrEqual(20)
    for (const lang of LANGS) {
      const names = whiteboardNames(lang)
      expect(names.name.trim()).not.toBe('')
      expect(names.untitled.toLowerCase()).toContain(names.name.toLowerCase())
      expect(names.name.toUpperCase()).not.toMatch(/\bAI\b/)
    }
  })

  it('uses the neutral Chinese format name and normalizes locale tags', () => {
    expect(whiteboardNames('zh-CN')).toEqual({ name: '白板', untitled: '未命名白板' })
    expect(whiteboardNames('zh-Hant').name).toBe('白板')
    expect(whiteboardNames('en-US').name).toBe('Whiteboard')
    expect(whiteboardNames('ja-JP')).toEqual(whiteboardNames('ja'))
    expect(whiteboardNames(null)).toEqual(whiteboardNames('en'))
    expect(whiteboardNames('xx-unknown')).toEqual(whiteboardNames('en'))
  })
})

describe('formula engine', () => {
  const root = 'file:///app/out/renderer/'
  const home = root + MATHJAX_DIR
  const setup = () => mathjaxSetup(home)
  const published = () => mathjaxSources(createRequire(import.meta.url).resolve)

  it('publishes one self-contained component and resolves every TeX extension locally', () => {
    // the nofont component still fetches the default font from the CDN: not this one
    expect(MATHJAX_COMPONENT).not.toMatch(/nofont/)
    expect(MATHJAX_COMPONENT).toMatch(/\.js$/)
    expect(MATHJAX_DIR).toMatch(/\/$/)
    expect(MATHJAX_EXTENSIONS).not.toMatch(/^\//)
    expect(TEX_PRELOAD.length).toBeGreaterThan(0)
    expect(new Set(TEX_PRELOAD).size).toBe(TEX_PRELOAD.length)
  })

  it('points the loader at the published folder and switches the preloaded extensions on', () => {
    const { loader, tex, startup, svg } = setup()
    expect(loader.paths.tex).toBe(home + MATHJAX_EXTENSIONS)
    // nothing may resolve to the CDN default any more
    expect(loader.paths.fonts).toBe(home + MATHJAX_FONTS)
    expect(loader.load).toEqual(TEX_PRELOAD.map((name) => `[tex]/${name}`))
    // a loaded extension only takes effect once it is in the TeX package list
    expect(tex.packages['[+]']).toEqual(TEX_PRELOAD)
    expect(tex.packages['[-]']).toEqual(TEX_REMOVED)
    // nothing on the page to typeset, each formula self-contained
    expect(startup.typeset).toBe(false)
    expect(svg.fontCache).toBe('local')
  })

  it('drops every handler extension before the component builds its handler', () => {
    // the menu and the accessibility add-ons register as handler extensions; the menu
    // one overwrites the document's speech settings from its own saved ones, so
    // configuration cannot switch them off — and each leaves a conversion waiting
    // for rule files that are only on the network
    expect(setup().startup.ready).toBe(mathjaxReady)
    const menu = (handler: string) => handler
    const speech = (handler: string) => handler
    const entries = [
      { item: menu, priority: 20 },
      { item: () => 1, priority: 5 },
      { item: speech, priority: 5 },
    ]
    const removed: unknown[] = []
    let built = 0
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'MathJax')
    const options = { worker: { path: 'sre/' }, sre: { speech: 'none' } }
    Object.defineProperty(globalThis, 'MathJax', {
      configurable: true,
      value: {
        // the speech add-on leaves its worker location behind in the options
        config: { options },
        startup: {
          extensions: {
            [Symbol.iterator]: () => entries[Symbol.iterator](),
            remove: (item: unknown) => {
              removed.push(item)
            },
          },
          defaultReady: () => {
            built++
          },
        },
      },
    })
    try {
      mathjaxReady()
    } finally {
      if (previous) Object.defineProperty(globalThis, 'MathJax', previous)
      else delete (globalThis as { MathJax?: unknown }).MathJax
    }
    expect(removed).toEqual([menu, entries[1].item, speech])
    expect(built).toBe(1)
    // only the orphaned option goes
    expect(options).toEqual({ sre: { speech: 'none' } })
  })

  it('reports an unknown control sequence as an error, and reaches every other extension on demand', () => {
    // with `noundefined` an unknown macro is drawn as red text and the formula
    // counts as rendered; the editor needs the verdict
    expect(TEX_REMOVED).toEqual(['noundefined'])
    expect(TEX_PRELOAD).not.toContain('noundefined')
    // everything published is either on from the start or loadable when used
    for (const name of ['cases', 'empheq', 'mathtools', 'cancel', 'color', 'units']) {
      expect(TEX_PRELOAD.includes(name as (typeof TEX_PRELOAD)[number])).toBe(true)
    }
    // autoloading is off only for the NewCM-only packages
    expect(Object.keys(setup().tex.autoload).sort()).toEqual([...TEX_UNSUPPORTED].sort())
  })

  it('publishes a local file for everything the loader resolves', () => {
    // the loader builds every request from the paths: `[tex]/<name>` → <tex>/<name>.js
    const tex = setup().loader.paths.tex.slice(root.length)
    const files = published()
    expect(files.get(home.slice(root.length) + MATHJAX_COMPONENT)).toBeTruthy()
    for (const name of TEX_PRELOAD) expect(files.has(`${tex}/${name}.js`)).toBe(true)
    // every other TeX extension of the installed MathJax is there too
    const publishedNames = [...files.keys()]
      .filter((url) => url.startsWith(`${tex}/`))
      .map((url) => url.slice(tex.length + 1, -3))
    const installed = readdirSync(dirname([...files.values()][1]))
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.slice(0, -3))
    expect(installed.length).toBeGreaterThanOrEqual(40)
    expect([...publishedNames, ...TEX_UNSUPPORTED].sort()).toEqual(installed.sort())
    // each published entry is a real file of the installed package
    for (const file of files.values()) expect(existsSync(file)).toBe(true)
  })

  it('keeps the NewCM-only packages out: unpublished, never autoloaded, never preloaded', () => {
    // their font extension has no base font to extend under the TeX font, and once
    // such a package is loaded every conversion waits forever
    const tex = setup().loader.paths.tex.slice(root.length)
    const files = published()
    for (const name of TEX_UNSUPPORTED) {
      expect(files.has(`${tex}/${name}.js`)).toBe(false)
      // an empty macro list: nothing triggers loading the package
      expect(setup().tex.autoload[name]).toEqual([])
      expect(TEX_PRELOAD).not.toContain(name)
    }
    expect(TEX_UNSUPPORTED).toContain('mhchem')
    expect(new Set(TEX_UNSUPPORTED).size).toBe(TEX_UNSUPPORTED.length)
  })

  it('never sends the loader to the network', () => {
    expect(JSON.stringify(setup())).not.toMatch(/https?:|cdn|jsdelivr/)
    expect(setup().loader.paths.tex).toMatch(/^file:\/\/\/app\/out\/renderer\/mathjax\//)
    expect(setup().loader.paths.fonts).toMatch(/^file:\/\/\/app\/out\/renderer\/mathjax\/fonts$/)
  })
})

describe('formula objects', () => {
  const formula = {
    type: 'formula' as const,
    id: 'pythagoras',
    x: 40,
    y: -12,
    width: 138.4,
    height: 52,
    color: '#253247',
    latex: 'a^2 + b^2 = c^2',
  }

  it('round-trips a formula through the on-disk format', () => {
    const board: Board = { ...blankBoard('Math'), shapes: [formula] }
    expect(boardSchema.parse(JSON.parse(encodeBoard(board)))).toEqual(board)
    // a formula may sit blank on the canvas while its editor is open
    expect(boardSchema.safeParse({ ...board, shapes: [{ ...formula, latex: '' }] }).success).toBe(
      true,
    )
  })

  it('rejects a formula without LaTeX or with an oversized one', () => {
    const base = blankBoard('Math')
    const { latex: _drop, ...withoutLatex } = formula
    expect(boardSchema.safeParse({ ...base, shapes: [withoutLatex] }).success).toBe(false)
    expect(
      boardSchema.safeParse({ ...base, shapes: [{ ...formula, latex: 'x'.repeat(4001) }] }).success,
    ).toBe(false)
  })
})

describe('formula editing', () => {
  it('drops the caret into a template slot and keeps plain text at the caret', () => {
    expect(insertSnippet('x + ', { start: 4, end: 4 }, '\\frac{}{}')).toEqual({
      latex: 'x + \\frac{}{}',
      caret: { start: 10, end: 10 },
    })
    expect(insertSnippet('x ', { start: 2, end: 2 }, '\\alpha')).toEqual({
      latex: 'x \\alpha',
      caret: { start: 8, end: 8 },
    })
  })

  it('wraps a selection into the first slot, the way MathType does', () => {
    // "x" selected, superscript pressed → x^{} with the caret in the new slot
    expect(insertSnippet('y = x', { start: 4, end: 5 }, '^{}')).toEqual({
      latex: 'y = x^{}',
      caret: { start: 7, end: 7 },
    })
    // a fraction moves the selection into its numerator
    expect(insertSnippet('a + b', { start: 0, end: 1 }, '\\frac{}{}')).toEqual({
      latex: '\\frac{a}{} + b',
      caret: { start: 10, end: 10 },
    })
    // a selection replaced by a slot-less snippet is an ordinary replacement
    expect(insertSnippet('a + b', { start: 0, end: 5 }, '\\pi')).toEqual({
      latex: '\\pi',
      caret: { start: 3, end: 3 },
    })
  })

  it('tolerates a caret outside the text', () => {
    expect(insertSnippet('ab', { start: 99, end: -3 }, '{}')).toEqual({
      latex: 'ab{}',
      caret: { start: 3, end: 3 },
    })
  })

  it('walks Tab through the empty slots of a template', () => {
    const latex = '\\frac{}{} + \\sqrt[n]{}'
    expect(findSlot(latex, 0)).toBe(5)
    expect(findSlot(latex, 6)).toBe(7)
    expect(findSlot(latex, 8)).toBe(20)
    expect(findSlot(latex, 21)).toBe(-1)
  })

  it('sizes a formula from its viewBox in em units, with breathing room and a floor', () => {
    // 9178 × 2338.5 units at 22px per em
    expect(naturalSize({ x: 0, y: -1642.5, width: 9178, height: 2338.5 })).toEqual({
      width: 218,
      height: 67,
    })
    // a lone symbol does not collapse into nothing
    expect(naturalSize({ x: 0, y: 0, width: 570, height: 694 }).width).toBe(40)
  })

  it('opens the editor under the formula, above it, or beside it — at full height where that fits', () => {
    const area = { width: 1200, height: 800 }
    const formula = { x: 400, y: 200, width: 138, height: 52 }
    expect(formulaEditorStyle(formula, area)).toMatchObject({
      left: 400,
      top: 200 + 52 + 12,
      width: 424,
    })
    // the formula sits low: no room below → the editor opens above it
    const above = formulaEditorStyle({ ...formula, y: 640 }, area)
    expect(above.top).toBe(640 - 12 - FORMULA_EDITOR_SIZE.height)
    expect((above.top as number) + (above.maxHeight as number)).toBeLessThanOrEqual(800 - 8)
    // neither above nor below has the height: beside it, to the right, full height
    const beside = formulaEditorStyle({ ...formula, y: 330 }, area)
    expect(beside.left).toBe(400 + 138 + 12)
    expect((beside.top as number) + (beside.maxHeight as number)).toBeLessThanOrEqual(800 - 8)
    expect((beside.maxHeight as number) >= FORMULA_EDITOR_SIZE.height).toBe(true)
    // near the right edge: beside it on the left
    const before = formulaEditorStyle({ ...formula, x: 1180, y: 300 }, area)
    expect((before.left as number) + 424 + 12).toBe(1180)
  })

  it('squeezes the editor only where nothing else fits, and never leaves the canvas', () => {
    const height = FORMULA_EDITOR_SIZE.height
    // a canvas too narrow for the editor beside the formula: under it, squeezed
    const narrow = { width: 600, height: 800 }
    const under = formulaEditorStyle({ x: 400, y: 350, width: 138, height: 52 }, narrow)
    expect(under.top).toBe(350 + 52 + 12)
    expect(under.maxHeight).toBe(800 - 8 - (under.top as number))
    expect((under.maxHeight as number) >= FORMULA_EDITOR_MIN).toBe(true)
    // less room than that under it: above it, squeezed to what there is
    const over = formulaEditorStyle({ x: 400, y: 460, width: 138, height: 52 }, narrow, 64)
    expect(over.top).toBe(64)
    expect(over.maxHeight).toBe(460 - 12 - 64)
    // a short canvas, the formula against the left edge: beside it, inside the title row's limit
    const short = formulaEditorStyle(
      { x: 10, y: 300, width: 138, height: 52 },
      { width: 900, height: 560 },
      64,
    )
    expect(short.left).toBe(10 + 138 + 12)
    expect(short.top).toBeGreaterThanOrEqual(64)
    expect((short.top as number) + (short.maxHeight as number)).toBeLessThanOrEqual(560 - 8)
    // no anchor (the formula scrolled away): centered, never inside the title row
    const centered = formulaEditorStyle(null, { width: 1200, height: 800 }, 64)
    expect(centered.left).toBe((1200 - 424) / 2)
    expect(centered.top).toBeGreaterThanOrEqual(64)
    // the squeezed minimum is never more than the nominal height
    expect(FORMULA_EDITOR_MIN).toBeLessThan(height)
  })
})

describe('formula palettes', () => {
  it('gives every symbol and template a glyph, a LaTeX form and a bilingual name', () => {
    for (const section of [...SYMBOL_SECTIONS, ...STRUCTURE_SECTIONS]) {
      expect(new Set(section.items.map((item) => item.latex)).size).toBe(section.items.length)
      for (const item of section.items) {
        expect(item.latex.trim()).not.toBe('')
        expect(item.glyph.trim()).not.toBe('')
        expect(item.name[0].trim()).not.toBe('')
        expect(item.name[1].trim()).not.toBe('')
        // Chinese names are Chinese
        expect(item.name[1]).toMatch(/\p{Script=Han}/u)
      }
    }
  })

  it('makes every template carry a slot the caret can land in', () => {
    for (const section of STRUCTURE_SECTIONS)
      for (const item of section.items) expect(item.latex).toContain('{}')
  })

  it('shows every tile as the item the engine draws, slots holding a placeholder', () => {
    // symbols are shown as they are inserted
    expect(palettePreview('\\alpha')).toBe('\\alpha')
    // a template's empty slots are filled, and nothing empty is left to render
    for (const section of STRUCTURE_SECTIONS)
      for (const item of section.items) {
        const preview = palettePreview(item.latex)
        expect(preview).not.toContain('{}')
        expect(preview).toContain('\\square')
        // the template itself, slot for slot (nolimits aside)
        expect(preview.replaceAll('\\nolimits', '')).toContain(
          item.latex.replaceAll('{}', '{\\square}'),
        )
      }
    // a script with no base stands on a placeholder
    expect(palettePreview('^{}')).toBe('{\\square}^{\\square}')
    expect(palettePreview('_{}^{}')).toBe('{\\square}_{\\square}^{\\square}')
    // a big operator keeps its limits to the side: the tile stays one row tall
    expect(palettePreview('\\sum_{}^{}')).toBe('\\sum\\nolimits_{\\square}^{\\square}')
    expect(palettePreview('\\lim_{} \\to {}')).toBe('\\lim\\nolimits_{\\square} \\to {\\square}')
    // brackets keep their shape around the placeholder
    expect(palettePreview('\\left\\{ {} \\right\\}')).toBe('\\left\\{ {\\square} \\right\\}')
  })

  it('keeps the common-formula gallery unique and named', () => {
    expect(FORMULA_PRESETS.length).toBeGreaterThanOrEqual(10)
    expect(new Set(FORMULA_PRESETS.map((preset) => preset.latex)).size).toBe(FORMULA_PRESETS.length)
    for (const preset of FORMULA_PRESETS) {
      // a finished formula, not a template with empty slots
      expect(preset.latex).not.toContain('{}')
      expect(preset.name[1]).toMatch(/\p{Script=Han}/u)
    }
  })
})
