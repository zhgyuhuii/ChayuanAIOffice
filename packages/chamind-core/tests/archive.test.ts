import { describe, expect, it } from 'vitest'
import { zipSync } from 'fflate'
import { createXmind, openXmind, saveXmind, ArchiveError, LegacyXmindError } from '../src/xmind/archive'
import type { XMindSheet } from '../src/types'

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

  it('rejects legacy content.xml archives with a dedicated error', () => {
    // a real XMind 8 archive: content.xml present, no content.json
    const legacyZip = zipSync(
      { 'content.xml': new TextEncoder().encode('<content/>'), 'manifest.xml': new TextEncoder().encode('<manifest/>') },
      { level: 6 },
    )
    expect(() => openXmind(legacyZip)).toThrow(LegacyXmindError)
  })
})
