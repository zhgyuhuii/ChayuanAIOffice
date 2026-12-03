import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// adapted(2026-12-03, main@3ac661d35): chaMind 第七编辑器注册矩阵——.xmind 路由、
// 改名留在 chamind、web editors 注册表与 build-web EDITORS 同步三守卫

import { TEXT_RE, appForPath, renameStaysInApp } from '../src/main/app-routing'

describe('appForPath', () => {
  it('routes the markdown app at every extension it opens', () => {
    expect(appForPath('/x/notes.md')).toBe('markdown')
    expect(appForPath('/x/notes.markdown')).toBe('markdown')
    expect(appForPath('/x/notes.txt')).toBe('markdown')
    expect(appForPath('/x/data.json')).toBe('markdown')
  })

  it('leaves the other apps on their own extensions', () => {
    expect(appForPath('/x/a.docx')).toBe('docs')
    // legacy Word 97-2003 files open through the docs import filter as copies
    expect(appForPath('/x/legacy.doc')).toBe('docs')
    expect(appForPath('/x/TEMPLATE.DOT')).toBe('docs')
    expect(appForPath('/x/notes.odt')).toBe('docs')
    expect(appForPath('/x/a.xlsx')).toBe('sheets')
    expect(appForPath('/x/a.pptx')).toBe('slides')
    expect(appForPath('/x/legacy.ppt')).toBe('slides')
    expect(appForPath('/x/a.pdf')).toBe('pdf')
    expect(appForPath('/x/a.html')).toBe('html')
  })

  it('routes .xmind to chamind at every case variant', () => {
    expect(appForPath('/x/map.xmind')).toBe('chamind')
    expect(appForPath('/x/MAP.XMIND')).toBe('chamind')
  })

  it('has no app for an extension nothing opens', () => {
    expect(appForPath('/x/a.xyz')).toBeUndefined()
    expect(appForPath('/x/noextension')).toBeUndefined()
  })

  it('keeps a chamind document in chamind across rename', () => {
    expect(renameStaysInApp('/x/map.xmind', '/x/复盘.xmind')).toBe(true)
    expect(renameStaysInApp('/x/map.xmind', '/x/map.md')).toBe(false)
  })

  it('the chamind registration points stay in sync (tab kind, web editors, build-web)', () => {
    const tabsApi = readFileSync('src/shared/tabs-api.ts', 'utf8')
    expect(tabsApi).toContain("export type TabKind = 'home' | 'docs' | 'sheets' | 'slides' | 'pdf' | 'markdown' | 'html' | 'chamind' | 'help'")
    const editors = readFileSync('../web/src/editors.ts', 'utf8')
    expect(editors).toContain("'chamind'")
    expect(editors).toContain('.xmind')
    const buildWeb = readFileSync('../../scripts/build-web.mjs', 'utf8')
    expect(buildWeb).toContain("'chamind'")
    const home = readFileSync('../shell/src/renderer/src/Home.tsx', 'utf8')
    expect(home).toContain('newChamind')
    expect(home).toContain('.xmind')
  })

  it('is case-insensitive, because the filesystem is', () => {
    expect(appForPath('/x/NOTES.MD')).toBe('markdown')
    expect(appForPath('/x/DATA.JSON')).toBe('markdown')
  })
})

/**
 * The open route keys on TEXT_RE, and a mismatch between the two is exactly the
 * bug this file was written for: the open dialog listed .txt/.json and the route
 * still tested a markdown-only pattern, so a picked file fell through to the
 * unsupported-file notice. Pinning the regex the route uses keeps the offered
 * extensions and the routed extensions from drifting apart again.
 */
describe("the open route's text-app pattern", () => {
  it('claims every extension the open dialog offers for the text app', () => {
    for (const ext of ['md', 'markdown', 'txt', 'json']) {
      expect(TEXT_RE.test(`/x/notes.${ext}`)).toBe(true)
    }
  })

  it('claims nothing else, so an unknown file still gets the unsupported notice', () => {
    for (const ext of ['docx', 'xlsx', 'pptx', 'pdf', 'html', 'xyz']) {
      expect(TEXT_RE.test(`/x/notes.${ext}`)).toBe(false)
    }
    expect(TEXT_RE.test('/x/noextension')).toBe(false)
  })
})

describe('renameStaysInApp', () => {
  it('refuses a legal name in an extension no app routes to', () => {
    // the character rules accept this: it is the extension that turns an
    // openable file into an unopenable one
    expect(renameStaysInApp('/x/notes.md', 'notes.md')).toBe(true)
    expect(renameStaysInApp('/x/notes.md', 'notes.xyz')).toBe(false)
  })

  it('allows a rename that stays inside the text app', () => {
    expect(renameStaysInApp('/x/notes.md', 'notes.markdown')).toBe(true)
    expect(renameStaysInApp('/x/notes.txt', 'notes.md')).toBe(true)
    expect(renameStaysInApp('/x/data.json', 'data.txt')).toBe(true)
  })

  it('keeps a rename inside every other app too', () => {
    expect(renameStaysInApp('/x/a.docx', 'a.docx')).toBe(true)
    expect(renameStaysInApp('/x/a.docx', 'a.pdf')).toBe(false)
    // .doc/.dot stay in docs: both directions are a docs rename
    expect(renameStaysInApp('/x/legacy.doc', 'legacy.docx')).toBe(true)
    expect(renameStaysInApp('/x/a.docx', 'a.doc')).toBe(true)
    expect(renameStaysInApp('/x/legacy.doc', 'legacy.pdf')).toBe(false)
    expect(renameStaysInApp('/x/a.xlsx', 'a.csv')).toBe(true)
    expect(renameStaysInApp('/x/a.png', 'a.png')).toBe(true)
  })

  it('stays put when the file was never openable to begin with', () => {
    // no app to stay in, so this gate is not what blocks it
    expect(renameStaysInApp('/x/a.xyz', 'a.anything')).toBe(true)
  })
})

// 2026-11-19 用户报告：json 能双击打开（OS 关联）但主页面弹「无法打开」。
// 根因是 index.ts 内联了一套窄 RE（docx 只有 .docx、没有 TEXT_RE），与
// app-routing 的宽 RE 漂移——双击 doc/odt/ppt/txt/json 全部落进
// notifyUnsupportedFile。此守卫钉住：open 路由必须引 app-routing 的 RE，
// 不得再内联第三份。
describe('the open route stays on the shared routing module', () => {
  const indexSource = readFileSync(new URL('../src/main/index.ts', import.meta.url), 'utf8')

  it('imports the shared REs instead of inlining narrower copies', () => {
    expect(indexSource).toContain("from './app-routing'")
    expect(indexSource).not.toMatch(/const (DOCX|XLSX|PPTX|PDF|MD|HTML|TEXT)_RE =/)
    expect(indexSource).toContain('TEXT_RE.test(filePath)')
  })

  it('advertises the same families the routing opens (Home card list)', () => {
    const homeSource = readFileSync(new URL('../src/renderer/src/Home.tsx', import.meta.url), 'utf8')
    for (const ext of ['txt', 'json', 'markdown']) {
      expect(homeSource).toContain(`.${ext} `)
    }
  })
})
