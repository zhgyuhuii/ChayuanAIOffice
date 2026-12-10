import { DEFAULT_AI_PANEL_PREFS, normalizeAiPanelPrefs } from '@chaoffice/ui/ai-panel-prefs'
import { ipcMain, shell } from 'electron'
import { abortOnDestroyed } from '@chaoffice/electron-utils'
import {
  defaultAiSettings,
  sanitizeAiSettings,
  streamForProvider,
  type AiStreamChunk,
} from '@chaoffice/ai-provider'
// adapted: 上游 gsk 登录态 API 本地改名/换架构（chaoffice-auth 单键模型，
// noteGskCallFailure 的失败记账本地无对应物，以 reloadChaofficeAuth 失效缓存代之）
import {
  chaofficeApiKey,
  ensureChaofficeLogin,
  loadChaofficeAuth,
  reloadChaofficeAuth,
  setChaOfficeLoginOpener,
} from '@chaoffice/ai-search'
import { z } from 'zod'
import { AI_CHANNELS as ai } from '../shared/api'

const turn = z.object({
  requestId: z.string().uuid(),
  system: z.string().max(4000),
  messages: z.tuple([z.object({ role: z.literal('user'), text: z.string().max(32000) })]),
})

/** Standalone dev has no shell AI handlers. It uses the same Genspark login and default model. */
export function registerStandaloneAi(): void {
  const active = new Map<string, AbortController>()
  const openLogin = (url: string) => {
    void shell.openExternal(url)
  }
  setChaOfficeLoginOpener(openLogin)
  let settings = defaultAiSettings()
  let panelPrefs = DEFAULT_AI_PANEL_PREFS
  ipcMain.handle(ai.settings, () => settings)
  ipcMain.handle(ai.setSettings, ({ sender, senderFrame }, value: unknown) => {
    if (senderFrame !== sender.mainFrame) return
    const next = sanitizeAiSettings(value)
    if (next?.provider !== 'chaoffice') return
    settings = {
      ...settings,
      providers: { ...settings.providers, chaoffice: next.providers.chaoffice },
    }
    sender.send(ai.settingsChanged)
  })
  ipcMain.handle(ai.panelPrefs, () => panelPrefs)
  ipcMain.handle(ai.setPanelPrefs, ({ sender, senderFrame }, patch: { side?: unknown }) => {
    if (senderFrame !== sender.mainFrame) return panelPrefs
    panelPrefs = normalizeAiPanelPrefs({ ...panelPrefs, side: patch?.side })
    sender.send(ai.panelPrefsChanged, panelPrefs)
    return panelPrefs
  })
  ipcMain.handle(ai.status, () => ({ loggedIn: !!loadChaofficeAuth() }))
  ipcMain.handle(ai.login, ({ sender, senderFrame }) => {
    if (senderFrame === sender.mainFrame) ensureChaofficeLogin(openLogin)
  })
  ipcMain.handle(ai.cancel, ({ sender }, id: unknown) => {
    if (typeof id === 'string') active.get(`${sender.id}:${id}`)?.abort()
  })
  ipcMain.handle(ai.stream, async ({ sender, senderFrame }, input: unknown) => {
    if (senderFrame !== sender.mainFrame) throw new Error('Invalid whiteboard AI frame.')
    const { requestId, system, messages } = turn.parse(input)
    const key = `${sender.id}:${requestId}`
    const send = (chunk: Omit<AiStreamChunk, 'requestId'>) => {
      if (!sender.isDestroyed()) sender.send(ai.chunk, { requestId, ...chunk })
    }
    const apiKey = chaofficeApiKey()
    if (!apiKey) {
      send({ type: 'error', error: 'Sign in to Genspark first.' })
      return
    }
    const controller = new AbortController()
    active.set(key, controller)
    const unwatch = abortOnDestroyed(sender, controller)
    try {
      const { providers } = settings
      let stopReason: string | undefined
      let lastPing = 0
      await streamForProvider(
        'chaoffice',
        { ...providers.chaoffice, apiKey },
        system,
        messages,
        [],
        4096,
        {
          signal: controller.signal,
          onDelta: (text) => send({ type: 'delta', text }),
          onToolCall: () => {},
          onStopReason: (reason) => {
            stopReason = reason
          },
          onActivity: () => {
            if (Date.now() - lastPing < 5000) return
            lastPing = Date.now()
            send({ type: 'ping' })
          },
        },
      )
      send({ type: 'done', stopReason })
    } catch (error) {
      if (controller.signal.aborted) send({ type: 'done' })
      else {
        reloadChaofficeAuth()
        send({ type: 'error', error: error instanceof Error ? error.message : String(error) })
      }
    } finally {
      unwatch()
      active.delete(key)
    }
  })
}
