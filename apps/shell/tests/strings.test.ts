import { describe, expect, it } from 'vitest'
import { strings } from '../src/renderer/src/strings'
import { whiteboardNames } from '../../whiteboard/src/shared/name'

/**
 * Home-screen locale tables (src/renderer/src/strings.ts): zh defines the key
 * set; every other locale must cover exactly the same keys with real content.
 */

const locales = Object.keys(strings) as Array<keyof typeof strings>
const referenceKeys = Object.keys(strings.zh).sort()

/** placeholders like {n}, {name}, {v} embedded in a template */
function placeholdersOf(template: string): string[] {
  return (template.match(/\{[a-zA-Z0-9]+\}/g) ?? []).sort()
}

describe('home-screen locale tables', () => {
  it('includes the expected UI languages', () => {
    expect(locales).toContain('zh')
    expect(locales).toContain('en')
    expect(locales).toContain('zh-TW')
    expect(locales.length).toBeGreaterThanOrEqual(19)
  })

  it.each(locales)('locale %s has exactly the zh key set', (locale) => {
    expect(Object.keys(strings[locale]).sort()).toEqual(referenceKeys)
  })

  it.each(locales)('locale %s has no empty or whitespace-only values', (locale) => {
    const empty = Object.entries(strings[locale])
      .filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
      .map(([key]) => key)
    expect(empty).toEqual([])
  })

  it.each(locales)('locale %s keeps the zh placeholder set for each key', (locale) => {
    const table = strings[locale] as Record<string, string>
    const mismatched = referenceKeys.filter((key) => {
      const localePlaceholders = placeholdersOf(table[key])
      const zhPlaceholders = placeholdersOf((strings.zh as Record<string, string>)[key])
      // Singular-count keys ("...One") may drop the numeral entirely in
      // languages that express "one" grammatically (e.g. ar/he), so a
      // missing placeholder is fine there — an extra one is not.
      if (key.endsWith('One')) {
        return localePlaceholders.some((p) => !zhPlaceholders.includes(p))
      }
      return localePlaceholders.join(',') !== zhPlaceholders.join(',')
    })
    expect(mismatched).toEqual([])
  })

  it('has no duplicate values that suggest an untranslated copy-paste between zh and en', () => {
    // sanity check that en is actually translated, not a zh copy
    const zh = strings.zh as Record<string, string>
    const en = strings.en as Record<string, string>
    const identical = referenceKeys.filter((key) => zh[key] === en[key])
    // a few shared strings (brand names, "PDF", "OK"-style tokens) are fine
    expect(identical.length).toBeLessThan(referenceKeys.length / 4)
  })

  /**
   * The quick-create card's markdown name. The dropped upstream rename left the
   * branding residue "AI Markdown" in every locale; the maintainers' call
   * (2026-10) is 「新建MD文档」 in zh and the neutral format name elsewhere —
   * pinned so a stray locale cannot quietly reintroduce the stale "AI " prefix
   * (the quick-create card, the File > New menu and a new tab's title all have
   * to agree).
   */
  it.each(locales)('locale %s names the markdown app without the stale AI prefix', (locale) => {
    expect(strings[locale].newMarkdown).toBe(locale === 'zh' ? '新建MD文档' : 'Markdown')
  })
  /**
   * The local MCP server builds one driver per open family (docs, slides and
   * sheets — see app-mcp.ts), so its description under Settings › Integrations
   * must not fall back to calling it a Word-only server.
   */
  it('describes the local MCP server as driving all three editors', () => {
    const description = (strings.en as Record<string, string>).intgMcpHttpDesc
    expect(description).toContain('Word, PowerPoint or Excel editor')
    expect(description).not.toMatch(/Word documents only/)
  })

  /**
   * The Home "new" column names each document kind in the UI's own language.
   * These rows picked up English app names ("Docs", "Sheets", "Slides",
   * "New Mind Map", "AI WHITEBOARD") when they were added, so a locale that
   * was never revisited showed an untranslated label next to translated ones.
   */
  const newItems = [
    'newDoc',
    'newSheet',
    'newSlide',
    'newPdf',
    'newWhiteboard',
    'newChamind',
  ] as const
  const englishAppNames = [
    'Docs',
    'Sheets',
    'Slides',
    'Sheet',
    'PDF Doc',
    'New Mind Map',
    'AI Docs',
    'AI Sheets',
    'AI Slides',
    'AI WHITEBOARD',
    'AI Whiteboard',
  ]
  it.each(locales)('locale %s names the new items in its own language', (locale) => {
    const table = strings[locale] as Record<string, string>
    // Portuguese really does call them "slides"
    const sameWordInThisLanguage = new Set(['pt:Slides'])
    const stale = newItems
      .filter((key) => /\bAI\b/.test(table[key]))
      // the English table is where those names come from
      .concat(
        locale === 'en'
          ? []
          : newItems.filter(
              (key) =>
                englishAppNames.includes(table[key]) &&
                !sameWordInThisLanguage.has(`${locale}:${table[key]}`),
            ),
      )
    expect(stale).toEqual([])
  })

  /**
   * The whiteboard's name lives in one place (the whiteboard's own name
   * table: tab titles, menus, dialogs, export names). The Home row must
   * follow it everywhere except the Chinese rows, which carry the same
   * 新建 / 新增 prefix as their siblings.
   */
  it.each(locales)('locale %s labels the whiteboard row with the shared name', (locale) => {
    const label = strings[locale].newWhiteboard
    if (locale === 'zh' || locale === 'zh-TW') {
      expect(label).toBe(locale === 'zh' ? '新建白板' : '新增白板')
      return
    }
    expect(label).toBe(whiteboardNames(locale).name)
  })

  /**
   * Locales that had been left on the English names (found when the
   * whiteboard row was localized, 2026-12): their document-kind names.
   */
  it.each([
    ['vi', ['Tài liệu', 'Bảng tính', 'Bản trình bày']],
    ['tr', ['Belge', 'Tablo', 'Slaytler']],
    ['hu', ['Dokumentum', 'Táblázat', 'Diák']],
    ['cs', ['Dokument', 'Tabulka', 'Snímky']],
    ['hi', ['दस्तावेज़', 'शीट', 'स्लाइड']],
  ] as const)('locale %s names the document kinds in its own language', (locale, names) => {
    const table = strings[locale]
    expect([table.newDoc, table.newSheet, table.newSlide]).toEqual(names)
  })
})
