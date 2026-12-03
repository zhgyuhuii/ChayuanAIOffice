// LOCAL(2026-12-03, base apps/html html-main.ts): chaMind main process — cloned
// shell contract (open/save/dirty/close/rename/watch), payload switched to
// .xmind binary; preview/present/docx/pdf/attachment surfaces dropped.

import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  BrowserWindow,
  WebContentsView,
  app,
  dialog,
  ipcMain,
  shell,
} from 'electron'
import type { WebContents } from 'electron'
import {
  configuredDefaultSaveDir,
  contextMenuLabels,
  installContextMenu,
  installNavigationGuard,
  safeExternalUrl,
  showSaveDialogWithMemory,
  rendererUrl,
  type RendererHost,
} from '@chaoffice/electron-utils'
import { createI18n, defineStrings, getUiLang } from '@chaoffice/i18n'
import {
  createDocumentDiskWatcher,
  type DocumentDiskWatcher,
} from '@chaoffice/electron-utils/disk-watch'
import { atomicWriteFile } from './atomic-write'
import { CHAMIND_CHANNELS } from '../shared/ipc'
import type {
  ExportAsRequest,
  ExportKind,
  ExportResult,
  SaveMode,
  SaveXmindRequest,
  SaveXmindResult,
} from '../shared/ipc'

const dlgZh = {
  zh: {
    dlgSaveTitle: '保存思维导图',
    filterXmind: 'XMind 思维导图',
    filterSvg: '矢量图',
    filterMd: 'Markdown 大纲',
    filterPng: '图片',
    untitledFile: '未命名导图',
    closeUnsavedMsg: '此导图有未保存的更改。',
    closeUnsavedDetail: '关闭前是否保存？',
    btnSave: '保存',
    btnDontSave: '不保存',
    btnCancel: '取消',
    errConflict: '文件已被其他程序修改，请先重新打开再保存。',
    errUnreadable: '无法读取文件',
    errWrite: '写入失败',
    dlgExportTitle: '导出',
  },
} as const

const dlgEn = {
  en: {
    dlgSaveTitle: 'Save Mind Map',
    filterXmind: 'XMind Mind Maps',
    filterSvg: 'Vector Graphics',
    filterMd: 'Markdown Outline',
    filterPng: 'Images',
    untitledFile: 'Untitled Map',
    closeUnsavedMsg: 'This mind map has unsaved changes.',
    closeUnsavedDetail: 'Do you want to save them before closing?',
    btnSave: 'Save',
    btnDontSave: "Don't Save",
    btnCancel: 'Cancel',
    errConflict: 'The file was changed by another program; reopen it before saving.',
    errUnreadable: 'Cannot read file',
    errWrite: 'Write failed',
    dlgExportTitle: 'Export',
  },
} as const

const tDlg = createI18n(defineStrings({
  ...dlgZh,
  ...dlgEn,
  ja: dlgEn.en,
  ko: dlgEn.en,
  fr: dlgEn.en,
  de: dlgEn.en,
  es: dlgEn.en,
  th: dlgEn.en,
  id: dlgEn.en,
  ru: dlgEn.en,
  ar: dlgEn.en,
  pt: dlgEn.en,
  it: dlgEn.en,
  pl: dlgEn.en,
  cs: dlgEn.en,
  nl: dlgEn.en,
  ms: dlgEn.en,
  he: dlgEn.en,
  hi: dlgEn.en,
  vi: dlgEn.en,
  tr: dlgEn.en,
  hu: dlgEn.en,
  'zh-TW': dlgEn.en,
}))

type DlgKey = keyof typeof dlgZh.zh

const tm = (key: DlgKey, params?: Record<string, string | number>): string =>
  tDlg(getUiLang() === 'en' ? 'en' : 'zh', key, params)

// ---- runtime -------------------------------------------------------------

interface RuntimePaths {
  preloadPath: string
  rendererUrl?: string
  rendererFile?: string
  /** Shell router used to open exported files in a new ChaOffice tab. */
  openGeneratedPath?: (path: string) => boolean
}

let runtime: RuntimePaths = { preloadPath: '' }

export function configureChamindRuntime(paths: RuntimePaths): void {
  runtime = paths
}

// ---- per-view state ------------------------------------------------------

/** open path per view, queued at tab creation; kept until the view dies */
const openPathByWc = new Map<number, string>()
const savePathByWc = new Map<number, string>()
const allowedByWc = new Map<number, Set<string>>()
const dirtyByWc = new Map<number, boolean>()
const diskWatcherByWc = new Map<number, DocumentDiskWatcher>()
/** last-seen mtime of the open file (conflict detection) */
const stampByWc = new Map<number, number | undefined>()
const closeSaveWaiters = new Map<number, (ok: boolean) => void>()
const saveWaiters = new Map<number, (ok: boolean) => void>()
const readTextWaiters = new Map<
  number,
  (result: { text: string } | { error: string }) => void
>()

function fileStamp(path: string): number | undefined {
  try {
    return statSync(path).mtimeMs
  } catch {
    return undefined
  }
}

let ipcRegistered = false
function registerChamindIpc(): void {
  if (ipcRegistered) return
  ipcRegistered = true

  ipcMain.handle(CHAMIND_CHANNELS.consumePending, (e) => openPathByWc.get(e.sender.id) ?? null)

  ipcMain.handle(CHAMIND_CHANNELS.openDialog, async (e): Promise<string | null> => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const result = await dialog.showOpenDialog(win!, {
      title: tm('filterXmind'),
      filters: [{ name: tm('filterXmind'), extensions: ['xmind'] }],
      properties: ['openFile'],
    })
    if (result.canceled || result.filePaths.length === 0) return null
    const path = result.filePaths[0]!
    const allowed = allowedByWc.get(e.sender.id)
    allowed?.add(path)
    return path
  })

  ipcMain.handle(CHAMIND_CHANNELS.readFile, async (e, path: unknown): Promise<Uint8Array> => {
    if (typeof path !== 'string') throw new Error(tm('errUnreadable'))
    const allowed = allowedByWc.get(e.sender.id)
    if (!allowed?.has(path)) throw new Error(tm('errUnreadable'))
    const bytes = await readFile(path)
    stampByWc.set(e.sender.id, fileStamp(path))
    return bytes
  })

  ipcMain.handle(CHAMIND_CHANNELS.save, async (e, request: unknown): Promise<SaveXmindResult> => {
    const req = request as SaveXmindRequest
    const wcId = e.sender.id
    const bytes = Buffer.from(req.bytes ?? [])
    let target = savePathByWc.get(wcId)
    if (!target || req.mode === 'saveAs') {
      const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
      const defaultDir = configuredDefaultSaveDir(app)
      const defaultName = req.defaultName ?? req.suggestedName ?? `${tm('untitledFile')}.xmind`
      const result = await showSaveDialogWithMemory(dialog, win, {
        title: tm('dlgSaveTitle'),
        defaultPath: target ? basename(target) : join(defaultDir, defaultName),
        filters: [{ name: tm('filterXmind'), extensions: ['xmind'] }],
      })
      if (result.canceled || !result.filePath) return { ok: true, canceled: true }
      target = result.filePath
    } else {
      // conflict check: file changed on disk since we read/wrote it last
      const current = fileStamp(target)
      const seen = stampByWc.get(wcId)
      if (!req.overwrite && current !== undefined && seen !== undefined && current !== seen) {
        return { ok: false, error: tm('errConflict'), conflict: true }
      }
    }
    try {
      await atomicWriteFile(target, bytes)
    } catch {
      return { ok: false, error: tm('errWrite') }
    }
    savePathByWc.set(wcId, target)
    allowedByWc.get(wcId)?.add(target)
    stampByWc.set(wcId, fileStamp(target))
    diskWatcherByWc.get(wcId)?.dispose()
    const watcher = createDocumentDiskWatcher((path) => {
      if (!e.sender.isDestroyed()) e.sender.send(CHAMIND_CHANNELS.fileChangedOnDisk, path)
    })
    diskWatcherByWc.set(wcId, watcher)
    void watcher.watch(target)
    return { ok: true, path: target }
  })

  ipcMain.on(CHAMIND_CHANNELS.dirtyChanged, (e, dirty: unknown) => {
    dirtyByWc.set(e.sender.id, Boolean(dirty))
  })

  ipcMain.on(CHAMIND_CHANNELS.ackFileChangedOnDisk, (e) => {
    const path = savePathByWc.get(e.sender.id)
    stampByWc.set(e.sender.id, path ? fileStamp(path) : undefined)
  })

  ipcMain.on(CHAMIND_CHANNELS.provisionalTitle, (_e, title: unknown) => {
    if (typeof title !== 'string' || !title) return
    provisionalTitleHook?.(title)
  })

  ipcMain.on(CHAMIND_CHANNELS.saveRequestAck, (_e, ok: unknown) => {
    const wcId = _e.sender.id
    const waiter = saveWaiters.get(wcId)
    if (waiter) {
      saveWaiters.delete(wcId)
      waiter(Boolean(ok))
    }
  })

  ipcMain.on(CHAMIND_CHANNELS.closeSaveResult, (_e, ok: unknown) => {
    const wcId = _e.sender.id
    const waiter = closeSaveWaiters.get(wcId)
    if (waiter) {
      closeSaveWaiters.delete(wcId)
      waiter(Boolean(ok))
    }
  })

  ipcMain.on(CHAMIND_CHANNELS.readTextResult, (_e, result: unknown) => {
    const wcId = _e.sender.id
    const waiter = readTextWaiters.get(wcId)
    if (waiter) {
      readTextWaiters.delete(wcId)
      waiter(result as { text: string } | { error: string })
    }
  })

  ipcMain.handle(CHAMIND_CHANNELS.exportAs, async (e, request: unknown): Promise<ExportResult> => {
    const req = request as ExportAsRequest
    if (!req || !(req.bytes instanceof Uint8Array) || typeof req.suggestedName !== 'string') {
      return { ok: false, error: tm('errWrite') }
    }
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const filters =
      req.kind === 'svg'
        ? [{ name: tm('filterSvg'), extensions: ['svg'] }]
        : req.kind === 'md'
          ? [{ name: tm('filterMd'), extensions: ['md'] }]
          : [{ name: tm('filterPng'), extensions: ['png'] }]
    const result = await showSaveDialogWithMemory(dialog, win, {
      title: tm('dlgExportTitle'),
      defaultPath: join(configuredDefaultSaveDir(app), req.suggestedName),
      filters,
    })
    if (result.canceled || !result.filePath) return { ok: true, canceled: true }
    try {
      await atomicWriteFile(result.filePath, Buffer.from(req.bytes))
    } catch {
      return { ok: false, error: tm('errWrite') }
    }
    return { ok: true, path: result.filePath }
  })

  // app-wide prefs channels: shell owns theme/autosave; standalone registers
  // language itself the same way the html app does
  ipcMain.removeHandler(CHAMIND_CHANNELS.getLanguage)
  ipcMain.handle(CHAMIND_CHANNELS.getLanguage, () => getUiLang())
}

// ---- hooks (shell wires these) -------------------------------------------

let provisionalTitleHook: ((title: string) => void) | null = null
export function setChamindProvisionalTitleHook(hook: (title: string) => void): void {
  provisionalTitleHook = hook
}

export function chamindIsDirty(webContentsId: number): boolean {
  return dirtyByWc.get(webContentsId) ?? false
}

export function chamindFilePath(webContentsId: number): string | undefined {
  return savePathByWc.get(webContentsId)
}

export function chamindFileRenamed(contents: WebContents, oldPath: string, newPath: string): void {
  const wcId = contents.id
  if (savePathByWc.get(wcId) !== oldPath) return
  savePathByWc.set(wcId, newPath)
  allowedByWc.get(wcId)?.delete(oldPath)
  allowedByWc.get(wcId)?.add(newPath)
  openPathByWc.set(wcId, newPath)
  if (!contents.isDestroyed()) contents.send(CHAMIND_CHANNELS.fileRenamed, newPath)
}

/** Shell menu Save → renderer serializes; resolves once the renderer acks. */
export function requestChamindSave(contents: WebContents, mode: SaveMode): Promise<boolean> {
  return new Promise((resolve) => {
    const wcId = contents.id
    if (contents.isDestroyed()) return resolve(false)
    saveWaiters.set(wcId, resolve)
    contents.send(CHAMIND_CHANNELS.saveRequest, mode)
    setTimeout(() => {
      if (saveWaiters.get(wcId) === resolve) {
        saveWaiters.delete(wcId)
        resolve(false)
      }
    }, 30_000)
  })
}

/** MCP read of an open document (outline text, unsaved edits included). */
export function chamindReadText(contents: WebContents): Promise<{ text: string } | { error: string }> {
  return new Promise((resolve) => {
    const wcId = contents.id
    if (contents.isDestroyed()) return resolve({ error: 'view destroyed' })
    readTextWaiters.set(wcId, resolve)
    contents.send(CHAMIND_CHANNELS.readTextRequest)
    setTimeout(() => {
      if (readTextWaiters.get(wcId) === resolve) {
        readTextWaiters.delete(wcId)
        resolve({ error: 'read timed out' })
      }
    }, 15_000)
  })
}

/** Close flow: dirty → ask main → renderer saves → ok when safe to close. */
export async function requestChamindClose(contents: WebContents): Promise<boolean> {
  const wcId = contents.id
  if (!dirtyByWc.get(wcId)) return true
  const win = BrowserWindow.fromWebContents(contents)
  const boxOptions = {
    type: 'warning' as const,
    message: tm('closeUnsavedMsg'),
    detail: tm('closeUnsavedDetail'),
    buttons: [tm('btnSave'), tm('btnDontSave'), tm('btnCancel')],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  }
  const { response } = win ? await dialog.showMessageBox(win, boxOptions) : await dialog.showMessageBox(boxOptions)
  if (response === 1) return true
  if (response === 2) return false
  const saved = await requestChamindSave(contents, 'save')
  return saved
}

export function sendChamindExportRequest(contents: WebContents, kind: ExportKind): void {
  if (!contents.isDestroyed()) contents.send(CHAMIND_CHANNELS.exportRequest, kind)
}

export function createChamindView(
  openPath?: string | null,
  opts?: { hidePanel?: boolean },
): WebContentsView {
  registerChamindIpc()
  const view = new WebContentsView({
    webPreferences: {
      preload: runtime.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  grantAndTrack(view.webContents, openPath)
  void view.webContents.loadURL(rendererUrl(runtime.rendererUrl, 'chamind' as RendererHost, opts?.hidePanel ? { panel: '0' } : undefined))
  return view
}

function grantAndTrack(wc: WebContents, openPath?: string | null): void {
  const wcId = wc.id
  const watcher = createDocumentDiskWatcher((path) => {
    if (!wc.isDestroyed()) wc.send(CHAMIND_CHANNELS.fileChangedOnDisk, path)
  })
  diskWatcherByWc.set(wcId, watcher)
  if (openPath && existsSync(openPath)) {
    openPathByWc.set(wcId, openPath)
    savePathByWc.set(wcId, openPath)
    allowedByWc.set(wcId, new Set([openPath]))
    stampByWc.set(wcId, fileStamp(openPath))
    void watcher.watch(openPath)
  } else {
    allowedByWc.set(wcId, new Set())
  }
  installExternalLinkOpener(wc)
  wc.once('destroyed', () => {
    diskWatcherByWc.get(wcId)?.dispose()
    diskWatcherByWc.delete(wcId)
    openPathByWc.delete(wcId)
    allowedByWc.delete(wcId)
    savePathByWc.delete(wcId)
    dirtyByWc.delete(wcId)
    stampByWc.delete(wcId)
    closeSaveWaiters.get(wcId)?.(false)
    closeSaveWaiters.delete(wcId)
    saveWaiters.get(wcId)?.(false)
    saveWaiters.delete(wcId)
    readTextWaiters.delete(wcId)
  })
}

function installExternalLinkOpener(wc: WebContents): void {
  wc.setWindowOpenHandler(({ url }) => {
    const target = safeExternalUrl(url, { allowedProtocols: ['http:', 'https:', 'mailto:'] })
    if (target) void shell.openExternal(target)
    return { action: 'deny' }
  })
}

/** Standalone window mode: `npm run dev -w @chaoffice/chamind`, .xmind path via argv */
export function startChamindStandalone(): void {
  installNavigationGuard(app)
  installContextMenu(app, () => contextMenuLabels(getUiLang()))
  configureChamindRuntime({
    preloadPath: join(__dirname, '../preload/index.js'),
    rendererUrl: process.env.ELECTRON_RENDERER_URL,
    rendererFile: join(__dirname, '../renderer/index.html'),
  })
  void app.whenReady().then(() => {
    registerChamindIpc()
    const win = new BrowserWindow({
      width: 1280,
      height: 860,
      // macOS 无边框一体化顶栏（XMind 质感）：红绿灯内嵌，渲染层顶栏留 76px
      ...(process.platform === 'darwin'
        ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 17 } }
        : {}),
      webPreferences: {
        preload: runtime.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    const argPath = process.argv.slice(1).find((a) => /\.xmind$/i.test(a) && existsSync(a))
    grantAndTrack(win.webContents, argPath)
    void win.loadURL(rendererUrl(runtime.rendererUrl, 'chamind' as RendererHost))
  })
  app.on('window-all-closed', () => app.quit())
}
