import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { ASSOCIATED_TEXT_EXTENSIONS } from '../src/main/app-routing'
import { LAUNCHABLE_EXTS } from '../src/main/launch-paths'

const require = createRequire(import.meta.url)
// Inspect packaging metadata without downloading Electron or compiling OCR
// helpers (same approach as shell-new.test.ts).
const configModule = { exports: {} as ReturnType<typeof require> }
runInNewContext(readFileSync(resolve(import.meta.dirname, '../electron-builder.cjs'), 'utf8'), {
  module: configModule,
  __dirname: resolve(import.meta.dirname, '..'),
  process: { platform: 'linux', arch: 'x64', env: {} },
  require: (id: string) =>
    id === 'node:fs'
      ? { ...require(id), existsSync: () => true }
      : id.startsWith('./')
        ? require(resolve(import.meta.dirname, '..', id))
        : require(id),
})
const config = configModule.exports

describe('packaged file associations', () => {
  // The OS can only offer ChaAI Office in "Open With" (mac CFBundleDocumentTypes,
  // the Linux desktop MimeType list, the NSIS ProgIds) for types the bundle
  // declares. A routing entry without a matching declaration means a file the
  // app opens fine can never reach it from Finder/Explorer — the .txt/.json
  // gap this closes.
  it('advertises every extension the app launches', () => {
    for (const ext of LAUNCHABLE_EXTS) {
      const association = config.fileAssociations.find(
        (entry: { ext: string }) => entry.ext === ext,
      )
      expect(association, `no file association declared for .${ext}`).toBeTruthy()
    }
  })

  it('gives every association the mimeType the Linux desktop entry needs', () => {
    for (const association of config.fileAssociations) {
      expect(
        association.mimeType,
        `.${association.ext} declares no mimeType — the Linux target drops it`,
      ).toBeTruthy()
    }
  })

  it('gives the legacy Office associations their binary mimeType and the OOXML icon', () => {
    const legacy = [
      { ext: 'doc', mimeType: 'application/msword', icon: 'docx' },
      { ext: 'dot', mimeType: 'application/msword', icon: 'docx' },
      { ext: 'ppt', mimeType: 'application/vnd.ms-powerpoint', icon: 'pptx' },
    ]
    for (const { ext, mimeType, icon } of legacy) {
      const association = config.fileAssociations.find(
        (entry: { ext: string }) => entry.ext === ext,
      )
      expect(association, `no file association declared for .${ext}`).toBeTruthy()
      expect(association.mimeType, `.${ext} Linux desktop entry mimeType`).toBe(mimeType)
      expect(association.icon).toBe(icon)
    }
  })

  it('keeps plain text, JSON and legacy .doc/.dot/.ppt off the Windows default list', () => {
    const winExts = config.win.fileAssociations.map((entry: { ext: string }) => entry.ext)
    for (const ext of ['txt', 'json', 'doc', 'dot', 'ppt']) {
      expect(winExts, `.${ext} must not become a Windows default opener`).not.toContain(ext)
    }
    for (const ext of ['docx', 'xlsx', 'pptx', 'pdf', 'md', 'html']) {
      expect(winExts, `.${ext} missing from the Windows associations`).toContain(ext)
    }
  })

  it('claims the source-text family but never the execution-risky scripts', () => {
    // 2026-12-07: the source-text family rides the same Open With contract —
    // Windows has no default handler for .java/.ts/.kt, so claiming them is
    // helpful rather than a hijack. The scripts stay unclaimed: their
    // double-click must keep meaning "run".
    const macExts = config.fileAssociations.map((entry: { ext: string }) => entry.ext)
    const winExts = config.win.fileAssociations.map((entry: { ext: string }) => entry.ext)
    for (const ext of ['java', 'py', 'ts', 'go', 'rs', 'sql', 'yaml', 'log']) {
      expect(macExts, `.${ext} missing from the macOS associations`).toContain(ext)
      expect(winExts, `.${ext} missing from the Windows associations`).toContain(ext)
    }
    for (const ext of ['sh', 'bat', 'ps1']) {
      expect(macExts, `.${ext} must not be OS-associated (double-click = run)`).not.toContain(ext)
      expect(winExts, `.${ext} must not be OS-associated (double-click = run)`).not.toContain(ext)
    }
  })

  it('keeps the duplicated source-text list in builder.cjs in sync with app-routing', () => {
    // electron-builder.cjs is plain CJS and cannot import the TS module, so it
    // carries a copy of ASSOCIATED_TEXT_EXTENSIONS. This guard is the sync.
    const builderSource = readFileSync(resolve(import.meta.dirname, '../electron-builder.cjs'), 'utf8')
    expect(builderSource).toContain('ASSOCIATED_TEXT_EXTENSIONS in')
    for (const ext of ASSOCIATED_TEXT_EXTENSIONS) {
      expect(
        builderSource.includes(`'${ext}'`),
        `builder.cjs source-text list is missing '${ext}'`,
      ).toBe(true)
    }
    const family = builderSource.match(/\.\.\.\[([\s\S]*?)\]\.map/)?.[1] ?? ''
    for (const ext of ['sh', 'bat', 'ps1']) {
      expect(
        family.includes(`'${ext}'`),
        `builder.cjs source-text list must not claim '${ext}'`,
      ).toBe(false)
    }
  })
})
