// LOCAL(2026-12-03, base apps/html preload): chaMind bridge — window.chamindApi,
// binary .xmind channels + the ai:* surface (LOCAL 2026-12-04: 与 html 同构的
// 模型设置/本地模型工具/联网搜索/面板偏好桥), no attachment/preview surface.
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Lang } from '@chaoffice/i18n'
import { installDropOpenBridge } from '@chaoffice/electron-utils/drop-open'
import { CHAMIND_CHANNELS } from '../shared/ipc'
import type { AiPanelPrefs } from '@chaoffice/ui/ai-panel-prefs'
import type {
  AiModelSelection,
  AiSettingsV2,
  AutoSaveDefault,
  ChamindApi,
  DiscoveryTarget,
  ExportKind,
  SaveMode,
  UiTheme,
} from '../shared/ipc'
import type { AiStreamWireRequest } from '@chaoffice/ai-host'
import type { AiStreamChunk } from '@chaoffice/ai-provider'

const api: ChamindApi = {
  consumePending: () => ipcRenderer.invoke(CHAMIND_CHANNELS.consumePending),
  openDialog: () => ipcRenderer.invoke(CHAMIND_CHANNELS.openDialog),
  readFile: (path) => ipcRenderer.invoke(CHAMIND_CHANNELS.readFile, path),
  save: (request) => ipcRenderer.invoke(CHAMIND_CHANNELS.save, request),
  setDirty: (dirty) => ipcRenderer.send(CHAMIND_CHANNELS.dirtyChanged, dirty),
  onSaveRequest: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, mode: SaveMode) => handler(mode)
    ipcRenderer.on(CHAMIND_CHANNELS.saveRequest, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.saveRequest, listener)
  },
  sendSaveRequestAck: (ok) => ipcRenderer.send(CHAMIND_CHANNELS.saveRequestAck, ok),
  onReadTextRequest: (handler) => {
    const listener = () => handler()
    ipcRenderer.on(CHAMIND_CHANNELS.readTextRequest, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.readTextRequest, listener)
  },
  sendReadTextResult: (result) => ipcRenderer.send(CHAMIND_CHANNELS.readTextResult, result),
  onCloseSaveRequest: (handler) => {
    const listener = () => handler()
    ipcRenderer.on(CHAMIND_CHANNELS.closeSaveRequest, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.closeSaveRequest, listener)
  },
  sendCloseSaveResult: (ok) => ipcRenderer.send(CHAMIND_CHANNELS.closeSaveResult, ok),
  onFileRenamed: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, newPath: string) => handler(newPath)
    ipcRenderer.on(CHAMIND_CHANNELS.fileRenamed, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.fileRenamed, listener)
  },
  onFileChangedOnDisk: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, path: string) => handler(path)
    ipcRenderer.on(CHAMIND_CHANNELS.fileChangedOnDisk, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.fileChangedOnDisk, listener)
  },
  ackFileChangedOnDisk: () => ipcRenderer.send(CHAMIND_CHANNELS.ackFileChangedOnDisk),
  setProvisionalTitle: (title) => ipcRenderer.send(CHAMIND_CHANNELS.provisionalTitle, title),
  onExportRequest: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, kind: ExportKind) => handler(kind)
    ipcRenderer.on(CHAMIND_CHANNELS.exportRequest, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.exportRequest, listener)
  },
  exportAs: (request) => ipcRenderer.invoke(CHAMIND_CHANNELS.exportAs, request),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  getLanguage: () => ipcRenderer.invoke(CHAMIND_CHANNELS.getLanguage),
  onLanguageChanged: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, lang: Lang) => handler(lang)
    ipcRenderer.on(CHAMIND_CHANNELS.languageChanged, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.languageChanged, listener)
  },
  getTheme: () =>
    ipcRenderer
      .invoke(CHAMIND_CHANNELS.getTheme)
      .catch(() => {
        const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
        return (dark ? 'dark' : 'light') as UiTheme
      }),
  onThemeChanged: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, theme: UiTheme) => handler(theme)
    ipcRenderer.on(CHAMIND_CHANNELS.themeChanged, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.themeChanged, listener)
  },
  getAutoSaveDefault: () =>
    ipcRenderer.invoke(CHAMIND_CHANNELS.getAutoSaveDefault).catch(() => ({ on: false, updatedAt: 0 })),
  onAutoSaveDefaultChanged: (handler) => {
    const listener = (_e: Electron.IpcRendererEvent, value: AutoSaveDefault) => handler(value)
    ipcRenderer.on(CHAMIND_CHANNELS.autoSaveDefaultChanged, listener)
    return () => ipcRenderer.removeListener(CHAMIND_CHANNELS.autoSaveDefaultChanged, listener)
  },
  onChromePressed: (handler) => {
    const listener = () => handler()
    ipcRenderer.on('app:chrome-pressed', listener)
    return () => ipcRenderer.removeListener('app:chrome-pressed', listener)
  },
  // ---- AI chat surface（收割 14.md：ai:* 通道由主进程 registerSharedAiIpc 注册） ----
  getAiSettings: () => ipcRenderer.invoke('ai:get-settings'),
  setAiSettings: (view: AiSettingsV2) => ipcRenderer.invoke('ai:set-settings', view),
  setAiCurrentModel: (selection: AiModelSelection) => ipcRenderer.invoke('ai:set-current-model', selection),
  aiDiscoverModels: (target: DiscoveryTarget) => ipcRenderer.invoke('ai:discover-models', target),
  aiStream: (request: AiStreamWireRequest) => ipcRenderer.invoke('ai:stream', request),
  aiStreamCancel: (requestId: string) => ipcRenderer.invoke('ai:stream-cancel', requestId),
  onAiChunk: (handler: (chunk: AiStreamChunk) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, chunk: AiStreamChunk) => handler(chunk)
    ipcRenderer.on('ai:stream-chunk', listener)
    return () => ipcRenderer.removeListener('ai:stream-chunk', listener)
  },
  onAiSettingsChanged: (handler) => {
    const listener = () => handler()
    ipcRenderer.on('ai:settings-changed', listener)
    return () => ipcRenderer.removeListener('ai:settings-changed', listener)
  },
  aiChaOfficeStatus: (withEmail?: boolean) => ipcRenderer.invoke('ai:chaoffice-status', withEmail),
  aiChaOfficeLogin: () => ipcRenderer.invoke('ai:chaoffice-login'),
  // 模型设置页「本地与自建」：通道由 ai-host registerSharedAiIpc 注册（独立窗同）
  aiLocalToolStatus: (vendorId) => ipcRenderer.invoke('ai:local-tool-status', vendorId),
  aiLocalToolInstall: (vendorId, onLine) => {
    if (!onLine) return ipcRenderer.invoke('ai:local-tool-install', vendorId)
    const ch = (_e: Electron.IpcRendererEvent, vid: string, line: string) => {
      if (vid === vendorId) onLine(line)
    }
    ipcRenderer.on('ai:local-tool-progress', ch)
    return ipcRenderer.invoke('ai:local-tool-install', vendorId).finally(() =>
      ipcRenderer.removeListener('ai:local-tool-progress', ch),
    )
  },
  aiLocalToolStart: (vendorId) => ipcRenderer.invoke('ai:local-tool-start', vendorId),
  webSearch: (query, maxResults) => ipcRenderer.invoke('ai:web-search', query, maxResults),
  // AI 面板偏好走 shell 的 app:* 通道；独立窗无此处理器，调用方以 ?.()/catch 容错
  onDockedState: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, docked: boolean): void => handler(docked)
    ipcRenderer.on('app:docked-state', listener)
    return () => ipcRenderer.removeListener('app:docked-state', listener)
  },
  getAiPanelPrefs: () => ipcRenderer.invoke('app:get-ai-panel-prefs'),
  onAiPanelPrefsChanged: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, prefs: AiPanelPrefs) => handler(prefs)
    ipcRenderer.on('app:ai-panel-prefs-changed', listener)
    return () => ipcRenderer.removeListener('app:ai-panel-prefs-changed', listener)
  },
}

contextBridge.exposeInMainWorld('chamindApi', api)

// open documents dragged from the OS onto this tab as a new shell tab
installDropOpenBridge()
