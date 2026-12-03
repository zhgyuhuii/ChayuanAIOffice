/**
 * chaMind · .xmind ZIP archive I/O (byte-fidelity round trip)
 *
 * Modern .xmind (XMind ZEN/2020+) is a ZIP archive whose business payload is
 * content.json (an XMindSheet[]). Open keeps every non-content member's raw
 * bytes; save rewrites only content.json + manifest.json (+ metadata.json
 * timestamps when the member already exists) and copies the rest verbatim, so
 * official-client themes, style blocks and resources survive a chaMind edit.
 */

import { unzipSync, zipSync, type Zippable } from 'fflate'
import type { XMindSheet } from '../types'
import { newId } from '../model/topic'

export class LegacyXmindError extends Error {
  constructor() {
    super('legacy content.xml archive (XMind 8) is not editable yet; re-save it from a newer XMind first')
    this.name = 'LegacyXmindError'
  }
}

export class ArchiveError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ArchiveError'
  }
}

/** members chaMind owns and rewrites; every other member round-trips verbatim */
const OWNED = new Set(['content.json', 'manifest.json', 'metadata.json'])

export interface OpenedXmind {
  sheets: XMindSheet[]
  /** raw bytes of every member, keyed by archive path (resources etc.) */
  raw: Map<string, Uint8Array>
  /** member names chaMind will rewrite on save */
  ownedMembers: string[]
}

const textDecoder = new TextDecoder('utf-8')

export function openXmind(bytes: Uint8Array): OpenedXmind {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes)
  } catch {
    throw new ArchiveError('not a valid .xmind (ZIP) archive')
  }
  const raw = new Map<string, Uint8Array>()
  for (const [name, data] of Object.entries(entries)) raw.set(name, data)

  const contentJson = entries['content.json']
  if (contentJson) {
    let parsed: unknown
    try {
      parsed = JSON.parse(textDecoder.decode(contentJson))
    } catch {
      throw new ArchiveError('content.json is not valid JSON')
    }
    if (!Array.isArray(parsed)) throw new ArchiveError('content.json must be a sheet array')
    const sheets = parsed as XMindSheet[]
    if (sheets.length === 0) throw new ArchiveError('archive contains no sheets')
    return { sheets, raw, ownedMembers: [...OWNED].filter((m) => raw.has(m)) }
  }

  if (entries['content.xml']) throw new LegacyXmindError()
  throw new ArchiveError('missing content.json in archive')
}

const textEncoder = new TextEncoder()

/** deterministic current stamp for metadata.json (kept only when it exists) */
function patchedMetadata(raw: Map<string, Uint8Array>): Uint8Array | null {
  const metaRaw = raw.get('metadata.json')
  if (!metaRaw) return null
  try {
    const meta = JSON.parse(textDecoder.decode(metaRaw)) as Record<string, unknown>
    meta.timestamp = new Date().getTime().toString()
    return textEncoder.encode(JSON.stringify(meta, null, 2))
  } catch {
    return metaRaw
  }
}

function patchedManifest(raw: Map<string, Uint8Array>): Uint8Array {
  let manifest: { 'file-entries'?: Record<string, unknown> } = {}
  const manifestRaw = raw.get('manifest.json')
  if (manifestRaw) {
    try {
      manifest = JSON.parse(textDecoder.decode(manifestRaw))
    } catch {
      manifest = {}
    }
  }
  const entries = (manifest['file-entries'] ??= {})
  entries['content.json'] = entries['content.json'] ?? {}
  if (!entries['metadata.json'] && raw.has('metadata.json')) entries['metadata.json'] = {}
  return textEncoder.encode(JSON.stringify(manifest, null, 2))
}

export interface SaveXmindInput {
  sheets: XMindSheet[]
  raw: Map<string, Uint8Array>
}

/** Serialize the workbook back into a .xmind archive (synchronous, small docs). */
export function saveXmind({ sheets, raw }: SaveXmindInput): Uint8Array {
  const content = textEncoder.encode(JSON.stringify(sheets, null, 2))
  const manifest = patchedManifest(raw)
  const metadata = patchedMetadata(raw)

  const out: Zippable = {}
  // every preserved member first, byte for byte
  for (const [name, data] of raw) {
    if (OWNED.has(name)) continue
    out[name] = data
  }
  out['content.json'] = content
  out['manifest.json'] = manifest
  if (metadata) out['metadata.json'] = metadata
  return zipSync(out, { level: 6 })
}

/** A fresh, XMind-loadable archive from sheets (no prior raw members). */
export function createXmind(sheets: XMindSheet[]): Uint8Array {
  const seedMeta: Record<string, unknown> = {
    'creator': { name: 'chaMind', version: '1.0' },
    'dataStructureVersion': 'org.xmind.ui.map.unbalanced',
    'timestamp': new Date().getTime().toString(),
  }
  const raw = new Map<string, Uint8Array>([
    ['metadata.json', textEncoder.encode(JSON.stringify(seedMeta, null, 2))],
  ])
  if (sheets.length === 0) sheets = [{ id: newId('sheet'), class: 'sheet', title: '未命名导图', rootTopic: { id: newId('root'), class: 'topic', title: '中心主题' } }]
  return saveXmind({ sheets, raw })
}
