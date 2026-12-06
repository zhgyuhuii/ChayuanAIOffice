// src/renderer/chamind/ai/transport.ts
// 收割 14.md：chaMind AI 传输——与 docs/sheets 同构的 IPC transport，
// 走 window.chamindApi 的 ai:* 面（主进程 registerSharedAiIpc 注册）。
import { createIpcTransport, type AgentTransport } from '@chaoffice/agent-core'
import type { AiModelSelection } from '@chaoffice/ai-provider'
import { t } from '../../i18n/locale'

export function createChamindTransport(getSelection: () => AiModelSelection): AgentTransport {
  return createIpcTransport<AiModelSelection>({
    onStream: (listener) => window.chamindApi.onAiChunk(listener as never),
    start: (request) => window.chamindApi.aiStream(request) as Promise<unknown>,
    cancel: (requestId) => void window.chamindApi.aiStreamCancel(requestId),
    getSettings: getSelection,
    // 与 html 同构件同口径：错误文案走词典（ai shard 23 语齐）
    unknownErrorText: () => t('aiUnknownError'),
    timeoutErrorText: () => t('aiTimeoutError'),
    creditsErrorText: () => t('aiCreditsExhausted'),
    networkErrorText: () => t('aiNetworkError'),
    overloadedErrorText: () => t('aiOverloadedError'),
    regionErrorText: () => t('aiRegionError'),
  })
}
