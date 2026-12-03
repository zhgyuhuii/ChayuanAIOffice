// LOCAL(2026-12-03, base apps/html preload): chaMind bridge — window.chamindApi,
// binary .xmind channels, no AI/attachment/preview surface.
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Lang } from '@chaoffice/i18n'
import { installDropOpenBridge } from '@chaoffice/electron-utils/drop-open'
import { CHAMIND_CHANNELS } from '../shared/ipc'
import type {
  AutoSaveDefault,
  ChamindApi,
  ExportKind,
  SaveMode,
  UiTheme,
} from '../shared/ipc'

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
}

contextBridge.exposeInMainWorld('chamindApi', api)

// open documents dragged from the OS onto this tab as a new shell tab
installDropOpenBridge()
