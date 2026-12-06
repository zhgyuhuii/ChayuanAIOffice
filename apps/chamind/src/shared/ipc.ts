// ---- AI provider settings/config/streaming: canonical types live in @chaoffice/ai-provider ----
import type { AiPanelPrefs } from '@chaoffice/ui/ai-panel-prefs'
import type {
  AiModelEntry,
  AiModelSelection,
  AiSettingsV2,
  ChaOfficeAccountStatus,
  DiscoveryTarget,
  LocalToolOpResult,
  LocalToolStatus,
} from '@chaoffice/ai-provider'
import type { AiStreamWireRequest } from '@chaoffice/ai-host'
import type { AiStreamChunk } from '@chaoffice/ai-provider'
export type { AiModelSelection, AiSettingsV2, DiscoveryTarget }

/** web search result (same shape as html/docs/sheets ai:web-search) */
export interface WebSearchResult {
  answer?: string
  results: Array<{ title: string; url: string; snippet: string }>
  method: string
  /** failure reason when method === 'error' */
  error?: string
}

// LOCAL(2026-12-03, base apps/html @ main): chaMind — cloned shell contract from
// apps/html, channels renamed chamind:*, payload switched to .xmind binary.
import type { Lang } from '@chaoffice/i18n'

export const CHAMIND_CHANNELS = {
  consumePending: 'chamind:consume-pending',
  openDialog: 'chamind:open-dialog',
  readFile: 'chamind:read-file',
  save: 'chamind:save',
  saveRequest: 'chamind:save-request',
  saveRequestAck: 'chamind:save-request-ack',
  readTextRequest: 'chamind:read-text-request',
  readTextResult: 'chamind:read-text-result',
  dirtyChanged: 'chamind:dirty-changed',
  closeSaveRequest: 'chamind:close-save-request',
  closeSaveResult: 'chamind:close-save-result',
  fileRenamed: 'chamind:file-renamed',
  fileChangedOnDisk: 'chamind:file-changed-on-disk',
  ackFileChangedOnDisk: 'chamind:ack-file-changed-on-disk',
  provisionalTitle: 'chamind:provisional-title',
  exportRequest: 'chamind:export-request',
  exportAs: 'chamind:export-as',
  getLanguage: 'app:get-language',
  languageChanged: 'app:language-changed',
  getTheme: 'app:get-theme',
  themeChanged: 'app:theme-changed',
  getAutoSaveDefault: 'app:get-auto-save-default',
  autoSaveDefaultChanged: 'app:auto-save-default-changed',
} as const

export type UiTheme = 'light' | 'dark' | 'system'

export interface AutoSaveDefault {
  on: boolean
  updatedAt: number
}

export type SaveMode = 'save' | 'saveAs'

export interface SaveXmindRequest {
  /** the full .xmind archive bytes (renderer serializes the workbook) */
  bytes: Uint8Array
  mode: SaveMode
  /** silent first save for an untitled document; ignored once a path exists */
  suggestedName?: string
  /** default file name offered by the save dialog of an untitled document */
  defaultName?: string
  /** write even though the file changed on disk since it was loaded or last saved */
  overwrite?: boolean
}

export type SaveXmindResult =
  | { ok: true; path: string }
  | { ok: true; canceled: true }
  | { ok: false; error: string; conflict?: true }

export type ExportKind = 'svg' | 'md' | 'png'

/** renderer-produced export payload; main opens the save dialog and writes */
export interface ExportAsRequest {
  kind: ExportKind
  bytes: Uint8Array
  suggestedName: string
}

export type ExportResult =
  | { ok: true; path: string }
  | { ok: true; canceled: true }
  | { ok: false; error: string }

/** API exposed by preload to the renderer (window.chamindApi) */
export interface ChamindApi {
  /** Take the .xmind path pending for this view (queued at tab creation); null = new untitled document */
  consumePending(): Promise<string | null>
  /** OS open dialog (.xmind filter); grants the picked path to this view and returns it, null = canceled */
  openDialog(): Promise<string | null>
  /** Read the file as raw .xmind bytes. Only paths granted to this view are allowed */
  readFile(path: string): Promise<Uint8Array>
  /**
   * Write the workbook. With a granted file path the write is atomic
   * (tmp + rename); untitled documents and mode 'saveAs' go through a
   * main-process save dialog first. The resolved path is returned.
   */
  save(request: SaveXmindRequest): Promise<SaveXmindResult>
  /** Mirror unsaved-changes state to the main process; drives the save prompt before closing a tab/window */
  setDirty(dirty: boolean): void
  /** Shell menu Save / Save As → renderer serializes and calls save() with the given mode */
  onSaveRequest(handler: (mode: SaveMode) => void): () => void
  /** Resolves a menu-save waiter when doSave exits without ever invoking save() (busy/loading) */
  sendSaveRequestAck(ok: boolean): void
  /** Main process asks for the live outline text (MCP read); reply via sendReadTextResult */
  onReadTextRequest(handler: () => void): () => void
  sendReadTextResult(result: { text: string } | { error: string }): void
  /** Main process picked "Save" in the close prompt → renderer saves and replies via sendCloseSaveResult */
  onCloseSaveRequest(handler: () => void): () => void
  sendCloseSaveResult(ok: boolean): void
  /** The file was renamed on disk (Home list rename) — renderer syncs its display path */
  onFileRenamed(handler: (newPath: string) => void): () => void
  /** Another program wrote the open file; the renderer re-reads and decides whether to reload */
  onFileChangedOnDisk(handler: (path: string) => void): () => void
  /** the renderer has read the changed file and decided; a later save is checked against this version */
  ackFileChangedOnDisk(): void
  /** Name an untitled document's tab before its first save */
  setProvisionalTitle(title: string): void
  /** Shell menu export → renderer serializes svg/md/png and calls exportAs */
  onExportRequest(handler: (kind: ExportKind) => void): () => void
  /** Renderer-produced export payload → main save dialog + atomic write */
  exportAs(request: ExportAsRequest): Promise<ExportResult>
  /** local path of a dropped / pasted File, '' when it has none (drag .xmind into the window) */
  getPathForFile(file: File): string
  getLanguage(): Promise<Lang>
  onLanguageChanged(handler: (lang: Lang) => void): () => void
  getTheme(): Promise<UiTheme>
  onThemeChanged(handler: (theme: UiTheme) => void): () => void
  getAutoSaveDefault(): Promise<AutoSaveDefault>
  onAutoSaveDefaultChanged(handler: (value: AutoSaveDefault) => void): () => void
  /** press on the shell chrome (tab strip clicks produce no DOM event here) — dismiss open menus */
  onChromePressed(handler: () => void): () => void
  /** ---- AI chat surface (收割 14.md：与 docs/sheets 同通道 ai:*，主进程 registerSharedAiIpc) ---- */
  getAiSettings(): Promise<AiSettingsV2>
  setAiSettings(view: AiSettingsV2): Promise<void>
  setAiCurrentModel(selection: AiModelSelection): Promise<void>
  aiDiscoverModels(target: DiscoveryTarget): Promise<{ models: AiModelEntry[]; error?: string }>
  aiStream(request: AiStreamWireRequest): Promise<{ requestId: string }>
  aiStreamCancel(requestId: string): Promise<void>
  onAiChunk(handler: (chunk: AiStreamChunk) => void): () => void
  onAiSettingsChanged(handler: () => void): () => void
  aiChaOfficeStatus(withEmail?: boolean): Promise<ChaOfficeAccountStatus>
  aiChaOfficeLogin(): Promise<void>
  /** 本地与自建模型：探测 / 一键安装 / 启动（模型设置页用；通道由 ai-host 注册） */
  aiLocalToolStatus(vendorId: string): Promise<LocalToolStatus>
  aiLocalToolInstall(vendorId: string, onLine?: (line: string) => void): Promise<LocalToolOpResult>
  aiLocalToolStart(vendorId: string): Promise<LocalToolOpResult>
  /** 联网搜索（独立窗由 chamind 主进程注册 ai:web-search，shell 模式由 docs-main 提供） */
  webSearch(query: string, maxResults?: number): Promise<WebSearchResult>
  /** AI 面板偏好（字号/侧边等；shell 提供，独立窗无此通道——调用方需容错） */
  /** dock 生命周期（P1 契约）：shell 在停靠编辑器弹出为完整 tab 时推 false——渲染层恢复自己的面板偏好 */
  onDockedState(handler: (docked: boolean) => void): () => void
  getAiPanelPrefs?(): Promise<AiPanelPrefs>
  onAiPanelPrefsChanged?(handler: (prefs: AiPanelPrefs) => void): () => void
}
