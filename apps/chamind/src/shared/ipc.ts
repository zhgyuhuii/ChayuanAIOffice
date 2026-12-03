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
}
