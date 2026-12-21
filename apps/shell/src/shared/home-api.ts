import type { KbCitation } from '@chaoffice/ai-provider'
import type {
  AiModelEntry,
  AiModelSelection,
  AiSettingsV2,
  DiscoveryTarget,
  ChaOfficeAccountStatus,
  LocalToolOpResult,
  LocalToolStatus,
} from '@chaoffice/ai-provider'
import type {
  AiStreamChunk,
  AiStreamWireRequest,
  AttachmentAddResult,
  AttachmentImageResult,
  AttachmentMeta,
  AttachmentReadResult,
  CreateDocumentRequest,
  CreateDocumentResult,
} from '../../../docs/src/shared/ipc'
export type { AttachmentAddResult } from '../../../docs/src/shared/ipc'
import type {
  CliContext,
  CliRunRequest,
  CliRunResult,
  KbFileInfo,
  KbReadPage,
  KbSearchHit,
} from '@chaoffice/agent-core'
import type { UpdateChannel, UpdateUiState } from './update-api'
import type { AiPanelPrefs } from '@chaoffice/ui/ai-panel-prefs'
import type { MeasurementUnit, MeasurementUnitState } from '@chaoffice/ui/measurement'

/** folder the new file's first save should land in (upstream 7036122; Home "Folders" panel) */
export interface NewFileOpts {
  dir?: string
  /** route the new file into a Home project (local feature) */
  projectId?: string
}
import type { DockKind } from './dock-api'

/** UI language; kept self-contained here (mirrors Lang in @chaoffice/i18n) */
export type UiLanguage =
  | 'zh'
  | 'en'
  | 'ja'
  | 'ko'
  | 'fr'
  | 'de'
  | 'es'
  | 'th'
  | 'id'
  | 'ru'
  | 'ar'
  | 'pt'
  | 'it'
  | 'pl'
  | 'cs'
  | 'nl'
  | 'ms'
  | 'he'
  | 'hi'
  | 'zh-TW'
  | 'vi'
  | 'tr'
  | 'hu'

/** UI theme preference */
export type UiTheme = 'light' | 'dark' | 'system'

/**
 * Document page theme preference (chaoffice#1811): what the editors' canvas/paper does
 * relative to the UI theme. 'follow' reproduces the previous single-theme
 * behavior; 'light'/'dark' pin the paper regardless of the UI theme.
 */
export type DocTheme = 'follow' | 'light' | 'dark'

/** shell-wide AutoSave default for every editor; updatedAt is 0 until first set */
/** mirrors AUTHOR_NAME_MAX in @chaoffice/electron-utils (the renderer cannot import it) */
export const AUTHOR_NAME_MAX = 120

/** mirrors PDF_DEFAULT_ZOOMS in electron-utils; kept literal so the renderer never pulls node code */
export type PdfDefaultZoom = 'width' | 'page' | 'last'

export interface AuthorNameSetting {
  /** stored override; '' means "use fallback" */
  value: string
  /** the OS account name */
  fallback: string
}

export interface AutoSaveDefault {
  on: boolean
  updatedAt: number
}

/**
 * The ceilings a delimited import (a .csv/.tsv opened as a workbook) may
 * reach, in megabytes. The core owns them (the gateway's csv-limits); the
 * shell offers them as a setting.
 */
export {
  CSV_IMPORT_DEFAULT_LIMIT_MB,
  CSV_IMPORT_LIMIT_CHOICES_MB,
} from '@chaoffice/xlsx-gateway/gateway/csv-limits'

/** local MCP server state (persisted in userData/app-settings.json) */
export interface McpStatus {
  running: boolean
  enabled: boolean
  port: number
  /** headless generation (create_docx without opening the UI) is allowed */
  background: boolean
  /** server/tool activity is recorded to the local log file */
  logging: boolean
  /** base URL when running, else null */
  url: string | null
  /** capability families the running build exposes, e.g. ['docs', 'slides'] */
  capabilities: string[]
  /** present when the last start attempt failed (e.g. port in use) */
  error?: string
}

/** a recent file entry shown on the home screen; type derives from the extension */
export interface RecentEntry {
  path: string
  name: string
  /** lowercased extension without the dot ('docx' | 'xlsx' | 'pptx') */
  ext: string
  /** last-modified time, ms since epoch */
  mtimeMs: number
  /** file size in bytes */
  sizeBytes: number
  /** whether the user starred this file */
  starred: boolean
  /** the starred group this file belongs to (absent when ungrouped); only
      populated by the starred() query — the other list queries omit it */
  group?: string
  /** the path failed to stat (disconnected drive, moved, deleted) — kept
      listed like Word's recents instead of silently dropped (r158) */
  missing?: boolean
}

/** a single file from system-wide search */
export interface SystemSearchEntry {
  name: string
  path: string
  ext: string
  mtimeMs: number
  sizeBytes: number
}

/** result of systemFileSearch */
export interface SystemSearchResult {
  entries: SystemSearchEntry[]
  /** whether the search hit the result limit (more matches may exist) */
  truncated: boolean
}

/** paged query for the home file lists */
/** an untitled temp-backed document the app can restore after a crash */
export interface PendingUntitledDocEntry {
  kind: 'sheet' | 'pdf'
  tempPath: string
  suggestedName?: string
  savedAt: number
}

export interface RecentQuery {
  /** number of entries to skip (default 0) */
  offset?: number
  /** page size; 0 returns no entries but still reports totals (default 50) */
  limit?: number
  /** restrict to one extension ('docx' | 'xlsx' | 'pptx'); omit for all */
  ext?: string
  /** starred() only: restrict to one starred group; omit for all */
  group?: string
}

export interface RecentPage {
  entries: RecentEntry[]
  /** total matching the query's ext filter */
  total: number
  /** total ignoring the ext filter (for the sidebar counters) */
  totalAll: number
}

/** local file search over names, folders and extracted text */
export interface FileSearchQuery {
  q: string
  /** sidebar filter key ('docx' | 'xlsx' | ...); omit for all */
  ext?: string
  offset?: number
  limit?: number
}

export interface FileSearchSnippetPart {
  text: string
  hit: boolean
}

export interface FileSearchHit extends RecentEntry {
  /** excerpt around the first content match; null when only the name or folder matched */
  snippet: FileSearchSnippetPart[] | null
  /** folded query fragments the file matched; highlight them in the name and folder */
  needles: string[]
}

/**
 * The decision-model routes the app can call. Several vendors publish more
 * than one size or generation behind the same URL, and the difference is only
 * the `model` in the body — but they are listed separately rather than folded
 * into one option with a model picker, because picking the wrong one costs
 * real money per call and a dropdown that names them is the safer surface.
 */
export type DecisionEndpoint =
  | 'openrouter'
  | 'direct'
  | 'perplexity'
  | 'perplexity-v12'
  | 'perplexity-flash'
  | 'liquid'
  | 'liquid-ultra'
  | 'openai'
  | 'gemini'
  | 'cloudflare'
  | 'cloudflare-flash'
  | 'kev'
  | 'rizzo'
  | 'custom'

export function isCloudflareEndpoint(endpoint: DecisionEndpoint): boolean {
  return endpoint === 'cloudflare' || endpoint === 'cloudflare-flash'
}

/** home search options persisted in app-settings.json under `fileSearch` */
export interface FileSearchSettings {
  /** send the top local hits to a decision model for reranking; default off */
  rerank: boolean
  endpoint: DecisionEndpoint
  /** one API key per endpoint; local endpoints (kev/rizzo/custom) may stay empty */
  keys: Record<DecisionEndpoint, string>
  /** `custom` endpoint only: base URL of a /v1/systemone-compatible server */
  customBaseUrl: string
  /** `custom` endpoint only: model id the server expects */
  customModel: string
  /** `cloudflare`/`cloudflare-flash` only: Workers AI account id */
  cloudflareAccountId: string
  /** `cloudflare`/`cloudflare-flash` only: Workers AI model path, e.g. @cf/cloudflare/clef */
  cloudflareModel: string
}

export interface FileSearchRerank {
  /** paths in the decision model's order, most relevant first; paths not judged keep their local order after these */
  order: string[]
  /** calibrated 0–2 relevance per judged path */
  scores: Record<string, number>
}

export interface FileSearchPage {
  hits: FileSearchHit[]
  total: number
  index: {
    indexed: number
    pending: number
    scanning: boolean
  }
}

/**
 * Default-app ownership of the Office document types. `others` lists the apps
 * (display names) currently holding at least one type; `manualOnly` means the
 * platform (Windows) only lets us open the system page.
 */
export interface DefaultAppStatus {
  state: 'unsupported' | 'unknown' | 'default' | 'other'
  others: string[]
  manualOnly: boolean
}

export interface UserSkillEntry {
  name: string
  description: string
  relevant: boolean
}

export interface HomeApi {
  /** unified recents across document types, newest first (paged) */
  recents(query?: RecentQuery): Promise<RecentPage>
  /** search indexed files by name, folder and content */
  searchFiles(query: FileSearchQuery): Promise<FileSearchPage>
  /** decision-model order for the hits currently shown (≤ 20 paths); null when reranking is off or unavailable */
  rerankSearch(query: { q: string; paths: string[] }): Promise<FileSearchRerank | null>
  getFileSearchSettings(): Promise<FileSearchSettings>
  setFileSearchSettings(patch: Partial<FileSearchSettings>): Promise<FileSearchSettings>
  /** one two-document decision judgement against a (possibly unsaved) key */
  testFileSearchRerank(input: {
    endpoint: DecisionEndpoint
    apiKey: string
  }): Promise<{ ok: boolean; error?: string }>
  /** starred files (independent of the recent list), newest first (paged) */
  starred(query?: RecentQuery): Promise<RecentPage>
  /** starred group names that currently have at least one file, in creation order */
  starredGroups(): Promise<string[]>
  /** put each starred path into `group` (null = remove from its group) */
  setStarredGroup(paths: string[], group: string | null): Promise<void>
  /** stat a specific set of paths (project view); unstat-able files come back flagged `missing` */
  statPaths(paths: string[]): Promise<RecentEntry[]>
  /** star / unstar a file */
  toggleStar(path: string): Promise<void>
  // ---- knowledge-base ask panel: the reader's starred corpus, askable ----
  /** the starred corpus as the AI's knowledge base */
  kbList(): Promise<KbFileInfo[]>
  /** the skills the user installed into ChaAI Office */
  skillsList(): Promise<UserSkillEntry[]>
  /** one installed skill's body, by name */
  skillText(name: string): Promise<string>
  /** open Settings › Integrations (the skills list) */
  openSkillsSettings(): Promise<void>
  /** full-text search over the corpus */
  kbSearch(query: { q: string; limit?: number }): Promise<KbSearchHit[]>
  /** one page of a corpus file's parsed text (path must be in kbList) */
  kbRead(path: string, offset: number): Promise<KbReadPage>
  /** let this view read a corpus file as an attachment (path must be in kbList) */
  kbGrantMention(path: string): Promise<boolean>
  /** write the AI's markdown as a new .md / .docx in the save folder; resolves to its path */
  kbCreateDocument(request: {
    title: string
    format: 'md' | 'docx'
    content: string
  }): Promise<{ path: string }>
  /** the work and output directories the Ask AI CLI tools use for one conversation */
  kbCliContext(sessionId: string): Promise<CliContext>
  /** run the bundled chaoffice CLI for one conversation (confined; see main/home-cli.ts);
   *  `sources` are the attached files whose folders the CLI may read */
  kbRunCli(
    sessionId: string,
    request: CliRunRequest & { sources?: string[] },
  ): Promise<CliRunResult>
  /** chat attachments: the files:* handlers Docs registers in the shell main process */
  pickAttachments(): Promise<AttachmentAddResult | null>
  addAttachmentPaths(paths: string[]): Promise<AttachmentAddResult>
  addPastedImage(data: ArrayBuffer, ext: string): Promise<AttachmentAddResult>
  readAttachment(path: string, offset: number, maxChars: number): Promise<AttachmentReadResult>
  readAttachmentImage(path: string): Promise<AttachmentImageResult>
  /** the user's AI provider settings (shared with every app's panel) */
  getAiSettings(): Promise<AiSettingsV2>
  /** open an existing file, routing to the right module by extension */
  /** open the in-app illustrated user manual (help tab); main routes it like openPath */
  openHelp(): Promise<void>
  /** fires after any renderer saved ai-settings.json (AI model picker live sync) */
  onAiSettingsChanged(handler: () => void): () => void
  /** options.dock (home-chat open_document): dock the file into the Home
   *  right pane instead of opening a full tab (P1 契约) */
  openPath(path: string, options?: { dock?: boolean }): Promise<void>
  openPath(path: string, opts?: { page?: number }): Promise<void>
  /** file picker accepting every supported extension, then routes */
  browse(): Promise<void>
  /** open a docs window at its start screen; `dir` = folder the first save should land in */
  newDoc(opts?: NewFileOpts): Promise<void>
  /** open a sheets window */
  newSheet(opts?: NewFileOpts): Promise<void>
  /** open a slides tab at its start screen (open-a-pptx) */
  newSlide(opts?: NewFileOpts): Promise<void>
  /** open a blank markdown editor tab */
  newMarkdown(opts?: NewFileOpts): Promise<void>
  /** open a blank html editor tab */
  newHtml(opts?: NewFileOpts): Promise<void>
  // LOCAL(2026-12-03, main@3ac661d35): chaMind 新建导图
  newChamind(opts?: NewFileOpts): Promise<void>
  // 上游 #3104: 新建 whiteboard
  newWhiteboard(opts?: NewFileOpts): Promise<void>
  /** create a blank single-page PDF in the default save folder and open it */
  newPdf(opts?: { projectId?: string } & NewFileOpts): Promise<void>
  /** Untitled temp-backed documents (crashed before first save) offered on the Home restore banner */
  listPendingUntitled(): Promise<PendingUntitledDocEntry[]>
  /** Reopen a crashed untitled document as an unsaved in-memory tab */
  restorePendingUntitled(tempPath: string): Promise<boolean>
  /** Forget a crashed untitled document without restoring it */
  discardPendingUntitled(tempPath: string): Promise<boolean>
  /** drop entries from the recent list (does not touch the files) */
  removeRecent(paths: string[]): Promise<void>
  /** unstar files in bulk (Starred view selection bar); the recents list and the files are untouched */
  unstarPaths(paths: string[]): Promise<void>
  /** star the documents directly in a folder (genoffice#3167); resolves to how many were newly starred */
  starFolderFiles?(dir: string): Promise<number>
  /** reveal the file in Finder / Explorer */
  revealPath(path: string): Promise<void>
  /** rename the file on disk (same directory) and update the recent list */
  renameFile(path: string, newName: string): Promise<RenameResult>
  /** copy the file next to itself (localized "copy" suffix before .ext) and record it as recent */
  duplicateFile(path: string): Promise<void>
  /** move files to the trash and drop them from the recent list */
  deleteFiles(paths: string[]): Promise<void>
  /** open the OS trash, where deleted files can be restored */
  openTrash(): Promise<void>
  /** the tree roots: the default save folder first, then the folders the user added */
  folderRoots(): Promise<FolderRoot[]>
  /** directory picker; the chosen folder joins the tree in place (nothing is copied or moved) */
  addFolderRoot(): Promise<FolderRoot | null>
  /** OS paths dropped on the Folders panel: folders join the tree, documents open */
  dropFolderRoots(paths: string[]): Promise<FolderRoot[]>
  /** take an added folder off the list; the disk is untouched */
  removeFolderRoot(path: string): Promise<void>
  /** absolute path of a File from an OS drag (Electron webUtils) */
  pathForFile(file: File): string
  /** one level of the tree: sub-folders + supported files directly inside `dir` */
  listFolder(dir: string): Promise<FolderListing>
  /** create `parent/name`; resolves to the new path */
  createFolder(parent: string, name: string): Promise<RenameResult>
  /** rename a folder in place (files inside keep their recents/stars/chat history) */
  renameFolder(dir: string, newName: string): Promise<RenameResult>
  /** move files and/or folders into `targetDir` */
  movePaths(paths: string[], targetDir: string, onConflict: MoveConflictPolicy): Promise<MoveResult>
  /** move a folder (and everything inside) to the trash */
  deleteFolder(dir: string): Promise<void>
  /** a folder under the root changed on disk (created/renamed/deleted/moved, from anywhere) */
  onFolderChanged(handler: (dirs: string[]) => void): () => void
  /** current UI language (persisted in userData/app-settings.json) */
  getLanguage(): Promise<UiLanguage>
  /** switch + persist the UI language; main rebuilds its menus to match */
  setLanguage(lang: UiLanguage): Promise<void>
  /** current update channel (persisted in userData/app-settings.json; default 'stable') */
  getUpdateChannel(): Promise<UpdateChannel>
  /** switch + persist the update channel; triggers an immediate update check */
  setUpdateChannel(channel: UpdateChannel): Promise<void>
  /** whether the launch and periodic background update checks run (default on) */
  getAutoUpdateCheck(): Promise<boolean>
  setAutoUpdateCheck(on: boolean): Promise<void>
  /** ChaOffice account status (chaoffice login state; to be upgraded to a signup/account system later) */

  getSilentInstallUpdate(): Promise<boolean>
  setSilentInstallUpdate(on: boolean): Promise<void>
  accountStatus(): Promise<AccountStatus>
  /** start ChaOffice login (opens the browser; accountStatus flips to logged-in on completion); returns whether the launch succeeded */
  accountLogin(): Promise<boolean>
  /** progress events for the login started via accountLogin; returns an unsubscribe */
  onAccountLogin(handler: (ev: AccountLoginEvent) => void): () => void
  /** a tab asked for the settings modal (composer model chip → AI Model section) */
  onOpenSettings(handler: (target: { section: string }) => void): () => void
  /** re-open the pending login auth URL in the default browser (rescue when auto-open failed) */
  openLoginUrl(): Promise<void>
  /** open an arbitrary https URL in the system browser (homepage footer links);
   *  main validates the scheme, non-https is dropped. Optional: web shim omits it */
  openExternal?(url: string): Promise<void>
  openChat?(): Promise<boolean>
  /** log out (clears the saved API key; the login state is shared globally with the chaoffice CLI) */
  accountLogout(): Promise<void>
  // LOCAL(2026-11-26, base 6a64fc750): WeChat scan-code login (see WxLoginSession above)
  /** current WeChat login session (validates the stored token against /me; cleared when expired) */
  wxStatus(): Promise<WxLoginSession>
  /** create a scan-code login attempt; resolves with the QR bitmap as a data: URL */
  wxQrStart(): Promise<WxLoginQr>
  /** poll one step of the pending login attempt (renderer drives the 2s loop) */
  wxPoll(state: string): Promise<WxLoginPollResult>
  /** QR bitmap (data: URL) of the snsapi_userinfo "complete profile" authorize page */
  wxProfileQr(): Promise<string>
  /** log out of the WeChat account (clears the local session file) */
  wxLogout(): Promise<void>
  /** app version (from package.json / electron app.getVersion) */
  getAppVersion(): Promise<string>
  /** feedback channel (aidooo.com): cheap connectivity probe — true when the dialog can be opened */
  feedbackProbe(): Promise<boolean>
  /** upload one feedback attachment (binary); main proxies to aidooo.com (renderer CSP blocks cross-origin) */
  feedbackUpload(name: string, mime: string, data: Uint8Array): Promise<FeedbackUploadResult>
  /** submit the feedback form; main holds the signing secret and app identity */
  feedbackSubmit(payload: FeedbackSubmitPayload): Promise<FeedbackSubmitResult>
  /** live updater state (null until an update was first seen); Settings → About */
  getUpdateState(): Promise<UpdateUiState | null>
  /** re-open the (minimized) update dialog; a not-yet-started download also starts */
  openUpdateDialog(): Promise<boolean>
  onUpdateStateChanged(handler: (state: UpdateUiState) => void): () => void
  /** whether the first-run onboarding has been completed or skipped (persisted in userData/app-settings.json) */
  onboardingSeen(): Promise<boolean>
  /** mark onboarding done; analytics remains enabled unless separately opted out */
  setOnboardingSeen(): Promise<boolean>
  /** tell the main process whether the onboarding is on screen: the update card stays away while it is */
  setOnboardingOnScreen?(onScreen: boolean): Promise<void>
  /** current UI theme preference (persisted in userData/app-settings.json) */
  getTheme(): Promise<UiTheme>
  /** switch + persist the UI theme; broadcasts 'app:theme-changed' to all web contents */
  setTheme(theme: UiTheme): Promise<void>
  /** current document page theme preference (chaoffice#1811, persisted in userData/app-settings.json) */
  getDocumentTheme(): Promise<DocTheme>
  /** switch + persist the document page theme; broadcasts 'app:document-theme-changed' to all web contents */
  setDocumentTheme(theme: DocTheme): Promise<void>
  /** app-wide measurement unit (rulers and length fields in every editor); explicit = picked, not the region default */
  getMeasurementUnit(): Promise<MeasurementUnitState>
  /** persist the unit (null = follow the UI language); broadcasts 'app:measurement-unit-changed' to all web contents */
  setMeasurementUnit(unit: MeasurementUnit | null): Promise<MeasurementUnitState>
  /** AutoSave default applied by every editor window (persisted in userData/app-settings.json) */
  getAutoSaveDefault(): Promise<AutoSaveDefault>
  /** persist the AutoSave default; broadcasts 'app:auto-save-default-changed' to all web contents */
  setAutoSaveDefault(on: boolean): Promise<void>
  /** the ceiling a delimited import (a .csv/.tsv opened as a workbook) may reach, in MB */
  getCsvImportLimit(): Promise<number>
  /** persist that ceiling; the editors take it at once */
  setCsvImportLimit(mb: number): Promise<void>
  /** whether long-idle background tabs release their renderer once many are open (default on) */
  getTabSleepEnabled(): Promise<boolean>
  setTabSleepEnabled(on: boolean): Promise<void>
  /** whether the documents open at the last close reopen at launch (default off) */
  /** opening a document from Home adds its tab without switching to it (genoffice#2990) */
  getStayOnHome?(): Promise<boolean>
  setStayOnHome?(on: boolean): Promise<void>
  getRestoreLastSession(): Promise<boolean>
  setRestoreLastSession(on: boolean): Promise<void>
  /** folders excluded from recents, search and session restore (chaoffice#2844) */
  getExcludedFolders(): Promise<string[]>
  setExcludedFolders(paths: string[]): Promise<string[]>
  /** a directory picker for the exclusion editor; no side effects */
  pickExcludedFolder(): Promise<string | null>
  /** current local MCP server state (running/enabled/port/url) */
  getMcpStatus(): Promise<McpStatus>
  /** enable/disable the MCP server and/or change its port/background/logging; applies and persists, returns the new state */
  setMcpSettings(patch: {
    enabled?: boolean
    port?: number
    background?: boolean
    logging?: boolean
  }): Promise<McpStatus>
  /** last MCP log lines (empty when logging has never been on) */
  getMcpLogs(): Promise<string[]>
  /** truncate the MCP log file */
  clearMcpLogs(): Promise<void>
  /** reveal the MCP log file in the file manager (created empty when missing) */
  openMcpLogFile(): Promise<void>
  /** whether anonymous usage statistics are enabled (default true in official builds) */
  getAnalyticsEnabled(): Promise<boolean>
  /** persist an explicit analytics opt-in or opt-out */
  setAnalyticsEnabled(enabled: boolean): Promise<boolean>
  /** name on comments and tracked changes; `value` is the stored override ('' = use `fallback`, the OS account) */
  getAuthorName(): Promise<AuthorNameSetting>
  getLegacyImportPrompt(): Promise<boolean>
  setLegacyImportPrompt(prompt: boolean): Promise<boolean>
  /** Settings → General default zoom for PDFs without a remembered position */
  getPdfDefaultZoom(): Promise<PdfDefaultZoom>
  setPdfDefaultZoom(zoom: PdfDefaultZoom): Promise<PdfDefaultZoom>
  /** persist; broadcasts 'app:author-name-changed' (the effective name) to all web contents */
  setAuthorName(value: string): Promise<AuthorNameSetting>
  /** effective default save folder for new/untitled files (configured in userData/app-settings.json, falls back to <Documents>/ChaOffice) */
  getDefaultSaveDir(): Promise<string>
  /** directory picker to change the default save folder; resolves to the new folder, or null when canceled or the pick was unusable */
  pickDefaultSaveDir(): Promise<string | null>
  /** who opens .docx/.xlsx/.pptx today (Settings → General "default app" row) */
  getDefaultAppStatus(): Promise<DefaultAppStatus>
  /** claim the Office types (mac/linux) or open the system Default Apps page (win); resolves to the refreshed status */
  setDefaultApp(): Promise<DefaultAppStatus>
  /** theme switched anywhere (broadcast from the main process) */
  onThemeChanged(handler: (theme: UiTheme) => void): () => void
  /** document page theme switched anywhere (broadcast from the main process) */
  onDocumentThemeChanged(handler: (theme: DocTheme) => void): () => void
  /** open the public GitHub repository in the default browser */
  openGitHubRepo(): Promise<void>
  /** current stargazer count of the public repo (null while offline / rate-limited) */
  githubStars(): Promise<number | null>
  /** whether the one-time "star us" prompt should show now (show:true also counts as shown);
   * docOpens personalizes the card copy ("you've opened N documents") */
  starPromptShouldShow(): Promise<StarPromptShow>
  /** user reacted to the star prompt; 'starred' resolves it permanently */
  starPromptAction(action: StarPromptAction): Promise<void>
  /** locally stored full cloud project list (instant; null when no store or logged out) */
  cloudProjectsCached(): Promise<CloudProjectsSnapshot | null>
  /** sync the full list from ChaOffice and return it (1 request when nothing changed); null when the sync failed */
  cloudProjectsSync(): Promise<CloudProjectsSnapshot | null>
  /** open a cloud project (relative '/agents?id=...' URL) in the default browser */
  openCloudProject(projectUrl: string): Promise<void>
  /** AI settings (userData/ai-settings.json, shared by every editor); the chaoffice key never appears here */
  getAiSettings(): Promise<AiSettingsV2>
  /** persist AI settings; open editors pick the change up on their next settings read */
  setAiSettings(view: AiSettingsV2): Promise<void>
  /** quick-switch: persist the global current model */
  setAiCurrentModel(selection: AiModelSelection): Promise<void>
  /** model list discovery; doubles as the settings page connection test */
  aiDiscoverModels(target: DiscoveryTarget): Promise<{ models: AiModelEntry[]; error?: string }>
  /** chaoffice login state */
  chaofficeStatus(withEmail?: boolean): Promise<ChaOfficeAccountStatus>
  /** open the browser to log in to ChaOffice */
  chaofficeLogin(): Promise<void>
  /** 本地与自建：探测 / 一键安装 / 启动（模型设置页状态卡） */
  aiLocalToolStatus(vendorId: string): Promise<LocalToolStatus>
  aiLocalToolInstall(vendorId: string, onLine?: (line: string) => void): Promise<LocalToolOpResult>
  aiLocalToolStart(vendorId: string): Promise<LocalToolOpResult>
  /** 生图、媒体与搜索：搜索平台连通性探测（主进程执行） */
  aiTestSearchPlatform(req: {
    platform: string
    key?: string
  }): Promise<{ ok: boolean; detail?: string }>
  /** 首页对话能力工具：网页搜索（按全局默认平台路由） */
  webSearch(
    query: string,
    maxResults?: number,
  ): Promise<{
    results: { title: string; url: string; snippet: string }[]
    answer?: string
    method: string
    error?: string
  }>
  /** 搜索通道可用性探测（web_search 工具门控；web 宿主 shim 可不实现） */
  searchCapabilities?(): Promise<{ search: boolean }>
  /** 首页对话能力工具：AI 生图（默认生图模型，返回 data: URL） */
  mediaGenerate(req: {
    profileId?: string
    modelId?: string
    prompt: string
    params?: Record<string, unknown>
  }): Promise<{ images?: { dataUrl: string }[]; error?: string }>
  /** 首页对话能力工具：SVG 插画（默认 SVG 对话模型） */
  generateSvg(req: {
    profileId?: string
    modelId?: string
    prompt: string
  }): Promise<{ svg?: string; modelId?: string; error?: string }>
  /** unified media capability probe + generation/understanding/speech channels (main: registerMediaIpc) */
  mediaCapabilities(): Promise<{ flags?: Record<string, boolean>; models?: Record<string, string> }>
  mediaVideo(req: {
    prompt: string
    aspectRatio?: string
    durationSeconds?: number
  }): Promise<{ url?: string; filePath?: string; model?: string; error?: string }>
  mediaUnderstand(req: {
    kind: 'image' | 'video' | 'auto'
    sources: string[]
    requirements: string
  }): Promise<{ text?: string; error?: string }>
  mediaAsr(req: { source: string; language?: string }): Promise<{ text?: string; error?: string }>
  mediaTts(req: { text: string; voice?: string }): Promise<{ url?: string; mime?: string; error?: string }>
  /** start a streaming AI turn for the home chat; chunks arrive via onAiStream (same ai:* channels the editors use) */
  aiStream(request: AiStreamWireRequest): Promise<void>
  /** abort an in-flight home chat turn */
  aiStreamCancel(requestId: string): Promise<void>
  /** subscribe to AI stream chunks; returns an unsubscribe */
  onAiStream(handler: (chunk: AiStreamChunk) => void): () => void
  /** AI create_document: build a standalone file and open it in a new tab (docs:create-document) */
  createDocument(request: CreateDocumentRequest): Promise<CreateDocumentResult>
  /** file picker for home chat attachments (multi-select) */
  pickAttachments(): Promise<AttachmentAddResult | null>
  /** validate dropped file paths into attachment metadata */
  validateAttachments(paths: string[]): Promise<AttachmentAddResult>
  /** read a slice of an attachment's extracted text */
  readAttachment(path: string, offset?: number, maxChars?: number): Promise<AttachmentReadResult>
  /** read an image attachment's raw bytes as base64 (multimodal input) */
  readAttachmentImage(path: string): Promise<AttachmentImageResult>
  /** system-wide file search across common user directories (Documents, Desktop, Downloads); returns matching document files sorted by mtime */
  systemFileSearch(query: string, ext?: string): Promise<SystemSearchResult>
  /** load persisted home chat sessions (userData/home-chat-sessions.json) */
  chatSessionsLoad(): Promise<HomeChatSession[]>
  /** persist home chat sessions */
  chatSessionsSave(sessions: HomeChatSession[]): Promise<void>
  /** AI panel layout prefs (upstream parity; applied by editor panels) */
  getAiPanelPrefs(): Promise<AiPanelPrefs>
  setAiPanelPrefs(patch: Partial<AiPanelPrefs>): Promise<AiPanelPrefs>
  // ---- knowledge-base ask panel (upstream #1915/#1940): the reader's starred corpus, askable ----
  /** the starred corpus as the AI's knowledge base */
  kbList(): Promise<KbFileInfo[]>
  /** full-text search over the corpus */
  kbSearch(query: { q: string; limit?: number }): Promise<KbSearchHit[]>
  /** one page of a corpus file's parsed text (path must be in kbList) */
  kbRead(path: string, offset: number): Promise<KbReadPage>
  /** write the AI's markdown as a new .md / .docx in the save folder; resolves to its path */
  kbCreateDocument(request: { title: string; format: 'md' | 'docx'; content: string }): Promise<{ path: string }>
}

// ── Home chat (AI agent on the home screen) ─────────────────

/** a file attached to a home chat message (metadata only; bytes stay on disk) */
export type HomeChatAttachment = AttachmentMeta

/** side card rendered under an assistant message */
export type HomeChatCard =
  /** the streamed body became a document that opened in a new tab */
  | {
      kind: 'doc-created'
      title: string
      docType: 'docx' | 'xlsx' | 'pptx' | 'md' | 'html' | 'pdf'
      filePath?: string | undefined
    }
  /** an existing document was opened (with the conversation handed off to its panel) */
  | { kind: 'doc-opened'; title: string; filePath: string }
  /** no usable model is configured; offers a jump to AI settings */
  | { kind: 'setup-required' }

export interface HomeChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  /** LOCAL(#1944 挂账销账): 该轮计费用量（assistant）；会话 chip 由逐消息求和恢复 */
  usage?: { inputTokens?: number; outputTokens?: number }
  /** assistant text is a document body: restricted HTML for docx, Markdown for md */
  bodyFormat?: 'html' | 'markdown' | undefined
  attachments?: HomeChatAttachment[] | undefined
  card?: HomeChatCard | undefined
  /** model/IPC failure — the text holds the error description */
  error?: boolean | undefined
  /** the turn was cut off by the output-token limit (stop_reason max_tokens):
   *  the reply ends mid-way; the timeline offers an explicit 继续 action */
  truncated?: boolean | undefined
  ts: number
  /** P2 中继轮次: this assistant message is the mirror of one relayed turn
   *  into a docked editor's loop; local agent runs feed the same timeline */
  relayTurnId?: string | undefined
  /** tool activity timeline of this assistant message (running pulse → 成败),
   *  fed by BOTH the relay mirror and the home agent's own tool executions */
  relayTools?:
    | Array<{
        callId: string
        name: string
        summary?: string
        running?: boolean
        ok?: boolean
        outputPreview?: string
        /** search_files/system_search 的命中文件(可点击打开) */
        files?: Array<{ name: string; path: string }>
        /** generate_image 的生成结果(data: URL,工具卡内嵌展示) */
        image?: string
        /** 生成的视频/音频(data: URL / file://,内嵌展示 + 另存为) */
        media?: { kind: 'video' | 'audio'; url: string; mime?: string }
      }>
    | undefined
  /** ZCode 式任务清单:update_task_list 工具维护的全量快照(最新一次覆盖) */
  tasks?: Array<{ title: string; status: 'pending' | 'in_progress' | 'done' }> | undefined
  /** KB 检索引用:本轮发送前注入的知识库片段(编号 [n] ↔ chips 渲染) */
  kbCitations?: KbCitation[] | undefined
  /** P2-7 确认门:该轮挂起的大纲/计划确认卡(决议后原地留痕) */
  relayConfirm?:
    | {
        confirmId: string
        kind: 'ops' | 'plan' | 'outline'
        payload: string
        state: 'pending' | 'approved' | 'rejected' | 'expired'
        feedback?: string
      }
    | undefined
}

/** where a home-chat session lives in the left tree (P2): a project's own
 * conversation (a "task") or one attached to a document file */
export interface HomeChatSessionScope {
  kind: 'project' | 'file'
  /** project id, or the file's absolute path */
  id: string
}

export interface HomeChatSession {
  id: string
  /** sidebar label: first user message, truncated */
  title: string
  createdAt: number
  updatedAt: number
  messages: HomeChatMessage[]
  /** tree ownership; absent on legacy sessions = unattached (未归属) */
  scope?: HomeChatSessionScope | undefined
  /** archived out of the tree's conversation lists (ZCode 式归档):
   *  lives only in the archive view until unarchived */
  archived?: boolean | undefined
  /** pinned to the top of its list (对话 group / its project's list) */
  pinned?: boolean | undefined
  /** set when the conversation moved into a document tab's AI panel: the home
   * copy becomes read-only and offers "open that tab" instead of continuing */
  handedOff?: { docTitle: string; filePath?: string | undefined } | undefined
  /** session-scoped model picked in the composer; falls back to the global
   *  current model when absent (the picker writes here, never to the global) */
  modelId?: AiModelSelection | undefined
  /** composer mode: 'plan' constrains the agent to advice-only replies */
  mode?: 'default' | 'plan' | undefined
  /** active assistant persona picked in the composer's assistant picker:
   *  identity for re-hydration (label/icon for the chip) — the persona text
   *  itself is re-loaded from the assistant library by id on session switch */
  assistant?: { id: string; icon: string; label: string } | undefined
  /** docked-editor tab group this conversation works with (P1 契约):
   *  remembered across session switches — the views live in the main process,
   *  only the arrangement is persisted here and re-docked on switch-back */
  dock?:
    { tabs: Array<{ kind: DockKind; file?: string | undefined }>; activeIndex?: number } | undefined
}

/** 'starred' = went to GitHub or said "already starred" (never prompt again);
 * 'later' = dismissed this time (already counted as shown by the query) */
export type StarPromptAction = 'starred' | 'later'

/** answer to starPromptShouldShow */
export interface StarPromptShow {
  show: boolean
  /** lifetime documents opened — drives the personalized card title */
  docOpens: number
}

export type CloudProjectKind = 'docs' | 'sheets' | 'slides'

/** a ChaOffice web project shown in the home cloud section */
export interface CloudProjectEntry {
  projectId: string
  title: string
  /** module kind derived from the API project type ('docs_agent' → 'docs') */
  kind: CloudProjectKind | 'other'
  /** creation time, ms since epoch (0 when unparsable) */
  ctimeMs: number
  /** relative genspark.ai URL ('/agents?id=...') */
  projectUrl: string
}

/** full local copy of the cloud project list; filtering/paging are client-side */
export interface CloudProjectsSnapshot {
  /** false when chaoffice is unavailable (CLI missing or not logged in) */
  available: boolean
  /** all projects, newest first */
  projects: CloudProjectEntry[]
  /** ms epoch of the last successful sync (0 when never synced) */
  syncedAt: number
}

export interface AccountStatus {
  /** chaoffice is installed and logged in */
  loggedIn: boolean
  email?: string
  /** remaining ChaOffice credits (absent when the balance query failed) */
  creditBalance?: number
}

/** login flow progress pushed from main (chaoffice login CLI output) */
export interface AccountLoginEvent {
  phase: 'launched' | 'url' | 'success' | 'error'
  url?: string
  expiresInSec?: number
  /** 'network' | 'expired' | raw CLI error text */
  error?: string
}

// LOCAL(2026-11-26, base 6a64fc750): WeChat scan-code login (aidooo.com website
// backend) — desktop contract for /api/auth/wx/*: poll?client=desktop returns the
// wx-user JWT (desktop has no cookie jar), later /me & /logout go via
// Authorization: Bearer. Upstream has no account pane; converge if upstream
// reintroduces an account system that would occupy the same surface.
/** WeChat user as returned by the website (maskWxUser shape) */
export interface WxLoginUser {
  id: number
  nickname: string
  avatarUrl: string
  loginCount?: number
}
/** current WeChat login session as seen by the renderer */
export interface WxLoginSession {
  loggedIn: boolean
  user?: WxLoginUser
  /** avatar already converted to a data: URL (renderer CSP forbids remote img src) */
  avatarDataUrl?: string
  /** true when the account still has the anonymous nickname / no avatar — the
   *  pane offers the "complete profile" QR (snsapi_userinfo authorize) */
  profileIncomplete?: boolean
}
/** one scan-code login attempt: QR bitmap ready to show */
export interface WxLoginQr {
  mode: 'mpqrcode' | 'qrconnect'
  state: string
  /** QR image as a data: URL (mpqrcode showqrcode fetched / qrconnect rendered via /api/qr) */
  qrDataUrl: string
  expiresInSec: number
}
export type WxLoginPollResult =
  | { status: 'pending' }
  | { status: 'ok'; session: WxLoginSession }
  | { status: 'expired' }
  | { status: 'error'; error: string }

export interface RenameResult {
  ok: boolean
  /** the new absolute path when ok */
  path?: string
  error?: string
}

// ── Feedback channel (aidooo.com) ───────────────────────────

/** uploaded attachment metadata, referenced by the submit payload */
export interface FeedbackAttachmentMeta {
  name: string
  /** relative URL on aidooo.com (/feedback-uploads/...) */
  url: string
  kind: 'image' | 'file'
  size: number
}

/** renderer→main submit payload: device id + diagnostics + the form itself */
export interface FeedbackSubmitPayload {
  /** 16-hex device id (renderer-owned, localStorage-anchored) */
  mid: string
  /** 'bug' | 'suggestion' | 'other' */
  type: string
  content: string
  attachments: FeedbackAttachmentMeta[]
  /** diagnostics JSON string (version/ua/log tail) */
  logJson: string
  appVersion?: string
  os?: string
  osVer?: string
  arch?: string
}

export interface FeedbackSubmitResult {
  ok: boolean
  id?: string
  status?: string
  /** true when the failure looks like "no network" (renderer offers a draft) */
  offline?: boolean
  error?: string
}

export interface FeedbackUploadResult {
  ok: boolean
  name?: string
  url?: string
  kind?: 'image' | 'file'
  size?: number
  error?: string
}

// ── Project-related APIs (P1) ────────────────────────────────

export interface ProjectSummaryEntry {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  fileCount: number
  lastActiveAt: string
  isDefault: boolean
  /** P4 folder project: absolute directory this project is bound to */
  rootPath?: string
}

export interface TimelineEntryItem {
  filePath: string
  fileName: string
  chatId: string
  ts: string
  role: 'user' | 'assistant'
  preview: string
  seq: number
}

export interface ProjectHomeApi {
  /** list all projects (with file count + last-active time) */
  listProjects(): Promise<ProjectSummaryEntry[]>
  /** list existing files currently belonging to a project */
  listFiles(projectId: string): Promise<string[]>
  /** create a project */
  createProject(name: string, rootPath?: string): Promise<ProjectSummaryEntry>
  /** rename a project */
  renameProject(id: string, name: string): Promise<void>
  /** bind a project to a local folder (查看文件 on a folder-less project) */
  setProjectRoot(id: string, rootPath: string): Promise<void>
  /** soft-delete a project */
  deleteProject(id: string): Promise<void>
  /** move a file into the given project */
  /** P4: OS directory picker for binding a new project; null = cancelled */
  pickFolder(): Promise<string | null>
  moveFile(filePath: string, projectId: string): Promise<void>
  /** fetch the project timeline */
  getTimeline(projectId: string, limit?: number): Promise<TimelineEntryItem[]>
}

// ── Folder tree (home "Folders" panel: the default save folder plus any folder the user added) ──

export interface FolderRoot {
  path: string
  /** folder name shown on the root row */
  name: string
  /** false when the folder does not exist and cannot be created, or is read-only */
  usable: boolean
  /** the folder exists and can be listed (a read-only or unplugged root is still shown) */
  readable: boolean
  /** an added folder: can be taken off the list; the default save folder cannot */
  removable: boolean
}

export interface FolderEntry {
  path: string
  name: string
  mtimeMs: number
  /** whether it contains at least one visible sub-folder (drives the expand chevron) */
  hasSubfolders: boolean
}

/** a document file listed by the tree (same shape as the home recents rows) */
export interface FileEntry {
  path: string
  name: string
  /** lowercased extension without the dot */
  ext: string
  mtimeMs: number
  sizeBytes: number
  starred: boolean
  /** the path failed to stat */
  missing?: boolean
}

export interface FolderListing {
  dir: string
  folders: FolderEntry[]
  /** supported document files directly inside `dir`, newest first */
  files: FileEntry[]
  /** the directory could not be read (deleted or moved outside the app) */
  missing?: boolean
}

/** what to do when a moved item's name already exists in the target */
export type MoveConflictPolicy = 'ask' | 'replace' | 'keepBoth' | 'skip'

export interface MoveResult {
  /** old path → new path for everything that moved */
  moved: Array<{ from: string; to: string }>
  /** items skipped because the name exists in the target (policy 'ask'/'skip') */
  conflicts: string[]
  /** items that failed for another reason */
  failed: Array<{ path: string; error: string }>
}

export const HOME_CHANNELS = {
  openHelp: 'home:open-help',
  recents: 'home:recents',
  searchFiles: 'home:search-files',
  rerankSearch: 'home:rerank-search',
  getFileSearchSettings: 'home:get-file-search-settings',
  setFileSearchSettings: 'home:set-file-search-settings',
  testFileSearchRerank: 'home:test-file-search-rerank',
  starred: 'home:starred',
  statPaths: 'home:stat-paths',
  toggleStar: 'home:toggle-star',
  unstarPaths: 'home:unstar-paths',
  starFolderFiles: 'home:star-folder-files',
  starredGroups: 'home:starred-groups',
  setStarredGroup: 'home:set-starred-group',
  openPath: 'home:open-path',
  browse: 'home:browse',
  newDoc: 'home:new-doc',
  newSheet: 'home:new-sheet',
  newSlide: 'home:new-slide',
  newMarkdown: 'home:new-markdown',
  newHtml: 'home:new-html',
  // LOCAL(2026-12-03, main@3ac661d35): chaMind
  newChamind: 'home:new-chamind',
  // 上游 #3104: 新建 whiteboard
  newWhiteboard: 'home:new-whiteboard',
  newPdf: 'home:new-pdf',
  listPendingUntitled: 'home:list-pending-untitled',
  restorePendingUntitled: 'home:restore-pending-untitled',
  discardPendingUntitled: 'home:discard-pending-untitled',
  removeRecent: 'home:remove-recent',
  revealPath: 'home:reveal-path',
  renameFile: 'home:rename-file',
  duplicateFile: 'home:duplicate-file',
  deleteFiles: 'home:delete-files',
  openTrash: 'home:open-trash',
  folderRoots: 'home:folder-roots',
  // LOCAL 兼容通道：编辑器 Files pane 桥（files-pane-bridge）仍硬编码旧单根通道，
  // 上游 #757 改多根 folderRoots 后主进程必须继续注册旧名，否则六端 Files pane 根目录查询全断
  folderRoot: 'home:folder-root',
  addFolderRoot: 'home:folder-root-add',
  dropFolderRoots: 'home:folder-root-drop',
  removeFolderRoot: 'home:folder-root-remove',
  listFolder: 'home:folder-list',
  createFolder: 'home:folder-create',
  renameFolder: 'home:folder-rename',
  movePaths: 'home:move-paths',
  deleteFolder: 'home:folder-delete',
  folderChanged: 'home:folder-changed',
  getLanguage: 'home:get-language',
  setLanguage: 'home:set-language',
  getUpdateChannel: 'home:get-update-channel',
  setUpdateChannel: 'home:set-update-channel',
  getAutoUpdateCheck: 'home:get-auto-update-check',
  setAutoUpdateCheck: 'home:set-auto-update-check',
  getSilentInstallUpdate: 'home:get-silent-install-update',
  setSilentInstallUpdate: 'home:set-silent-install-update',
  accountStatus: 'home:account-status',
  accountLogin: 'home:account-login',
  accountLoginEvent: 'home:account-login-event',
  openSettings: 'home:open-settings',
  accountLoginOpenUrl: 'home:account-login-open-url',
  openExternal: 'home:open-external',
  accountLogout: 'home:account-logout',
  // LOCAL(2026-11-26, base 6a64fc750): WeChat scan-code login channels
  wxStatus: 'home:wx-status',
  wxQrStart: 'home:wx-qr-start',
  wxPoll: 'home:wx-poll',
  wxProfileQr: 'home:wx-profile-qr',
  wxLogout: 'home:wx-logout',
  getAppVersion: 'home:get-app-version',
  feedbackProbe: 'home:feedback-probe',
  feedbackUpload: 'home:feedback-upload',
  feedbackSubmit: 'home:feedback-submit',
  openChat: 'home:open-chat',
  onboardingSeen: 'home:onboarding-seen',
  setOnboardingSeen: 'home:set-onboarding-seen',
  setOnboardingOnScreen: 'home:set-onboarding-on-screen',
  getTheme: 'home:get-theme',
  setTheme: 'home:set-theme',
  getDocumentTheme: 'home:get-document-theme',
  setDocumentTheme: 'home:set-document-theme',
  getAutoSaveDefault: 'home:get-auto-save-default',
  setAutoSaveDefault: 'home:set-auto-save-default',
  getCsvImportLimit: 'home:get-csv-import-limit',
  setCsvImportLimit: 'home:set-csv-import-limit',
  getTabSleepEnabled: 'home:get-tab-sleep-enabled',
  setTabSleepEnabled: 'home:set-tab-sleep-enabled',
  getStayOnHome: 'home:get-stay-on-home',
  setStayOnHome: 'home:set-stay-on-home',
  getRestoreLastSession: 'home:get-restore-last-session',
  setRestoreLastSession: 'home:set-restore-last-session',
  getExcludedFolders: 'home:get-excluded-folders',
  setExcludedFolders: 'home:set-excluded-folders',
  pickExcludedFolder: 'home:pick-excluded-folder',
  getMcpStatus: 'home:get-mcp-status',
  setMcpSettings: 'home:set-mcp-settings',
  getMcpLogs: 'home:get-mcp-logs',
  clearMcpLogs: 'home:clear-mcp-logs',
  openMcpLogFile: 'home:open-mcp-log-file',
  getAnalyticsEnabled: 'home:get-analytics-enabled',
  setAnalyticsEnabled: 'home:set-analytics-enabled',
  getAuthorName: 'home:get-author-name',
  getLegacyImportPrompt: 'home:get-legacy-import-prompt',
  setLegacyImportPrompt: 'home:set-legacy-import-prompt',
  getPdfDefaultZoom: 'home:get-pdf-default-zoom',
  setPdfDefaultZoom: 'home:set-pdf-default-zoom',
  setAuthorName: 'home:set-author-name',
  getAiPanelPrefs: 'home:get-ai-panel-prefs',
  setAiPanelPrefs: 'home:set-ai-panel-prefs',
  getDefaultSaveDir: 'home:get-default-save-dir',
  getDefaultAppStatus: 'home:get-default-app-status',
  setDefaultApp: 'home:set-default-app',
  pickDefaultSaveDir: 'home:pick-default-save-dir',
  openGitHubRepo: 'home:open-github-repo',
  githubStars: 'home:github-stars',
  starPromptShouldShow: 'home:star-prompt-should-show',
  starPromptAction: 'home:star-prompt-action',
  cloudProjects: 'home:cloud-projects',
  cloudProjectsCached: 'home:cloud-projects-cached',
  openCloudProject: 'home:open-cloud-project',
  chatSessionsLoad: 'home:chat-sessions-load',
  chatSessionsSave: 'home:chat-sessions-save',
  systemFileSearch: 'home:system-file-search',
  // knowledge-base ask panel (upstream #1915/#1940; handlers live in the shell main)
  kbList: 'home:kb-list',
  kbSearch: 'home:kb-search',
  kbRead: 'home:kb-read',
  kbCreateDocument: 'home:kb-create-document',
} as const

export const PROJECT_CHANNELS = {
  list: 'project:list',
  files: 'project:files',
  create: 'project:create',
  pickFolder: 'project:pickFolder',
  rename: 'project:rename',
  setRoot: 'project:setRoot',
  delete: 'project:delete',
  moveFile: 'project:moveFile',
  timeline: 'project:timeline',
} as const
