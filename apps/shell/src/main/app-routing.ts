import type { DocumentTabKind } from '../shared/tabs-api'

// shared by the open route, the open-dialog filter and the rename gate so they cannot drift
// .odt/.odp (and the .ott/.ots/.otp templates), legacy Word .doc/.dot, PowerPoint .ppt
// and .hwp/.hwpx open through the docs/slides/sheets import filters (converted copies)
const DOCX_RE = /\.(docx|doc|dot|odt|ott|hwpx|hwp)$/i
const XLSX_RE = /\.(xlsx|xlsm|xls|csv|tsv|ods|ots)$/i
const PPTX_RE = /\.(pptx|ppt|odp|otp)$/i
const PDF_RE = /\.pdf$/i
export const WHITEBOARD_RE = /\.whiteboard$/i
const HTML_RE = /\.html?$/i
// LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器 路由 .xmind
const MIND_RE = /\.xmind$/i

const TEXT_RE = /\.(md|markdown|txt|json)$/i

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

/** A rename that would move a file into a different editor's route is refused;
 *  within the source-text family (and to/from unrouted names) every
 *  destination still opens, so the rename goes through. */
export function renameStaysInApp(from: string, newName: string): boolean {
  const current = appForPath(from)
  return appForPath(newName) === current
}
