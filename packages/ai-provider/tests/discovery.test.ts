import { afterEach, describe, expect, it, vi } from 'vitest'
import { discoverModels } from '../src/discovery'

afterEach(() => {
  vi.unstubAllGlobals()
})

function blockPage(): Response {
  return new Response('<!doctype html><title>Attention Required! | Cloudflare</title>', {
    status: 403,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
}

describe('discoverModels', () => {
  it('answers an ollama-like target from /api/tags when the engine serves it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ models: [{ name: 'llama3:8b' }] }), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )
    const found = await discoverModels({
      protocol: 'openai-completions',
      baseUrl: 'http://127.0.0.1:11434',
      apiKey: '',
      ollamaLike: true,
    })
    expect(found).toEqual([{ id: 'llama3:8b' }])
  })

  it('falls back to the OpenAI-style /v1/models when /api/tags is blocked at the edge', async () => {
    // remote gateways lumped into ollama-like vendors serve only OpenAI paths;
    // their WAF answers unknown paths with a 403 HTML block page
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/api/tags')) return blockPage()
      return new Response(JSON.stringify({ data: [{ id: 'agnes-2.5-pro' }] }), {
        headers: { 'content-type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const found = await discoverModels({
      protocol: 'openai-completions',
      baseUrl: 'https://gw.example.cn/v1',
      apiKey: 'sk-x',
      ollamaLike: true,
    })
    expect(found).toEqual([{ id: 'agnes-2.5-pro' }])
    const urls = fetchMock.mock.calls.map((c) => c[0] as string)
    expect(urls[0]).toContain('/api/tags')
    expect(urls.at(-1)).toBe('https://gw.example.cn/v1/models')
  })

  it("providerId 'openai' filters the answer to chat models; gateways keep the full list", async () => {
    // the real OpenAI /v1/models lists embeddings/speech/realtime/image ids
    // next to the chat ones (genspark-ai/genoffice#3038); only chat ids belong
    // in the checklist. A gateway under the same wire protocol never sets
    // providerId, so its non-gpt ids stay untouched.
    const ALL = {
      data: [
        { id: 'text-embedding-3-large' },
        { id: 'gpt-5.4' },
        { id: 'whisper-1' },
        { id: 'gpt-image-2.6-flare' },
        { id: 'o5-mini' },
        { id: 'babbage-002' },
      ],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        () =>
          new Response(JSON.stringify(ALL), { headers: { 'content-type': 'application/json' } }),
      ),
    )
    const openai = await discoverModels({
      protocol: 'openai-completions',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-x',
      providerId: 'openai',
    })
    expect(openai.map((m) => m.id)).toEqual(['gpt-5.4', 'o5-mini'])

    const gateway = await discoverModels({
      protocol: 'openai-completions',
      baseUrl: 'https://gw.example.com/v1',
      apiKey: 'sk-x',
    })
    expect(gateway.map((m) => m.id)).toEqual([
      'babbage-002',
      'gpt-5.4',
      'gpt-image-2.6-flare',
      'o5-mini',
      'text-embedding-3-large',
      'whisper-1',
    ])
  })

  it("providerId 'openai' with no recognizable chat id keeps the full list", async () => {
    // defensive corner: a mislabeled vendor pointing at a gateway must not
    // surface an empty checklist
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: [{ id: 'agnes-2.5-pro' }] }), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )
    const found = await discoverModels({
      protocol: 'openai-completions',
      baseUrl: 'https://gw.example.com/v1',
      apiKey: 'sk-x',
      providerId: 'openai',
    })
    expect(found.map((m) => m.id)).toEqual(['agnes-2.5-pro'])
  })

  it('fails when both the tags probe and the OpenAI-style list fail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(blockPage())),
    )
    await expect(
      discoverModels({
        protocol: 'openai-completions',
        baseUrl: 'https://gw.example.cn/v1',
        apiKey: 'sk-x',
        ollamaLike: true,
      }),
    ).rejects.toThrow('HTTP 403')
  })
})
