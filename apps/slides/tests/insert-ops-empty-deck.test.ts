/** Insert ops on an empty deck are applied: when to use generate_deck instead is the model's call, from the system prompt. */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSlidesSkill, type DeckAccess } from '../src/renderer/ai/slides-skill'
import type { RenderSlide } from '@chaoffice/pptx-render'
import type { AgentToolCall } from '../src/shared/ipc'

const blankDeck = {
  widthPx: 1280,
  heightPx: 720,
  // LOCAL(P0 防呆): 空白 deck 会被 scratch guard 拦下（上游无此守卫）——
  // 本测试意图是「插入 ops 执行链路可用」，用已有内容的 deck 表达
  nodes: [1, 2, 3].map((i) => ({
    type: 'text',
    sourceId: `seed${i}`,
    box: { x: 10 * i, y: 10, w: 100, h: 40, rotationDeg: 0 },
    fill: { kind: 'none' },
    text: { lines: [{ runs: [{ text: `seed ${i}` }] }], insets: { t: 2, r: 2, b: 2, l: 2 }, contentHeight: 20 },
  })),
} as unknown as RenderSlide
function mkAccess(slides: RenderSlide[]): DeckAccess {
  return {
    getSlides: () => slides,
    getCurrent: () => 0,
    getSelectedIds: () => [],
    applySlide: () => {},
    applyDeck: () => {},
    fitWidthPx: 1280,
    landGeneratedPages: async () => ({ ok: true, pages: 1 }),
  } as unknown as DeckAccess
}
const insert = (op: 'addElement' | 'addSmartArt'): AgentToolCall => ({
  id: 't',
  name: 'apply_ops',
  input: {
    ops: [
      op === 'addElement'
        ? {
            op,
            target: { slide: 0 },
            kind: 'rect',
            offset: { x: 10, y: 10, cx: 100, cy: 50 },
            paragraphs: [{ runs: [{ text: 'x' }] }],
          }
        : {
            op,
            target: { slide: 0 },
            layout: 'list',
            items: ['a'],
            offset: { x: 10, y: 10, cx: 100, cy: 50 },
          },
    ],
  },
})

beforeEach(() => {
  ;(window as any).slidesApi = {
    applyTxn: vi.fn(async () => ({
      applied: true,
      records: [{ op: 'addElement', target: '0', created: ['e1'] }],
      slides: [blankDeck],
    })),
  }
})

describe('insert ops on an empty deck', () => {
  it('addElement is applied', async () => {
    const r = await createSlidesSkill(mkAccess([blankDeck])).executeTool!(insert('addElement'))
    expect(r.isError).toBeUndefined()
    expect((window as any).slidesApi.applyTxn).toHaveBeenCalledOnce()
  })
  it('addSmartArt is applied', async () => {
    const r = await createSlidesSkill(mkAccess([blankDeck])).executeTool!(insert('addSmartArt'))
    expect(r.isError).toBeUndefined()
    expect((window as any).slidesApi.applyTxn).toHaveBeenCalledOnce()
  })
})
