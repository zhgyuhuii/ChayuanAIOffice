import { describe, expect, it } from 'vitest'
import { isOpenAiChatModel, liveModelList } from '../src/live-models'

// genspark-ai/genoffice#3038: the OpenAI picker adds the chat models the key can reach
describe('liveModelList', () => {
  const shipped = ['gpt-6.1-terra', 'gpt-6.2-sol']

  it('keeps the shipped OpenAI list first and adds only the other chat models', () => {
    const live = [
      'text-embedding-3-large',
      'gpt-6.3-sol',
      'gpt-6.2-sol',
      'gpt-4o-mini-tts',
      'gpt-4o-transcribe',
      'whisper-1',
      'gpt-realtime',
      'gpt-audio',
      'gpt-image-2.6-flare',
      'dall-e-3',
      'omni-moderation-latest',
      'gpt-5-search-api',
      'o4-mini-deep-research',
      'gpt-3.5-turbo-instruct',
      'sora-2',
      'babbage-002',
      'o5-mini',
      'chatgpt-6-latest',
      'gpt-6.3-sol',
    ]
    expect(liveModelList('openai', shipped, live)).toEqual({
      models: ['gpt-6.1-terra', 'gpt-6.2-sol', 'chatgpt-6-latest', 'gpt-6.3-sol', 'o5-mini'],
      keepsShipped: true,
    })
  })

  it('keeps every shipped OpenAI model even when the key does not list it', () => {
    expect(liveModelList('openai', shipped, ['gpt-6.3-sol']).models).toEqual([
      'gpt-6.1-terra',
      'gpt-6.2-sol',
      'gpt-6.3-sol',
    ])
  })

  it('leaves other providers to the live list, as before', () => {
    expect(liveModelList('openrouter', ['openrouter/auto'], ['a/b', 'c/d'])).toEqual({
      models: ['a/b', 'c/d'],
      keepsShipped: false,
    })
  })

  // local V2 policy ships no provider model catalog (providers.test.ts
  // hygiene): the chat filter reaches discovery by providerId instead, so the
  // shipped-list assertion is replaced by direct classifier coverage
  it('classifies every id a real OpenAI key lists as chat or not', () => {
    const chat = ['gpt-6.1-terra', 'gpt-5.5', 'o5-mini', 'chatgpt-6-latest', 'gpt-4o']
    const notChat = [
      'text-embedding-3-large',
      'gpt-4o-mini-tts',
      'gpt-4o-transcribe',
      'whisper-1',
      'gpt-realtime',
      'gpt-audio',
      'gpt-image-2.6-flare',
      'dall-e-3',
      'omni-moderation-latest',
      'gpt-5-search-api',
      'o4-mini-deep-research',
      'gpt-3.5-turbo-instruct',
      'sora-2',
      'babbage-002',
    ]
    for (const id of chat) expect(isOpenAiChatModel(id), id).toBe(true)
    for (const id of notChat) expect(isOpenAiChatModel(id), id).toBe(false)
  })
})
