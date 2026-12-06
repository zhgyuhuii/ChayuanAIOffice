import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { strings } from '../src/renderer/i18n/strings'
import { EN_TEMPLATE_CONTENT } from '../src/renderer/chamind/template-content-en'
import {
  ALL_SKELETONS,
  ALL_STRUCTURES,
  ALL_TOPIC_SHAPES,
  MARKER_GROUPS,
  PITCH_THEMES,
  SCENARIO_TEMPLATES,
  SMART_PALETTES,
  STICKER_CATALOG_MERGED,
  VARIATION_MODES,
} from '../src/renderer/chamind/theme'

/**
 * zh defines the key set, every sibling locale must cover it. The LangDicts
 * constraint at the `createI18n(strings)` call already turns a missing key
 * into a compile error, but only while the object flows into that call
 * unmarked — and a type error names neither the locale nor the key. These
 * runtime checks read the shipped table directly, in the style of
 * apps/markdown/tests/i18n-key-parity.test.ts, so a drifting table fails CI
 * with a message that says exactly which keys moved.
 *
 * The second block walks the data catalogs and asserts every catalog id's
 * derived key (i18n/catalog.ts camel rules) exists in the dict — that is the
 * guard that keeps `theme.ts` additions from silently rendering raw keys.
 */

const LOCALES = Object.keys(strings) as Array<keyof typeof strings>

/** mirror of catalog.ts key derivation (kept literal here so a helper bug cannot self-attest) */
const camel = (s: string): string =>
  s.replace(/[-_.]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/^([a-z])/, (m) => m.toUpperCase())
const derived = (prefix: string, tail: string): string => prefix + camel(tail)

describe('chamind strings — key parity', () => {
  it('every locale carries exactly the zh key set', () => {
    const reference = Object.keys(strings.zh).sort()
    expect(reference.length, 'zh defines the key set').toBeGreaterThan(0)
    for (const lang of LOCALES) {
      const keys = Object.keys(strings[lang]).sort()
      const missing = reference.filter((key) => !keys.includes(key))
      const extra = keys.filter((key) => !reference.includes(key))
      expect(
        missing,
        `${lang} is missing ${missing.length} key(s): ${missing.slice(0, 8).join(', ')}`,
      ).toEqual([])
      expect(
        extra,
        `${lang} carries ${extra.length} key(s) zh does not have: ${extra.slice(0, 8).join(', ')}`,
      ).toEqual([])
    }
  })

  it('no locale ships an empty label', () => {
    for (const lang of LOCALES) {
      for (const [key, value] of Object.entries(strings[lang])) {
        expect(value.length, `${lang}.${key} is an empty string`).toBeGreaterThan(0)
      }
    }
  })

  it('no locale still carries the TRANSLATION-PENDING banner', () => {
    // the placeholder shards declare the banner in line 1; a real translation pass rewrites it
    for (const lang of LOCALES) {
      for (const folder of ['app', 'data'] as const) {
        const src = readFileSync(`${__dirname}/../src/renderer/i18n/${folder}/${lang}.ts`, 'utf8')
        expect(src.includes('TRANSLATION-PENDING'), `${folder}/${lang}.ts is still a placeholder`).toBe(false)
      }
    }
  })
})

describe('chamind data catalogs — every id resolves to a dict key', () => {
  const zh = strings.zh
  const cases: Array<[string, string]> = [
    ...ALL_STRUCTURES.map((s) => [derived('strc', s.id.split('.').filter((p) => !['org', 'xmind', 'ui'].includes(p)).join('_')), s.id] as [string, string]),
    ...ALL_SKELETONS.map((s) => [derived('sk', s.id.replace(/^sk-/, '')), s.id]),
    ...SMART_PALETTES.map((p) => [derived('pal', p.id), p.id]),
    ...VARIATION_MODES.map((v) => [derived('var', v.id), v.id]),
    ...Object.keys(PITCH_THEMES).map((id) => [derived('pth', id), id]),
    ...ALL_TOPIC_SHAPES.map((sh) => [derived('shp', sh.id), sh.id]),
    ...MARKER_GROUPS.flatMap((g) => [
      [derived('mkGrp', g.key), g.key] as [string, string],
      ...g.items.map((m) => [derived('mk', m.id), m.id] as [string, string]),
    ]),
    ...STICKER_CATALOG_MERGED.map((s) => [derived('stk', s.id.replace(/^stk-/, '')), s.id]),
    ...SCENARIO_TEMPLATES.map((t) => [derived('tplName', t.id.replace(/^tpl-/, '')), t.id]),
  ]

  it('catalog entries are non-empty and every derived key exists', () => {
    expect(cases.length, 'catalog size sanity').toBeGreaterThan(300)
    const missing = cases.filter(([key]) => !(key in zh))
    expect(missing, `ids whose derived key is missing: ${missing.slice(0, 8).map(([, id]) => id).join(', ')}`).toEqual([])
  })

  it('every template id has an English content override', () => {
    const lacking = SCENARIO_TEMPLATES.filter((t) => !(t.id in EN_TEMPLATE_CONTENT)).map((t) => t.id)
    expect(lacking, `templates without EN_TEMPLATE_CONTENT entries: ${lacking.join(', ')}`).toEqual([])
  })
})
