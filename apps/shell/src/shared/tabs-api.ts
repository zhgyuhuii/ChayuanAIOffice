// LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器 tab 类型；R49 上游 #3104 增 whiteboard
export type TabKind =
  | 'home'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'pdf'
  | 'markdown'
  | 'html'
  | 'chamind'
  | 'whiteboard'
  | 'help'

/** a tab that holds a document — every kind except the Home screen and the in-app manual */
export type DocumentTabKind = Exclude<TabKind, 'home' | 'help'>

/** one open tab in the top tab strip; Home is always id 'home' and not closable */
export interface TabSummary {
  id: string
  kind: TabKind
  title: string
  closable: boolean
  active: boolean
  /** docked into the Home right pane (「已停靠」): paints at the mirrored
   *  pane rect while Home is active; clicking it in the strip pops it full */
  docked?: boolean
  /** absolute path behind the tab; absent while the document is untitled */
  filePath?: string
  /** renderer released to free memory; reopens its file when shown */
  dormant?: boolean
  /** excluded from sleeping (tab context menu) */
  pinned?: boolean
}

/**
 * One document open in an editor tab, as reported to the MCP `open_documents`
 * tool. Unlike `TabSummary` this excludes Home and chrome-free Present tabs (no
 * file, nothing an agent could read or close) and carries the unsaved-changes
 * state, which the shell resolves per family.
 */
export interface OpenDocumentTab {
  id: string
  kind: DocumentTabKind
  title: string
  filePath?: string
  active: boolean
  dirty: boolean

}

export interface TabsApi {
  list(): Promise<TabSummary[]>
  activate(id: string): Promise<void>
  close(id: string): Promise<void>
  /**
   * pop up the native tab context menu (close / close others / close left /
   * close right / close all) at (x, y) in window CSS coordinates for the
   * given tab. Native because the content area below the strip is a
   * WebContentsView that would cover any DOM dropdown.
   */
  showTabContextMenu(x: number, y: number, tabId: string): Promise<void>
  /**
   * pop up the native "all tabs" list menu at (x, y) in window CSS coordinates.
   * Native because the content area below the strip is a WebContentsView that
   * would cover any DOM dropdown rendered by the shell.
   */
  showMenu(x: number, y: number): Promise<void>
  /**
   * pop up the native "+" new-file menu (new doc/sheet/slides, open local
   * file) at (x, y) in window CSS coordinates. Native for the same reason
   * as showMenu.
   */
  showNewMenu(x: number, y: number): Promise<void>
  /**
   * pop up the native per-tab context menu (Open in New Window / Close) at
   * (x, y) in window CSS coordinates. Native for the same reason as showMenu.
   */
  showTabMenu(id: string, x: number, y: number): Promise<void>
  /** detach a document tab into its own window ("Open in New Window") */
  detach(id: string): Promise<void>
  /**
   * Tear a tab off mid-drag: the tab leaves the strip and its live view lands
   * in a new window placed so that (screenX, screenY) — the pointer — sits in
   * the window's title bar. The window is shown without taking focus so the
   * shell keeps receiving the held pointer's moves. False when the tab cannot
   * be torn off (Home, Present tabs, a tab mid close-prompt).
   */
  tearOff(id: string, screenX: number, screenY: number): Promise<boolean>
  /** move the torn-off window to follow the still-held pointer */
  dragTornWindow(screenX: number, screenY: number): void
  /**
   * the held pointer came back over the strip: put the torn-off tab back at
   * `index` (Home stays pinned at 0) and end the tear-off
   */
  dockTornWindow(index: number): Promise<void>
  /** the pointer was released: the torn-off window becomes a normal detached window */
  endTornDrag(): Promise<void>
  /**
   * A detached window is being dragged natively over the strip (or left it:
   * null). `x` is in window CSS coordinates; the strip draws an insertion
   * indicator there and answers with reportDockIndex.
   */
  onDockPreview(handler: (preview: { x: number } | null) => void): () => void
  /** the insertion slot the strip computed for the last dock preview */
  reportDockIndex(index: number): void
  /**
   * pop up the application menu (File / Edit / View …) at (x, y). Windows and
   * Linux hide the native menu bar under the tab strip; macOS keeps the
   * system menu bar and never shows the button.
   */
  showAppMenu(x: number, y: number): Promise<void>
  /** move a tab to a new index in the strip; Home stays pinned at index 0 */
  reorder(id: string, toIndex: number): Promise<void>
  /** subscribe to tab list changes (open/close/activate/title updates); returns unsubscribe */
  onChanged(handler: (tabs: TabSummary[]) => void): () => void
  /**
   * fire-and-forget: a pointerdown landed on the shell chrome (tab strip).
   * Document tabs are sibling WebContentsViews that see neither the event nor
   * a focus change, so the shell relays it for them to dismiss popovers.
   */
  notifyChromePressed(): void
  /** the main-process broadcast that notifyChromePressed (and a window drag)
   * triggers; the shell's own popovers subscribe so a title-bar drag — which
   * produces no DOM event — still dismisses them */
  onChromePressed(handler: () => void): () => void
  /**
   * fire-and-forget: show/hide the home tree beside document tabs. When on,
   * the main process insets every document WebContentsView by the home
   * sidebar's width so the shell's own tree strip stays visible to its left.
   */
  setTreeInset(visible: boolean): void
  /**
   * fire-and-forget: the user dragged the home tree splitter — the editor
   * views' left inset follows this width live.
   */
  setTreeWidth(px: number): void
  /**
   * fire-and-forget: show/hide the home files pane (right drawer) beside
   * document tabs — the right-side twin of setTreeInset. When on, the main
   * process insets every document WebContentsView by the pane's width so the
   * pane (part of the shell DOM the views otherwise cover) stays visible.
   */
  setFilesInset(visible: boolean): void
  /**
   * fire-and-forget: a shell modal (settings) needs the whole window. Shell
   * DOM always paints beneath the editor WebContentsViews, so the main
   * process hides the active editor view for the modal's lifetime.
   */
  setShellModalOpen(open: boolean): void
  /** subscribe to main process requesting inline rename of a tab */
  onStartRename?(handler: (id: string) => void): () => void
}

export const TABS_CHANNELS = {
  list: 'tabs:list',
  activate: 'tabs:activate',
  close: 'tabs:close',
  showTabContextMenu: 'tabs:show-tab-context-menu',
  showMenu: 'tabs:show-menu',
  showNewMenu: 'tabs:show-new-menu',
  showTabMenu: 'tabs:show-tab-menu',
  detach: 'tabs:detach',
  tearOff: 'tabs:tear-off',
  dragTornWindow: 'tabs:drag-torn-window',
  dockTornWindow: 'tabs:dock-torn-window',
  endTornDrag: 'tabs:end-torn-drag',
  dockPreview: 'tabs:dock-preview',
  dockIndex: 'tabs:dock-index',
  showAppMenu: 'tabs:show-app-menu',
  reorder: 'tabs:reorder',
  changed: 'tabs:changed',
  chromePressed: 'tabs:chrome-pressed',
  treeInset: 'tabs:tree-inset',
  treeWidth: 'tabs:tree-width',
  filesInset: 'tabs:files-inset',
  shellModal: 'tabs:shell-modal',
  startRename: 'tabs:start-rename',
} as const

/// 自绘窗口控制（Windows/Linux 用；macOS 用原生红绿灯，web/dsh 无窗口概念）
export const WINDOW_CHANNELS = {
  minimize: 'window:minimize',
  toggleMaximize: 'window:toggle-maximize',
  close: 'window:close',
  isMaximized: 'window:is-maximized',
  maximizeChanged: 'window:maximize-changed',
} as const

export interface WindowControlsApi {
  /** 仅 Windows/Linux electron 为 true；macOS 走原生红绿灯，web/dsh 无此 API */
  readonly controls: boolean
  readonly platform: string
  minimize(): void
  toggleMaximize(): void
  close(): void
  isMaximized(): Promise<boolean>
  onMaximizeChange(callback: (maximized: boolean) => void): () => void
}
