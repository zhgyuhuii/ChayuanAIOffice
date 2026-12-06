/**
 * chaMind · .xmind ZIP archive I/O (byte-fidelity round trip)
 *
 * Modern .xmind (XMind ZEN/2020+) is a ZIP archive whose business payload is
 * content.json (an XMindSheet[]). Open keeps every non-content member's raw
 * bytes; save rewrites content.json + manifest.json + metadata.json (seeded with
 * the official version stamps when the archive has none) and copies the rest
 * verbatim, so official-client themes, style blocks and resources survive a
 * chaMind edit. Archives without a legacy warning stub gain one, the same way
 * the official client packs every new-format file.
 */

import { unzipSync, zipSync, type Zippable } from 'fflate'
import { coreDefaultTitle } from '../core-defaults'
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

/** 加密归档（正版「设置密码」写出 encryption.json + 加密 content）：内容不可解，明确拒收而非报损坏 */
export class EncryptedXmindError extends Error {
  constructor() {
    super('encrypted .xmind (password-protected by the official client) is not supported')
    this.name = 'EncryptedXmindError'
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

  // 加密检测必须在解析之前：正版加密归档同样带着 content.json 成员，但内容是密文
  if (entries['encryption.json']) throw new EncryptedXmindError()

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

// ---- metadata.json：正版按它认数据结构版本 ------------------------------------------------------------------------------
// 真实文件（XMind Vana 24.01.13311）实测只有三个键：dataStructureVersion "2" / creator / layoutEngineVersion "3"，
// 官方 SDK 的打包器同样每个包都带这个成员。此前 chaMind 只在「打开的文件本来就有」时才写它——新建的文档落盘
// 整个成员缺失，而且给它补过一个正版没有的 timestamp 键（1205/7.md 归档层条目复审抓到的漏收）
const DATA_STRUCTURE_VERSION = '2'
const LAYOUT_ENGINE_VERSION = '3'

/** 新建 / 补种用：与正版同形（creator 只报名字——核心包不知道应用的版本号，不编一个） */
function seededMetadata(): Uint8Array {
  const meta = { dataStructureVersion: DATA_STRUCTURE_VERSION, creator: { name: 'chaMind' }, layoutEngineVersion: LAYOUT_ENGINE_VERSION }
  return textEncoder.encode(JSON.stringify(meta, null, 2))
}

/** 版本号已是正版口径的成员原样写回（字节保真）；缺键 / 旧口径只补版本，其余键保留；坏掉的换成种子 */
function patchedMetadata(raw: Map<string, Uint8Array>): Uint8Array {
  const metaRaw = raw.get('metadata.json')
  if (!metaRaw) return seededMetadata()
  try {
    const meta = JSON.parse(textDecoder.decode(metaRaw)) as Record<string, unknown>
    if (meta.dataStructureVersion === DATA_STRUCTURE_VERSION && meta.layoutEngineVersion === LAYOUT_ENGINE_VERSION) return metaRaw
    meta.dataStructureVersion = DATA_STRUCTURE_VERSION
    meta.layoutEngineVersion = LAYOUT_ENGINE_VERSION
    return textEncoder.encode(JSON.stringify(meta, null, 2))
  } catch {
    return seededMetadata()
  }
}

/**
 * 新格式归档里给 XMind 8 看的固定警告文档。正版每个 .xmind 都带它、官方 SDK 的打包器（xmindltd/xmind-sdk-js 的
 * dumper 示例，Apache-2.0，与本仓同许可）原样写入：XMind 8 只认 content.xml——没有这个桩它报「文件损坏」，
 * 有了它则打开一张「请勿修改保存」的提示图。chaMind 打开时只要存在 content.json 就不读它（见 openXmind）。
 * 下方文本与正版文件里的成员逐字节一致（测试里按 sha256 钉死）。
 */
export const LEGACY_WARNING_XML = `<?xml version="1.0" encoding="UTF-8" standalone="no"?><xmap-content xmlns="urn:xmind:xmap:xmlns:content:2.0" xmlns:fo="http://www.w3.org/1999/XSL/Format" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:xlink="http://www.w3.org/1999/xlink" modified-by="bruce" timestamp="1503058545540" version="2.0"><sheet id="7abtd0ssc7n4pi1nu6i7b6lsdh" modified-by="bruce" theme="0kdeemiijde6nuk97e4t0vpp54" timestamp="1503058545540"><topic id="1vr0lcte2og4t2sopiogvdmifc" modified-by="bruce" structure-class="org.xmind.ui.logic.right" timestamp="1503058545417"><title>Warning
警告
Attention
Warnung
경고</title><children><topics type="attached"><topic id="71h1aip2t1o8vvm0a41nausaar" modified-by="bruce" timestamp="1503058545423"><title svg:width="500">This file can not be opened normally, please do not modify and save, otherwise the contents will be permanently lost！</title><children><topics type="attached"><topic id="428akmkh9a0tog6c91qj995qdl" modified-by="bruce" timestamp="1503058545427"><title>You can try using XMind 8 Update 3 or later version to open</title></topic></topics></children></topic><topic id="2kb87f8m38b3hnfhp450c7q35e" modified-by="bruce" timestamp="1503058545434"><title svg:width="500">该文件无法正常打开，请勿修改并保存，否则文件内容将会永久性丢失！</title><children><topics type="attached"><topic id="3m9hoo4a09n53ofl6fohdun99f" modified-by="bruce" timestamp="1503058545438"><title>你可以尝试使用 XMind 8 Update 3 或更新版本打开</title></topic></topics></children></topic><topic id="7r3r4617hvh931ot9obi595r8f" modified-by="bruce" timestamp="1503058545444"><title svg:width="500">該文件無法正常打開，請勿修改並保存，否則文件內容將會永久性丟失！</title><children><topics type="attached"><topic id="691pgka6gmgpgkacaa0h3f1hjb" modified-by="bruce" timestamp="1503058545448"><title>你可以嘗試使用 XMind 8 Update 3 或更新版本打開</title></topic></topics></children></topic><topic id="0f2e3rpkfahg4spg4nda946r0b" modified-by="bruce" timestamp="1503058545453"><title svg:width="500">この文書は正常に開かないので、修正して保存しないようにしてください。そうでないと、書類の内容が永久に失われます。！</title><children><topics type="attached"><topic id="4vuubta53ksc1falk46mevge0t" modified-by="bruce" timestamp="1503058545457"><title>XMind 8 Update 3 や更新版を使って開くこともできます</title></topic></topics></children></topic><topic id="70n9i4u3lb89sq9l1m1bs255j5" modified-by="bruce" timestamp="1503058545463"><title svg:width="500">Datei kann nicht richtig geöffnet werden. Bitte ändern Sie diese Datei nicht und speichern Sie sie, sonst wird die Datei endgültig gelöscht werden.</title><children><topics type="attached"><topic id="1qpc5ee298p2sqeqbinpca46b7" modified-by="bruce" timestamp="1503058545466"><title svg:width="500">Bitte versuchen Sie, diese Datei mit XMind 8 Update 3 oder später zu öffnen.</title></topic></topics></children></topic><topic id="4dmes10uc19pq7enu8sc4bmvif" modified-by="bruce" timestamp="1503058545473"><title svg:width="500">Ce fichier ne peut pas ouvert normalement, veuillez le rédiger et sauvegarder, sinon le fichier sera perdu en permanence. </title><children><topics type="attached"><topic id="5f0rivgubii2launodiln7sdkt" modified-by="bruce" timestamp="1503058545476"><title svg:width="500">Vous pouvez essayer d'ouvrir avec XMind 8 Update 3 ou avec une version plus récente.</title></topic></topics></children></topic><topic id="10pn1os1sgfsnqa8akabom5pej" modified-by="bruce" timestamp="1503058545481"><title svg:width="500">파일을 정상적으로 열 수 없으며, 수정 및 저장하지 마십시오. 그렇지 않으면 파일의 내용이 영구적으로 손실됩니다!</title><children><topics type="attached"><topic id="0l2nr0fq3em22rctapkj46ue58" modified-by="bruce" timestamp="1503058545484"><title svg:width="500">XMind 8 Update 3 또는 이후 버전을 사용하여</title></topic></topics></children></topic></topics></children><extensions><extension provider="org.xmind.ui.map.unbalanced"><content><right-number>-1</right-number></content></extension></extensions></topic><title>Sheet 1</title></sheet></xmap-content>`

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
  entries['metadata.json'] = entries['metadata.json'] ?? {}
  // 图片等附件成员（resources/<id>）也要在 manifest 里登记——正版 XMind 按 file-entries 找附件。
  // 已有条目原样保留（可能带媒体类型描述），只补缺的。XMind 8 警告桩 content.xml 除外：
  // 正版自己的 manifest 里就不列它（真实文件实测只有 content / metadata / Thumbnails 三项），别替它登记
  for (const name of raw.keys()) {
    if (OWNED.has(name) || name.endsWith('/') || name === 'content.xml') continue
    entries[name] = entries[name] ?? {}
  }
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
  out['metadata.json'] = metadata
  // 归档里没有警告桩（chaMind 新建的文件、别的工具写出的文件）：补上；已有的在上面原样带过来了
  if (!out['content.xml']) out['content.xml'] = textEncoder.encode(LEGACY_WARNING_XML)
  return zipSync(out, { level: 6 })
}

/** A fresh, XMind-loadable archive from sheets (no prior raw members). */
export function createXmind(sheets: XMindSheet[]): Uint8Array {
  // 元数据 / 警告桩由 saveXmind 统一补种：应用的保存走的是 saveXmind（新建文档的 raw 是空的），两条路不能各写一份口径
  if (sheets.length === 0) sheets = [{ id: newId('sheet'), class: 'sheet', title: coreDefaultTitle('unnamedMap'), rootTopic: { id: newId('root'), class: 'topic', title: coreDefaultTitle('centralTopic') } }]
  return saveXmind({ sheets, raw: new Map() })
}
