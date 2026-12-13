import { basename, extname } from 'node:path'
import { OPENABLE_FAMILIES, extensionPattern } from '@chaoffice/electron-utils/openable-files'
import { VISIO_RE } from '../../../whiteboard/src/shared/visio'
import type { DocumentTabKind } from '../shared/tabs-api'

// shared by the open route, the open-dialog filter and the rename gate so they cannot drift
// .odt/.odp (and the .ott/.ots/.otp templates), legacy Word .doc/.dot, PowerPoint .ppt
// and .hwp/.hwpx open through the docs/slides/sheets import filters (converted copies)
const DOCX_RE = extensionPattern(OPENABLE_FAMILIES.docx)
const XLSX_RE = extensionPattern(OPENABLE_FAMILIES.xlsx)
const PPTX_RE = extensionPattern(OPENABLE_FAMILIES.pptx)
const PDF_RE = extensionPattern(OPENABLE_FAMILIES.pdf)
// Visio .vsdx/.vsdm open in the whiteboard as an unsaved import; the drawing is never written
export const WHITEBOARD_RE = extensionPattern(OPENABLE_FAMILIES.whiteboard)
const HTML_RE = extensionPattern(OPENABLE_FAMILIES.html)
// LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器 路由 .xmind
const MIND_RE = extensionPattern(['xmind'])

const TEXT_RE = extensionPattern(OPENABLE_FAMILIES.md)

export { DOCX_RE, XLSX_RE, PPTX_RE, PDF_RE, HTML_RE, TEXT_RE, MIND_RE }

/**
 * Source-text extensions the source editor claims beyond the office families:
 * code, config and data files share the plain-text surface (byte-faithful
 * open, BOM/CRLF preserved), so a .java/.py dropped from "Open With" or a
 * picked .log has an editor instead of the unsupported notice.
 */
export const SOURCE_TEXT_EXTENSIONS = [
  'java',
  'js',
  'mjs',
  'cjs',
  'ts',
  'py',
  'rb',
  'php',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'go',
  'rs',
  'swift',
  'kt',
  'scala',
  'm',
  'mm',
  'vue',
  'svelte',
  'sql',
  'xml',
  'css',
  'scss',
  'less',
  'yaml',
  'yml',
  'toml',
  'ini',
  'cfg',
  'conf',
  'log',
  'sh',
  'bat',
  'ps1',
] as const

/**
 * Declaring an OS association for a script extension would re-point its
 * double-click from "run" to "edit" on the machines that install the app, so
 * they stay openable in-app (dialog/drop/open-file) without being claimed.
 */
const EXECUTION_EXTS = new Set(['sh', 'bat', 'ps1', 'cmd'])

/** The source-text family minus the execution-risky scripts: the subset the
 *  launch argv whitelist and the packaged file associations may advertise. */
export const ASSOCIATED_TEXT_EXTENSIONS: readonly string[] = SOURCE_TEXT_EXTENSIONS.filter(
  (ext) => !EXECUTION_EXTS.has(ext),
)

/** A NUL byte in the first 8 KiB marks a binary payload: the text surface
 *  would only render mojibake, so the open route refuses those and keeps the
 *  unsupported notice. Every real text encoding (UTF-8/16, BOMs, CJK) passes. */
export const BINARY_SNIFF_BYTES = 8192

export function isBinarySnippet(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, BINARY_SNIFF_BYTES)
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return true
  return false
}

export function appForPath(path: string): DocumentTabKind {
  if (DOCX_RE.test(path)) return 'docs'
  if (XLSX_RE.test(path)) return 'sheets'
  if (PPTX_RE.test(path)) return 'slides'
  if (PDF_RE.test(path)) return 'pdf'
  if (TEXT_RE.test(path)) return 'markdown'
  if (HTML_RE.test(path)) return 'html'
  // 上游 #3104: AI WHITEBOARD
  if (WHITEBOARD_RE.test(path)) return 'whiteboard'
  // LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器
  if (MIND_RE.test(path)) return 'chamind'
  // everything else — .java, .py, .log, files with no extension at all — is a
  // text surface: the source editor opens it, and the open route's binary
  // sniff keeps true binaries on the unsupported notice
  return 'markdown'
}

// an imported Visio drawing is not the tab's own file, so its extension stays out of the title
export function fileTitle(path: string): string {
  return VISIO_RE.test(path) ? basename(path, extname(path)) : basename(path)
}

/** A legal name in an extension no app routes to would turn an openable file into an unopenable one.
 *  LOCAL: appForPath always routes (source editor is the fallback), so only the Visio pairing matters. */
export function renameStaysInApp(from: string, newName: string): boolean {
  const current = appForPath(from)
  return appForPath(newName) === current && VISIO_RE.test(from) === VISIO_RE.test(newName)
}
