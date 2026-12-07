import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { launchShell, closeAndSaveVideo, waitForPageWithUrl } from './helpers'

/**
 * Regression loop for "the mouse cannot drag-select text" on the .txt/.json
 * source surface (CM6 PlainTextEditor). A real drag is a sequence of trusted
 * input events, so this drives page.mouse (CDP Input domain), never synthetic
 * JS events, and asserts what the user sees: the selection CM6 renders
 * (.cm-selectionBackground under drawSelection) and the native selection text.
 */

const TEXT = 'alpha bravo charlie\ndelta echo foxtrot\ngolf hotel india'

interface Point {
  x: number
  y: number
}

async function dragMouse(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const steps = 8
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * i) / steps,
      from.y + ((to.y - from.y) * i) / steps,
    )
  }
  await page.mouse.up()
}

// WCAG contrast between the selection paint and the editor surface. The user's
// bug was not the drag (that always worked) but the paint: --accent-soft sits
// ~1.14:1 against the white surface — a selection you cannot see.
interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

function parseColor(s: string): Rgba | null {
  let m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/)
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] }
  // Chromium serializes color-mix results as color(srgb r g b / a) in 0..1
  m = s.match(/color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/)
  if (m)
    return {
      r: +m[1] * 255,
      g: +m[2] * 255,
      b: +m[3] * 255,
      a: m[4] === undefined ? 1 : +m[4],
    }
  return null
}

function wcagContrast(fg: Rgba | null, bg: Rgba | null): number {
  if (!fg || !bg) return 0
  // composite a translucent paint over the surface before measuring
  const mix = { r: fg.a * fg.r + (1 - fg.a) * bg.r, g: fg.a * fg.g + (1 - fg.a) * bg.g, b: fg.a * fg.b + (1 - fg.a) * bg.b }
  const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
    const f = (c: number) => {
      c /= 255
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const l1 = lum(mix)
  const l2 = lum(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

/** Snapshot both signals the user's symptom is read through. */
async function readSelection(page: Page): Promise<{ rects: number; native: string }> {
  return page.evaluate(() => ({
    rects: document.querySelectorAll('.cm-selectionLayer .cm-selectionBackground').length,
    native: window.getSelection()?.toString() ?? '',
  }))
}

test.describe('source editor mouse selection', () => {
  test('mouse drag selects within a line, across lines, and triple-click selects a line', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-txt-drag-'))
    const txtPath = join(dir, 'notes.txt')
    await writeFile(txtPath, TEXT, 'utf8')

    const launched = await launchShell({
      onboardingSeen: true,
      videoDir: 'txt-mouse-drag',
      openFile: txtPath,
    })
    const { app } = launched
    try {
      const editorPage = await waitForPageWithUrl(app, '://markdown/')
      const content = editorPage.locator('.source-editor .cm-content')
      await expect(content).toBeVisible()
      await expect(content).toContainText('alpha bravo')

      // character-precise coords: a Range over line 1's text node (bounding-box
      // fractions overshoot the text and clamp to the line end)
      const geo = await editorPage.evaluate(() => {
        const lines = document.querySelectorAll('.cm-line')
        const nodeRect = (line: Element, from: number, to: number) => {
          const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
          const node = walker.nextNode()
          const range = document.createRange()
          range.setStart(node, from)
          range.setEnd(node, Math.min(to, node.textContent!.length))
          const r = range.getBoundingClientRect()
          return { x1: r.left + 2, y1: r.top + r.height / 2, x2: r.right - 2, y2: r.top + r.height / 2 }
        }
        return {
          line1: nodeRect(lines[0], 2, 15),
          line3Mid: (() => {
            const r = lines[2].getBoundingClientRect()
            return { x: r.left + 40, y: r.top + r.height / 2 }
          })(),
        }
      })

      // 1. within-line drag: chars 2..15 = "pha bravo cha"
      await dragMouse(editorPage, { x: geo.line1.x1, y: geo.line1.y1 }, { x: geo.line1.x2, y: geo.line1.y1 })
      const within = await readSelection(editorPage)
      expect(
        within.rects,
        `within-line drag rendered no selection rects (native=${JSON.stringify(within.native)})`,
      ).toBeGreaterThan(0)
      expect(within.native).toContain('bravo')

      // the paint must be visible: contrast of the selection background against
      // the editor surface (>= 1.4 keeps a margin below the fixed ~1.6 and well
      // above the broken 1.14)
      const paint = await editorPage.evaluate(() => {
        const bg = document.querySelector('.cm-selectionLayer .cm-selectionBackground')
        const editor = document.querySelector('.cm-editor')
        const activeLine = document.querySelector('.cm-activeLine')
        return {
          sel: bg ? getComputedStyle(bg).backgroundColor : null,
          surface: editor ? getComputedStyle(editor).backgroundColor : null,
          // the selection layer renders at z-index -2 UNDER the lines: an
          // opaque active-line band on the caret's line hides the paint
          activeLineBg: activeLine ? getComputedStyle(activeLine).backgroundColor : null,
        }
      })
      expect(
        paint.activeLineBg,
        'active-line band became opaque again and covers the selection layer',
      ).toMatch(/transparent|rgba\(\d+, \d+, \d+, 0\)/)
      const ratio = wcagContrast(parseColor(paint.sel ?? ''), parseColor(paint.surface ?? ''))
      expect(
        ratio,
        `selection paint too faint: ${paint.sel} on ${paint.surface} = ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(1.4)

      // 2. cross-line drag: line 1 into line 3
      await dragMouse(
        editorPage,
        { x: geo.line1.x1, y: geo.line1.y1 },
        { x: geo.line3Mid.x, y: geo.line3Mid.y },
      )
      const across = await readSelection(editorPage)
      expect(
        across.rects,
        `cross-line drag rendered no selection rects (native=${JSON.stringify(across.native)})`,
      ).toBeGreaterThan(0)
      expect(across.native).toContain('echo')
      expect(across.native).toContain('golf')

      // 3. triple-click selects the whole line
      await editorPage.locator('.cm-line').nth(1).click({ clickCount: 3 })
      const triple = await readSelection(editorPage)
      expect(
        triple.rects,
        `triple-click rendered no selection rects (native=${JSON.stringify(triple.native)})`,
      ).toBeGreaterThan(0)
      expect(triple.native).toContain('delta echo foxtrot')
    } finally {
      await closeAndSaveVideo(launched, 'txt-mouse-drag')
    }
  })

  test('html source pane drag selection paints visibly', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-html-drag-'))
    const htmlPath = join(dir, 'page.html')
    await writeFile(
      htmlPath,
      '<!doctype html>\n<html>\n<body>\n<h1 class="hero">Hello</h1>\n</body>\n</html>\n',
    )

    const launched = await launchShell({
      onboardingSeen: true,
      videoDir: 'html-mouse-drag',
      openFile: htmlPath,
    })
    const { app } = launched
    try {
      const editorPage = await waitForPageWithUrl(app, '://html/')
      // preview is the default view; bring the source pane up
      await editorPage.locator('.rb-view', { hasText: /Split/ }).click()
      const content = editorPage.locator('.source-editor .cm-content')
      await expect(content).toContainText('doctype')

      const geo = await editorPage.evaluate(() => {
        const lines = document.querySelectorAll('.cm-line')
        const walker = document.createTreeWalker(lines[0], NodeFilter.SHOW_TEXT)
        const node = walker.nextNode()
        const range = document.createRange()
        range.setStart(node, 2)
        range.setEnd(node, 12)
        const r = range.getBoundingClientRect()
        return { x1: r.left + 2, y1: r.top + r.height / 2, x2: r.right - 2, y2: r.top + r.height / 2 }
      })
      await dragMouse(editorPage, { x: geo.x1, y: geo.y1 }, { x: geo.x2, y: geo.y2 })

      const paint = await editorPage.evaluate(() => {
        const bg = document.querySelector('.cm-selectionLayer .cm-selectionBackground')
        const editor = document.querySelector('.cm-editor')
        return {
          rects: document.querySelectorAll('.cm-selectionLayer .cm-selectionBackground').length,
          native: window.getSelection()?.toString() ?? '',
          sel: bg ? getComputedStyle(bg).backgroundColor : null,
          surface: editor ? getComputedStyle(editor).backgroundColor : null,
        }
      })
      expect(paint.rects, 'drag rendered no selection rects').toBeGreaterThan(0)
      expect(paint.native).toContain('doctype')
      const ratio = wcagContrast(parseColor(paint.sel ?? ''), parseColor(paint.surface ?? ''))
      expect(
        ratio,
        `html selection paint too faint: ${paint.sel} on ${paint.surface} = ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(1.4)
    } finally {
      await closeAndSaveVideo(launched, 'html-mouse-drag')
    }
  })
})
