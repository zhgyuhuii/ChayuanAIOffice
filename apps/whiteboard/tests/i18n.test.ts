// LOCAL(2026-12-12, main@58ba07ded): 白板 23 语守卫（R51）——源码里每一对 t(en, cn)、每一张 [en, cn] 标签表、
// 每一个主进程抛出的失败消息，都必须在 src/renderer/i18n 与 src/shared/failure-strings.ts 的 23 语词表里有对应条目。
// 上游新增文案时本测试报出缺的是哪一对；上游若自带多语方案，随 src/renderer/i18n 目录一并删除。
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { LANGS, type Lang } from '@chaoffice/i18n'
import { failureStrings, failureText } from '../src/shared/failure-strings'
import { makeT, uiTables } from '../src/renderer/i18n'

/**
 * The whiteboard's text is bilingual upstream (`t('English', '中文')`); every
 * other language reads the tables in src/renderer/i18n. This guard reads the
 * source with the compiler API, so a pair added or reworded upstream fails here
 * by file and line until the 22 tables carry it.
 */

const SRC = join(__dirname, '../src')
const UI = uiTables as Record<Lang, Record<string, string>>
const FAILURE = failureStrings as unknown as Record<Lang, Record<string, string>>
const zhTable = UI.zh

/** the message a user reads when the AI quota runs out; every editor shows the same one */
const QUOTA =
  'Your AI quota has run out. Purchase on the buy page at aidooo.com, then try again — other features keep working.'

type Pair = { en: string; cn: string; at: string }

/** the product name, the same in every language that writes it in Latin letters */
const SAME_EVERYWHERE = ['Chayuan AI']

/**
 * words a language spells exactly like English: Greek letter names in the
 * languages that keep them in Latin letters, operator names, loanwords. Any
 * other entry equal to its English key is an untranslated one.
 */
const SAME_AS_ENGLISH: Record<string, string> = {
  fr: 'Delta Ellipse Fraction Gamma Image Intersection Kanban Lambda Nabla Phi Pi Plus Psi Questions Rectangle Relations Sigma Structures Tilde Union Xi Zoom alpha delta epsilon gamma iota kappa lambda min mu nu phi pi psi sigma tau upsilon xi',
  de: 'Delta Ellipse Gamma Integral Kanban Lambda Minimap Minus Nabla Omega Phi Pi Plus Psi Sigma Text Theta Tilde Timer Xi Zoom',
  es: 'Delta Gamma Ideas Integral Kanban Lambda Nabla Omega Pi Psi Sigma Theta Tilde Xi Zoom beta chi delta eta gamma iota kappa lambda min mu nu omega pi psi rho sigma tau theta xi',
  id: 'Binomial Delta Gamma Integral Kanban Lambda Limit Nabla Omega Pi Psi Sigma Superset Tilde Timer Xi Zoom beta delta epsilon eta gamma iota kappa lambda mu nu omega pi psi sigma tau upsilon xi zeta',
  pt: 'Delta Integral Kanban Lambda Nabla Pi Psi Sigma Xi Zoom beta delta eta iota kappa lambda min pi psi sigma tau xi zeta',
  it: 'Delta Formula Gamma Kanban Lambda Nabla Omega Phi Pi Psi Sigma Theta Tilde Timer Xi Zoom beta chi delta epsilon eta gamma iota kappa lambda min mu nu omega phi pi psi rho sigma tau theta upsilon xi zeta',
  pl: 'Delta Gamma Kanban Lambda Minus Nabla Omega Phi Pi Plus Psi Sigma Theta Xi beta chi delta epsilon eta gamma kappa lambda min omega pi psi sigma tau',
  cs: 'Delta Gamma Kanban Lambda Nabla Omega Phi Pi Plus Psi Sigma Text Xi beta delta epsilon eta kappa lambda min omega sigma tau zeta',
  nl: 'Congruent Delta Gamma Kanban Lambda Minimap Nabla Omega Phi Pi Plus Product Psi Sigma Subscript Superscript Theta Tilde Timer Xi Zoom chi delta epsilon eta gamma kappa lambda min mu nu omega phi pi psi rho sigma tau upsilon xi zeta',
  ms: 'Asterisk Binomial Formula Grid Kanban Nabla Subset Superset Tilde beta delta epsilon eta iota kappa lambda min mu nu omega pi psi rho sigma tau upsilon xi zeta',
  vi: 'Delta Gamma Kanban Lambda Nabla Omega Phi Pi Psi Sigma Theta Xi beta chi delta epsilon eta gamma iota kappa lambda mu nu omega phi pi psi sigma tau theta upsilon xi zeta',
  tr: 'Delta Kanban Lambda Limit Nabla Omega Pi Psi Sigma Tilde Xi beta delta epsilon eta kappa lambda omega pi psi sigma tau upsilon xi zeta',
  hu: 'Delta Gamma Kanban Lambda Minimap Nabla Omega Pi Xi delta gamma kappa lambda omega pi tau xi',
}
const sameAsEnglish = (lang: string): Set<string> =>
  new Set([...SAME_EVERYWHERE, ...(SAME_AS_ENGLISH[lang] ?? '').split(' ')])

const literal = (node: ts.Node | undefined): string | undefined =>
  node && ts.isStringLiteralLike(node) ? node.text : undefined

/** the strings of an array literal whose elements are all string literals */
function stringArray(node: ts.Node | undefined): string[] | undefined {
  if (!node || !ts.isArrayLiteralExpression(node)) return undefined
  const values = node.elements.map(literal)
  return values.every((value) => value !== undefined) ? (values as string[]) : undefined
}

function sourceFile(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

/** every bilingual pair a renderer file can show */
function pairsIn(file: string): Pair[] {
  const source = sourceFile(file)
  const pairs: Pair[] = []
  const add = (en: string | undefined, cn: string | undefined, node: ts.Node) => {
    if (en === undefined || cn === undefined) return
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
    pairs.push({ en, cn, at: `${relative(SRC, file)}:${line}` })
  }
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const args = node.arguments
      // t('English', '中文', …)
      if (node.expression.text === 't') add(literal(args[0]), literal(args[1]), node)
      // item(latex, glyph, 'English', '中文') of the formula palettes
      if (node.expression.text === 'item') add(literal(args[2]), literal(args[3]), node)
    }
    if (ts.isPropertyAssignment(node)) {
      // name: ['English', '中文'] and barLabels: { tools: ['Drawing tools', '绘图工具'] }
      const pair = stringArray(node.initializer)
      if (pair?.length === 2) add(pair[0], pair[1], node)
    }
    const rows = stringArray(node)?.length
      ? undefined
      : ts.isArrayLiteralExpression(node)
        ? node.elements.map(stringArray)
        : undefined
    if (rows?.length && rows.every((row) => row !== undefined)) {
      // tools and command rows: [id, shortcut, 'English', '中文']
      for (const row of rows as string[][]) {
        if (row.length === 4) add(row[2], row[3], node)
        if (row.length === 2) add(row[0], row[1], node)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return pairs
}

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = join(dir, entry.name)
    if (entry.isDirectory()) files(at, out)
    else if (/\.tsx?$/.test(entry.name)) out.push(at)
  }
  return out
}
const isTable = (file: string) =>
  file.includes(join('renderer', 'i18n') + '/') || file.endsWith('failure-strings.ts')
const rendererFiles = files(join(SRC, 'renderer')).filter((file) => !isTable(file))
const sourcePairs = rendererFiles.flatMap(pairsIn)

/**
 * messages the save/open path and the canvas throw with a literal: each reaches
 * the save dialog or the error banner, so each needs a translation
 */
const THROWN_IN = ['main/whiteboard-main.ts', 'shared/board.ts', 'renderer/App.tsx']
const thrownMessages = THROWN_IN.flatMap((file) =>
  [
    ...readFileSync(join(SRC, file), 'utf8').matchAll(/throw new Error\(\s*'((?:[^'\\\n]|\\.)*)'/g),
  ].map((match) => match[1]),
)
/** what the two message boxes show */
const DIALOG = [
  'Could not save whiteboard',
  'Could not open whiteboard',
  'Save changes to this whiteboard?',
  'Save',
  'Don’t Save',
  'Cancel',
]

describe('whiteboard text tables', () => {
  it('cover the 23 UI languages with one key set', () => {
    expect(Object.keys(UI).sort()).toEqual([...LANGS].sort())
    expect(Object.keys(FAILURE).sort()).toEqual([...LANGS].sort())
    for (const lang of LANGS) {
      expect(Object.keys(UI[lang]).sort(), `${lang} UI table`).toEqual(Object.keys(zhTable).sort())
      expect(Object.keys(FAILURE[lang]).sort(), `${lang} failure table`).toEqual(
        Object.keys(FAILURE.zh).sort(),
      )
    }
    expect(Object.keys(zhTable).length).toBeGreaterThan(250)
  })

  it.each(LANGS)('carry real %s text with the placeholders intact', (lang) => {
    const cjkLanguages: Lang[] = ['zh', 'zh-TW', 'ja', 'ko']
    const placeholders = (text: string) => (text.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort()
    for (const [table, name] of [[UI[lang], 'UI'] as const, [FAILURE[lang], 'failure'] as const]) {
      for (const [key, text] of Object.entries(table)) {
        expect(text.trim(), `${lang} ${name}: empty entry for ${key}`).not.toBe('')
        expect(placeholders(text), `${lang} ${name}: placeholders of ${key}`).toEqual(
          placeholders(key),
        )
        expect(text, `${lang} ${name}: upstream brand in ${key}`).not.toMatch(
          /genspark|genoffice|genteam/i,
        )
        if (!cjkLanguages.includes(lang)) {
          expect(/[\u3400-\u9fff]/.test(text), `${lang} ${name}: Chinese left in ${key}`).toBe(
            false,
          )
        }
        if (lang !== 'en' && lang !== 'zh' && lang !== 'zh-TW' && lang !== 'ja') {
          const same = sameAsEnglish(lang).has(key)
          if (same) expect(text, `${lang} ${name}: ${key} is listed as the same word`).toBe(key)
          else expect(text, `${lang} ${name}: ${key} is still English`).not.toBe(key)
        }
      }
    }
  })

  it('points the quota message at the buy page in every language', () => {
    for (const lang of LANGS) expect(UI[lang][QUOTA]).toContain('aidooo.com')
    for (const [lang, table] of Object.entries(UI)) {
      for (const [key, text] of Object.entries(table)) {
        expect(text, `${lang}: top-up wording in ${key}`).not.toMatch(/genspark\.ai/i)
      }
    }
  })
})

describe('whiteboard source and tables agree', () => {
  it('reads the bilingual pairs the renderer shows', () => {
    // a guard that reads nothing passes for the wrong reason
    expect(rendererFiles.length).toBeGreaterThan(5)
    expect(sourcePairs.length).toBeGreaterThan(250)
    expect(sourcePairs.map((pair) => pair.en)).toEqual(
      expect.arrayContaining(['Select', 'Structures', 'alpha', 'Selection ({n})', QUOTA]),
    )
  })

  it('has a table entry for every pair the renderer shows', () => {
    // the entry page's heading lives in the failure table the main process shares
    const missing = sourcePairs.filter((pair) => !(pair.en in zhTable) && !(pair.en in FAILURE.zh))
    expect(missing.map((pair) => `${pair.at} ${pair.en}`)).toEqual([])
  })

  it('keeps the Chinese table equal to the Chinese text at the call sites', () => {
    const drifted = sourcePairs.filter((pair) => pair.en in zhTable && zhTable[pair.en] !== pair.cn)
    expect(drifted.map((pair) => `${pair.at} ${pair.en}`)).toEqual([])
  })

  it('carries no UI entry the renderer no longer shows', () => {
    const shown = new Set(sourcePairs.map((pair) => pair.en))
    expect(Object.keys(zhTable).filter((en) => !shown.has(en))).toEqual([])
  })

  it('carries no failure entry the code no longer says', () => {
    const said = new Set([...thrownMessages, ...DIALOG])
    expect(Object.keys(FAILURE.zh).filter((key) => !said.has(key))).toEqual([])
  })

  it('reads the throws it claims to cover', () => {
    expect(thrownMessages.length).toBe(9)
    expect(thrownMessages).toContain(
      'The whiteboard changed on disk. Use Save As to keep your edits.',
    )
  })

  it('has a translation for every message the code throws', () => {
    const missing = thrownMessages.filter(
      (message) => !(message in FAILURE.zh) && !(message in zhTable),
    )
    expect(missing).toEqual([])
  })

  it('has the message-box titles and buttons', () => {
    for (const key of DIALOG) expect(Object.keys(FAILURE.zh), key).toContain(key)
    for (const lang of LANGS.slice(0, 4)) expect(FAILURE[lang].Save, lang).toBeTruthy()
  })
})

describe('makeT', () => {
  const en = 'Dock left'
  const cn = '停靠到左侧'

  it('reads the UI language from any raw locale spelling', () => {
    expect(makeT('zh-CN')(en, cn)).toBe(cn)
    expect(makeT('zh-Hant')(en, cn)).toBe(UI['zh-TW'][en])
    expect(makeT('pt-BR')(en, cn)).toBe(UI.pt[en])
    expect(makeT('tr-TR')(en, cn)).toBe(UI.tr[en])
    expect(makeT('in-ID')(en, cn)).toBe(UI.id[en])
    expect(makeT('xx-unknown')(en, cn)).toBe(en)
    expect(makeT(null)(en, cn)).toBe(en)
    expect(makeT('')(en, cn)).toBe(en)
    for (const lang of LANGS) {
      expect(makeT(lang)(en, cn), lang).toBe(UI[lang][en])
    }
  })

  it('falls back for a string the tables do not carry yet', () => {
    expect('Brand new' in zhTable).toBe(false)
    expect(makeT('zh')('Brand new', '全新')).toBe('全新')
    expect(makeT('zh-TW')('Brand new', '全新')).toBe('全新')
    expect(makeT('en')('Brand new', '全新')).toBe('Brand new')
    for (const lang of ['de', 'vi', 'ar', 'tr'] as const) {
      expect(makeT(lang)('Brand new', '全新')).toBe('Brand new')
    }
  })

  it('fills placeholders', () => {
    const key = 'Selection ({n})'
    expect(placeholders(UI.vi[key])).toEqual(['{n}'])
    expect(makeT('zh')(key, zhTable[key], { n: 3 })).toBe(zhTable[key].replace('{n}', '3'))
    expect(makeT('en')(key, zhTable[key], { n: 3 })).toBe('Selection (3)')
    expect(makeT('vi')(key, zhTable[key], { n: 12 })).toBe(UI.vi[key].replace('{n}', '12'))
  })

  it('translates a thrown message for every language but English', () => {
    const thrown = 'The whiteboard changed on disk. Use Save As to keep your edits.'
    for (const lang of LANGS) {
      const t = makeT(lang)
      expect(t.error(new Error(thrown)), lang).toBe(FAILURE[lang][thrown])
      expect(t.error(thrown), lang).toBe(FAILURE[lang][thrown])
      if (lang !== 'en') expect(t.error(new Error(thrown)), lang).not.toBe(thrown)
    }
    expect(makeT('zh').error(new Error(thrown))).toBe(
      '白板文件在磁盘上已被更改。请使用“另存为”保留你的编辑。',
    )
  })

  it('translates a message the renderer throws itself', () => {
    const thrown = 'Choose a PNG, JPEG, GIF or WebP image under 8 MB.'
    expect(makeT('de').error(new Error(thrown))).toBe(UI.de[thrown])
    expect(makeT('zh').error(new Error(thrown))).toBe(zhTable[thrown])
  })

  it('passes unknown text through', () => {
    expect(makeT('ja').error(new Error('Something new'))).toBe('Something new')
    expect(makeT('zh').error(new Error('Something new'))).toBe('Something new')
    expect(failureText('zh', 'Something new')).toBe('Something new')
    expect(failureText('en', thrownMessages[0])).toBe(thrownMessages[0])
  })
})

function placeholders(text: string): string[] {
  return (text.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort()
}
