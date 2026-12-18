import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// adapted(2026-12-03, main@3ac661d35): chaMind 第七编辑器注册矩阵——.xmind 路由、
// 改名留在 chamind、web editors 注册表与 build-web EDITORS 同步三守卫
// 2026-12-07: 源码文本族——未知扩展名/无后缀文件兜底进源码编辑器，二进制嗅探拦截

import {
  ASSOCIATED_TEXT_EXTENSIONS,
  SOURCE_TEXT_EXTENSIONS,
  TEXT_RE,
  appForPath,
  isBinarySnippet,
  renameStaysInApp,
} from '../src/main/app-routing'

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

  it('falls back to the source editor for code, config and extension-less files', () => {
    // 2026-12-07 用户报告：Open With / 双击 .java、无后缀文件全落「不支持」。
    // 兜底语义：专用编辑器没接的都按纯文本面打开，二进制由路由的嗅探拦截。
    expect(appForPath('/x/Main.java')).toBe('markdown')
    expect(appForPath('/x/script.py')).toBe('markdown')
    expect(appForPath('/x/deploy.yaml')).toBe('markdown')
    expect(appForPath('/x/server.log')).toBe('markdown')
    expect(appForPath('/x/noextension')).toBe('markdown')
    expect(appForPath('/x/a.xyz')).toBe('markdown')
  })

  it('keeps the execution-risky scripts out of the associated subset', () => {
    const associated = new Set(ASSOCIATED_TEXT_EXTENSIONS)
    for (const ext of ['sh', 'bat', 'ps1']) {
      expect(SOURCE_TEXT_EXTENSIONS).toContain(ext)
      expect(associated.has(ext), `.${ext} must not be OS-associated`).toBe(false)
    }
  })

  it('isBinarySnippet flags a NUL byte within the first 8 KiB only', () => {
    expect(isBinarySnippet(new Uint8Array([1, 2, 3]))).toBe(false)
    expect(isBinarySnippet(new TextEncoder().encode('{\\rtf1 plain text with nul later'))).toBe(false)
    const nulAt8000 = new Uint8Array(9000).fill(0x41)
    nulAt8000[8000] = 0
    expect(isBinarySnippet(nulAt8000)).toBe(true)
    // past the sniff window a lone NUL is just late text data
    const nulAt8500 = new Uint8Array(9000).fill(0x41)
    nulAt8500[8500] = 0
    expect(isBinarySnippet(nulAt8500)).toBe(false)
    const earlyNul = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x00])
    expect(isBinarySnippet(earlyNul)).toBe(true)
    expect(isBinarySnippet(new Uint8Array(0))).toBe(false)
  })

  it('keeps a chamind document in chamind across rename', () => {
    expect(renameStaysInApp('/x/map.xmind', '/x/复盘.xmind')).toBe(true)
    expect(renameStaysInApp('/x/map.xmind', '/x/map.md')).toBe(false)
  })

  it('the chamind registration points stay in sync (tab kind, web editors, build-web)', () => {
    const tabsApi = readFileSync('src/shared/tabs-api.ts', 'utf8')
    // R49 #3104 起 TabKind 为多行联合（chamind+whiteboard 并存，keep-both）
    expect(tabsApi).toContain("'chamind'")
    expect(tabsApi).toContain("'whiteboard'")
    expect(tabsApi).toContain("'help'")
    const editors = readFileSync('../web/src/editors.ts', 'utf8')
    expect(editors).toContain("'chamind'")
    expect(editors).toContain('.xmind')
    const buildWeb = readFileSync('../../scripts/build-web.mjs', 'utf8')
    expect(buildWeb).toContain("'chamind'")
    const home = readFileSync('../shell/src/renderer/src/Home.tsx', 'utf8')
    expect(home).toContain('newChamind')
    expect(home).toContain('.xmind')
  })

  it('the whiteboard Home new-row stays wired (R50 后补入口: API 链在,缺的只是这一行)', () => {
    const home = readFileSync('../shell/src/renderer/src/Home.tsx', 'utf8')
    expect(home).toContain('newWhiteboard')
    expect(home).toContain("ext: 'whiteboard'")
    // 瓦片单一事实源必须接 .whiteboard（TabBar/FileBadge/Home 同源），
    // 否则 tab 条与文件列表回落灰底兜底瓦片（R50 图标不一致修复）
    const badge = readFileSync('../../packages/ui/src/file-tiles/badge.tsx', 'utf8')
    expect(badge).toContain('whiteboard: iconWhiteboard')
  })

  it('opens Visio drawings in the whiteboard, but not the legacy binary or stencils', () => {
    expect(appForPath('/x/board.whiteboard')).toBe('whiteboard')
    expect(appForPath('/x/flow.vsdx')).toBe('whiteboard')
    expect(appForPath('/x/FLOW.VSDM')).toBe('whiteboard')
    // adapted：本地兜底语义=非专用编辑器全进源码面（Open With 判例）——旧 Visio
    // 二进制/模板不进 whiteboard，落 markdown 源码面（打开路由 NUL 嗅探拦真二进制）
    expect(appForPath('/x/old.vsd')).toBe('markdown')
    expect(appForPath('/x/shapes.vssx')).toBe('markdown')
    expect(appForPath('/x/template.vstx')).toBe('markdown')
  })
  it('opens extensions nothing claims on the source surface', () => {
    expect(appForPath('/x/a.xyz')).toBe('markdown')
    expect(appForPath('/x/noextension')).toBe('markdown')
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

  it('claims nothing else — unknown text lands in the route fallback, binaries keep the notice', () => {
    for (const ext of ['docx', 'xlsx', 'pptx', 'pdf', 'html', 'xyz']) {
      expect(TEXT_RE.test(`/x/notes.${ext}`)).toBe(false)
    }
    expect(TEXT_RE.test('/x/noextension')).toBe(false)
  })
})

describe('renameStaysInApp', () => {
  it('allows a rename inside the source-text family, refuses a route switch', () => {
    expect(renameStaysInApp('/x/notes.md', 'notes.md')).toBe(true)
    // 2026-12-07: with the source fallback every text name still opens, so a
    // rename md→xyz is no longer an unopenable dead end and goes through
    expect(renameStaysInApp('/x/notes.md', 'notes.xyz')).toBe(true)
    expect(renameStaysInApp('/x/Main.java', 'main.py')).toBe(true)
    // crossing into a dedicated editor's family stays blocked
    expect(renameStaysInApp('/x/notes.md', 'notes.pdf')).toBe(false)
    expect(renameStaysInApp('/x/notes.md', 'notes.docx')).toBe(false)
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

  it('refuses to rename a Visio drawing into a whiteboard file or back', () => {
    expect(renameStaysInApp('/x/flow.vsdx', 'flow.whiteboard')).toBe(false)
    expect(renameStaysInApp('/x/board.whiteboard', 'board.vsdx')).toBe(false)
    expect(renameStaysInApp('/x/flow.vsdx', 'flow.vsdm')).toBe(true)
    expect(renameStaysInApp('/x/board.whiteboard', 'plan.whiteboard')).toBe(true)
  })

  it('stays put when the file was never openable to begin with', () => {
    // unrouted names are all source-text now, so the rename stays in-app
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
