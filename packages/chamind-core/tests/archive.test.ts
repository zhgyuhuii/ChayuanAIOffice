import { describe, expect, it } from 'vitest'
import { unzipSync, zipSync } from 'fflate'
import { createXmind, openXmind, saveXmind, ArchiveError, LegacyXmindError } from '../src/xmind/archive'
import type { XMindSheet } from '../src/types'

/** sha256（十六进制）。核心包的类型环境不带 node 类型，走全局 Web Crypto（不用 node:crypto） */
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = (globalThis as unknown as { crypto: { subtle: { digest(alg: string, data: ArrayBufferView): Promise<ArrayBuffer> } } }).crypto.subtle
  return [...new Uint8Array(await subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function zipSyncShim(): Uint8Array {
  // build a minimal .xmind through createXmind, then hand-decorate content.json
  const sheet: XMindSheet = {
    id: 'sheet-1',
    class: 'sheet',
    title: '往返测试',
    rootTopic: {
      id: 'root-1',
      class: 'topic',
      title: '根',
      structureClass: 'org.xmind.ui.logic.right',
      children: {
        attached: [
          { id: 'a', title: 'A' },
          { id: 'b', title: 'B' },
        ],
        summary: [{ id: 'sum-e', title: '概要实体' }],
      },
      summaries: [{ id: 'sum-1', range: '(0,1)', topicId: 'sum-e' }],
      boundaries: [{ id: 'bnd-1', range: '(0,1)', title: '范围' }],
    },
    relationships: [{ id: 'rel-1', end1Id: 'a', end2Id: 'b', title: '相关' }],
    theme: { gibberish: true, map: { 'svg:fill': '#F4F5F7' } },
  }
  return createXmind([sheet])
}

describe('.xmind archive', () => {
  const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b)
  const OFFICIAL_META = '{\n "dataStructureVersion": "2",\n "creator": {\n  "name": "Vana",\n  "version": "24.01.13311"\n },\n "layoutEngineVersion": "3"\n}'
  /** 手打一个包：content.json + 调用方给的其它成员（不经 createXmind，免得把待测的补种逻辑带进来） */
  const pack = (sheets: XMindSheet[], extra: Record<string, Uint8Array> = {}): Uint8Array =>
    zipSync({ 'content.json': new TextEncoder().encode(JSON.stringify(sheets)), ...extra }, { level: 6 })
  const sheet: XMindSheet = { id: 'sheet-1', class: 'sheet', title: '图', rootTopic: { id: 'root-1', class: 'topic', title: '根' } }

  it('createXmind: 与正版同形的包——metadata（版本 2/3）+ 清单 + XMind 8 警告桩', () => {
    const opened = openXmind(createXmind([]))
    // 此前误写成结构类名；creator.version 不编造
    expect(JSON.parse(dec(opened.raw.get('metadata.json')))).toEqual({ dataStructureVersion: '2', creator: { name: 'chaMind' }, layoutEngineVersion: '3' })
    const manifest = JSON.parse(dec(opened.raw.get('manifest.json')))
    // 正版的清单只列 content / metadata / Thumbnails，不列警告桩
    expect(Object.keys(manifest['file-entries']).sort()).toEqual(['content.json', 'metadata.json'])
    expect([...opened.raw.keys()].sort()).toEqual(['content.json', 'content.xml', 'manifest.json', 'metadata.json'])
  })

  it('警告桩与正版文件里的成员逐字节一致（中心主题.xmind，XMind Vana 24.01.13311）', async () => {
    const stub = openXmind(createXmind([])).raw.get('content.xml')!
    expect(stub.length).toBe(4309)
    expect(await sha256Hex(stub)).toBe('6a19bfb96fd23412a5de9157b3abefce5f9a76ac2be81ad47d44b8fa164da2fc')
  })

  it('保存必写 metadata.json：缺 → 补种；版本已是正版口径 → 成员字节原样；旧口径 → 只补版本、其余键保留；坏掉 → 换种子', () => {
    const enc = (t: string) => new TextEncoder().encode(t)
    // 缺（此前的新建文档就是这个形态：只有 content + manifest）
    const seeded = openXmind(saveXmind({ sheets: [sheet], raw: openXmind(pack([sheet], { 'manifest.json': enc('{"file-entries":{"content.json":{}}}') })).raw }))
    expect(JSON.parse(dec(seeded.raw.get('metadata.json')))).toEqual({ dataStructureVersion: '2', creator: { name: 'chaMind' }, layoutEngineVersion: '3' })
    expect(JSON.parse(dec(seeded.raw.get('manifest.json')))['file-entries']['metadata.json']).toEqual({})
    // 正版写出的（1 空格缩进、creator 带版本号）：原样写回，不再混进 timestamp 之类的键
    const official = openXmind(pack([sheet], { 'metadata.json': enc(OFFICIAL_META) }))
    const kept = openXmind(saveXmind({ sheets: official.sheets, raw: official.raw }))
    expect(dec(kept.raw.get('metadata.json'))).toBe(OFFICIAL_META)
    // 旧口径 / 缺键：只补版本
    const old = openXmind(pack([sheet], { 'metadata.json': enc('{"dataStructureVersion":"1","activeSheetId":"x"}') }))
    expect(JSON.parse(dec(openXmind(saveXmind({ sheets: old.sheets, raw: old.raw })).raw.get('metadata.json')))).toEqual({ dataStructureVersion: '2', activeSheetId: 'x', layoutEngineVersion: '3' })
    // 坏掉的 JSON
    const broken = openXmind(pack([sheet], { 'metadata.json': enc('{oops') }))
    expect(JSON.parse(dec(openXmind(saveXmind({ sheets: broken.sheets, raw: broken.raw })).raw.get('metadata.json')))).toEqual({ dataStructureVersion: '2', creator: { name: 'chaMind' }, layoutEngineVersion: '3' })
  })

  it('警告桩：归档里没有 → 补上；已有 → 原样保留；清单始终不列它', () => {
    const enc = (t: string) => new TextEncoder().encode(t)
    const bare = openXmind(pack([sheet], { 'manifest.json': enc('{}') }))
    expect(bare.raw.has('content.xml')).toBe(false)
    const gained = openXmind(saveXmind({ sheets: bare.sheets, raw: bare.raw }))
    expect(gained.raw.has('content.xml')).toBe(true)
    expect(JSON.parse(dec(gained.raw.get('manifest.json')))['file-entries']['content.xml']).toBeUndefined()
    const foreign = openXmind(pack([sheet], { 'content.xml': enc('<xmap-content>别的工具写的桩</xmap-content>') }))
    expect(dec(openXmind(saveXmind({ sheets: foreign.sheets, raw: foreign.raw })).raw.get('content.xml'))).toBe('<xmap-content>别的工具写的桩</xmap-content>')
  })

  it('open parses sheets and keeps raw members', () => {
    const bytes = zipSyncShim()
    const opened = openXmind(bytes)
    expect(opened.sheets).toHaveLength(1)
    expect(opened.sheets[0]!.rootTopic.title).toBe('根')
    expect(opened.raw.has('content.json')).toBe(true)
    expect(opened.raw.has('manifest.json')).toBe(true)
  })

  it('round trip preserves non-owned member bytes sha-equal', () => {
    const bytes = zipSyncShim()
    const opened = openXmind(bytes)
    const saved = saveXmind({ sheets: opened.sheets, raw: opened.raw })
    const again = openXmind(saved)
    // every non-owned member identical after inflate
    for (const [name, data] of opened.raw) {
      if (['content.json', 'manifest.json', 'metadata.json'].includes(name)) continue
      expect(again.raw.get(name)).toEqual(data)
    }
    // business fields survive
    expect(again.sheets[0]!.theme).toEqual({ gibberish: true, map: { 'svg:fill': '#F4F5F7' } })
    expect(again.sheets[0]!.relationships?.[0]?.title).toBe('相关')
    expect(again.sheets[0]!.rootTopic.summaries?.[0]?.range).toBe('(0,1)')
  })

  it('content.json round-trips through save (business data intact)', () => {
    const bytes = zipSyncShim()
    const opened = openXmind(bytes)
    const saved = saveXmind({ sheets: opened.sheets, raw: opened.raw })
    const again = openXmind(saved)
    expect(again.sheets).toEqual(opened.sheets)
  })

  it('rejects non-zip archives', () => {
    expect(() => openXmind(new TextEncoder().encode('plain text'))).toThrow(ArchiveError)
  })

  it('rejects encrypted archives (encryption.json) with a dedicated error, even when content.json is present', () => {
    // 正版「设置密码」归档同样带着 content.json 成员，但内容是密文——必须在解析前拒收
    const bytes = zipSyncShim()
    const withEncryption = (() => {
      // 重打一个带 encryption.json 的包：直接借 createXmind 的产物再拼成员
      const entries = unzipSync(bytes) as Record<string, Uint8Array>
      entries['encryption.json'] = new TextEncoder().encode('{"cipher":"aes"}')
      return zipSync(entries)
    })()
    expect(() => openXmind(withEncryption)).toThrowError(expect.objectContaining({ name: 'EncryptedXmindError' }))
  })

  it('content.json wins over the legacy content.xml warning stub when both exist', () => {
    // 正版新档案里的 content.xml 只是给 XMind 8 的报错桩：两者并存时必须按 content.json 打开
    const entries = unzipSync(zipSyncShim()) as Record<string, Uint8Array>
    entries['content.xml'] = new TextEncoder().encode('<?xml version="1.0"?><xmap-content>stub</xmap-content>')
    const opened = openXmind(zipSync(entries))
    expect(opened.sheets[0]!.rootTopic.title).toBe('根')
  })

  it('rejects legacy content.xml archives with a dedicated error', () => {
    // a real XMind 8 archive: content.xml present, no content.json
    const legacyZip = zipSync(
      { 'content.xml': new TextEncoder().encode('<content/>'), 'manifest.xml': new TextEncoder().encode('<manifest/>') },
      { level: 6 },
    )
    expect(() => openXmind(legacyZip)).toThrow(LegacyXmindError)
  })
})

describe('.xmind archive · attachments', () => {
  it('registers every resource member in manifest file-entries (images reference them by xap: path)', () => {
    const sheet: XMindSheet = { id: 'sheet-1', class: 'sheet', title: '图', rootTopic: { id: 'root-1', class: 'topic', title: '根', image: { src: 'xap:resources/abc', width: 200, height: 120 } } }
    const bytes = createXmind([sheet])
    const opened = openXmind(bytes)
    const raw = new Map(opened.raw)
    raw.set('resources/abc', new Uint8Array([137, 80, 78, 71]))
    // 一份已带描述的条目：应原样保留，只补缺的
    const manifest = JSON.parse(new TextDecoder().decode(raw.get('manifest.json'))) as { 'file-entries': Record<string, unknown> }
    manifest['file-entries']['Thumbnails/thumbnail.png'] = { 'media-type': 'image/png' }
    raw.set('Thumbnails/thumbnail.png', new Uint8Array([1, 2, 3]))
    raw.set('manifest.json', new TextEncoder().encode(JSON.stringify(manifest)))
    const saved = saveXmind({ sheets: opened.sheets, raw })
    const again = openXmind(saved)
    const entries = (JSON.parse(new TextDecoder().decode(again.raw.get('manifest.json'))) as { 'file-entries': Record<string, unknown> })['file-entries']
    expect(entries['resources/abc']).toEqual({})
    expect(entries['Thumbnails/thumbnail.png']).toEqual({ 'media-type': 'image/png' })
    expect(again.raw.get('resources/abc')).toEqual(new Uint8Array([137, 80, 78, 71]))
    expect(again.sheets[0]!.rootTopic.image?.src).toBe('xap:resources/abc')
  })
})
