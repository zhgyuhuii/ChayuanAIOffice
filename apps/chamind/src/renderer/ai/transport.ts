// src/renderer/ai/transport.ts
// LOCAL(2026-12-04, base apps/html ai/transport.ts): 与 docs/sheets/html 同构的 IPC
// transport，走 window.chamindApi 的 ai:* 面（主进程 registerSharedAiIpc 注册）。
import { createIpcTransport, type AgentTransport, type IpcTransportOptions } from '@chaoffice/agent-core'
import type { AiModelSelection } from '@chaoffice/ai-provider'
import { t } from '../i18n/locale'

type ScriptedModel = Pick<IpcTransportOptions<AiModelSelection>, 'onStream' | 'start' | 'cancel'>

/** The shared IPC transport; the stream request carries only the model selection. */
export function createChamindTransport(getSelection: () => AiModelSelection): AgentTransport {
  // dev/verify aid (CDP): a scripted stand-in shaped like the IPC options replaces the ai:* stream,
  // so the tool loop can be driven without a live model endpoint
  const scripted = (window as unknown as { __chamindScriptedModel?: ScriptedModel }).__chamindScriptedModel
  return createIpcTransport<AiModelSelection>({
    onStream: (listener) =>
      scripted ? scripted.onStream(listener as never) : window.chamindApi.onAiChunk(listener as never),
    start: (request) =>
      scripted ? scripted.start(request as never) : (window.chamindApi.aiStream(request as never) as Promise<unknown>),
    cancel: (requestId) => (scripted ? scripted.cancel(requestId) : void window.chamindApi.aiStreamCancel(requestId)),
    getSettings: getSelection,
    unknownErrorText: () => t('aiUnknownError'),
    timeoutErrorText: () => t('aiTimeoutError'),
    creditsErrorText: () => t('aiCreditsExhausted'),
    networkErrorText: () => t('aiNetworkError'),
    overloadedErrorText: () => t('aiOverloadedError'),
    regionErrorText: () => t('aiRegionError'),
  })
}
