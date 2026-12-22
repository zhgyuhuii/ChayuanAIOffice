import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { FileBadge } from './file-badge'
import { VoiceTabButton } from './voice/shell-entry'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement } from 'react'
import type { TabsApi, TabSummary, WindowControlsApi } from '../../shared/tabs-api'
import { TEAR_OFF_SLACK, insertionIndexForX, isBeyondBand } from '../../shared/tab-drag-geometry'
import { notifyFilesChanged } from './file-events'
import { useI18n } from './locale'
import { FILES_PANE_WIDTH, getHomeLayout, onHomeLayoutChange, setHomeLayout } from './home-layout'
import tabIconDocx from '@chaoffice/ui/file-tiles/file-docx.svg'
import tabIconXlsx from '@chaoffice/ui/file-tiles/file-xlsx.svg'
import tabIconPptx from '@chaoffice/ui/file-tiles/file-pptx.svg'
import tabIconMd from '@chaoffice/ui/file-tiles/file-md.svg'
import tabIconPdf from '@chaoffice/ui/file-tiles/file-pdf.svg'
import tabIconHtml from '@chaoffice/ui/file-tiles/file-html.svg'
// LOCAL(2026-12-03, main@3ac661d35): chaMind tab 图标
import tabIconMind from '@chaoffice/ui/file-tiles/file-mind.svg'
import tabIconLogo from './assets/logo.png'

declare global {
  interface Window {
    chaOfficeTabs: TabsApi
    chaOfficeWindow?: WindowControlsApi
  }
}

/** 自绘窗口控制：Windows/Linux 标题栏隐藏后的 最小化/最大化/关闭，与 tab 条同行。
 *  macOS 用原生红绿灯、web/dsh 无窗口概念——preload 的 controls=false 时不出现在 DOM。 */
function WindowControls({ side }: { side: 'left' | 'right' }): ReactElement | null {
  const { t } = useI18n()
  const [maximized, setMaximized] = useState(false)
  const controls = window.chaOfficeWindow
  useEffect(() => {
    if (!controls?.controls) return
    void controls.isMaximized().then(setMaximized)
    return controls.onMaximizeChange(setMaximized)
  }, [controls])
  if (!controls?.controls) {
    // macOS 原生红绿灯占左侧同一格：留一个与自绘三键等宽的空占位，
    // tab 条首元素不得滑进灯下（win/linux 走上面的自绘分支）。
    if (side === 'left' && controls?.platform === 'darwin') {
      return <div className="win-controls side-left mac-native-spacer" aria-hidden="true" />
    }
    return null
  }
  return (
    <div className={`win-controls side-${side}`}>
      <button
        className="win-control-btn"
        title={t('winMinimize')}
        aria-label={t('winMinimize')}
        onClick={() => window.chaOfficeWindow?.minimize()}
      >
        <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
          <path d="M1.5 5.5h8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      </button>
      <button
        className="win-control-btn"
        title={maximized ? t('winRestore') : t('winMaximize')}
        aria-label={maximized ? t('winRestore') : t('winMaximize')}
        onClick={() => window.chaOfficeWindow?.toggleMaximize()}
      >
        {maximized ? (
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
            <path d="M3 3V1.5h6.5V8H8" stroke="currentColor" strokeWidth="1.1" />
            <rect x="1.5" y="3" width="6.5" height="6.5" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        ) : (
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
            <rect x="1.5" y="1.5" width="8" height="8" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        )}
      </button>
      <button
        className="win-control-btn win-control-close"
        title={t('winClose')}
        aria-label={t('winClose')}
        onClick={() => window.chaOfficeWindow?.close()}
      >
        <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
          <path
            d="M1.5 1.5l8 8m0-8l-8 8"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}

/**
 * Formats hover tooltip for document tab:
 * - Tabs with a saved filePath show the full title on line 1, and the full absolute path on line 2.
 * - Untitled or Home/Help tabs without a filePath show the title alone.
 */
export function formatTabTooltip(tab: TabSummary): string {
  return tab.filePath ? `${tab.title}\n${tab.filePath}` : tab.title
}

/** Panel glyph: outlined window with one side column filled to signal the target pane */
// LOCAL(2026-11-19, main@b4f4499d3): lucide panel-left-close/open glyph shapes
// (ZCode-identical sidebar toggle; visual-consistency project
// docs/plans/2026-11-19-zcode-ui-consistency.md). Path data from lucide (ISC).
function PaneToggleIcon({ side }: { side: 'left' | 'right' }): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d={side === 'left' ? 'M9 3v18' : 'M15 3v18'} stroke="currentColor" strokeWidth="1.5" />
      {side === 'left' ? (
        <path
          d="m16 15-3-3 3-3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="m8 9-3 3 3 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

function DocIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px
  return <img src={tabIconDocx} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

function SheetIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px
  return <img src={tabIconXlsx} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

function PdfIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px
  return <img src={tabIconPdf} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

function HelpIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <rect width="240" height="240" rx="48" fill="#7C5CE0" />
      <path
        d="M120 176c-6.6 0-12-5.2-12-11.6 0-6.5 5.4-11.7 12-11.7s12 5.2 12 11.7c0 6.4-5.4 11.6-12 11.6zm-9.6-34.9c0-16.2 19.2-19.1 19.2-30.4 0-5.6-4.4-9.3-10.6-9.3-6.5 0-11 3.4-13.3 8.7-1.5 3.5-5.1 5.4-8.9 4.6l-8.7-1.8c-4.7-1-7.6-5.7-6.2-10.2C86.5 88.7 99.6 79 119.6 79c20.7 0 34.3 12.3 34.3 29.6 0 23.7-24.4 26.6-24.4 39.4 0 2.5-2.1 4.4-4.7 4.4h-10.1c-2.6 0-4.7-1.9-4.7-4.4z"
        fill="#fff"
      />
    </svg>
  )
}

const IS_MAC = navigator.platform.toLowerCase().includes('mac')

function HomeIcon() {
  // 首页 tab = 品牌位：产品 logo（名称在 tab 标题处按语言取 brandName）
  return <img src={tabIconLogo} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

function SlideIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px
  return <img src={tabIconPptx} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

/* same artwork as the home screen's file-md.svg asset */
function MarkdownIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px — same artwork family as the home screen badge
  return <img src={tabIconMd} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

// LOCAL(2026-12-03, main@3ac661d35): chaMind tab 图标
function MindIcon() {
  return <img src={tabIconMind} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

function HtmlIcon() {
  // 单字形品牌瓦片（与 OS 关联图标同源 SVG），方形 16px
  return <img src={tabIconHtml} style={{ height: 16, width: 'auto' }} alt="" aria-hidden="true" />
}

const KIND_ICON: Record<TabSummary['kind'], ReactElement> = {
  home: <HomeIcon />,
  docs: <DocIcon />,
  sheets: <SheetIcon />,
  slides: <SlideIcon />,
  pdf: <PdfIcon />,
  markdown: <MarkdownIcon />,
  html: <HtmlIcon />,
  // LOCAL(2026-12-03, main@3ac661d35): chaMind tab 图标
  chamind: <MindIcon />,
  // 上游 #3104: whiteboard tab 图标（复用本地 FileBadge）
  whiteboard: <FileBadge ext="whiteboard" size={18} />,
  help: <HelpIcon />,
}

/**
 * Extension of a path's last segment, without the dot ('' when it has none).
 * Read off the basename: a dot in a directory name is not an extension, and
 * taking 'v2\Notes' from C:\Users\me.v2\Notes built a rename target that
 * renameFile could not resolve.
 */
export function fileExtension(filePath: string): string {
  const name = filePath.slice(Math.max(filePath.lastIndexOf('\\'), filePath.lastIndexOf('/')) + 1)
  const dot = name.lastIndexOf('.')
  return dot > -1 ? name.slice(dot + 1) : ''
}

// a trailing dot counts: "note." must reach the shell's own rejection, not become "note..md"
function hasExtension(name: string): boolean {
  return name.lastIndexOf('.') > -1
}

/** An extensionless name keeps the current extension; a typed one is taken verbatim (note.md -> note.txt). */
export function renamedFileName(currentPath: string, typedName: string): string {
  if (hasExtension(typedName)) return typedName
  const ext = fileExtension(currentPath)
  return ext ? `${typedName}.${ext}` : typedName
}

export function TabBar() {
  const { t } = useI18n()
  const layout = useSyncExternalStore(onHomeLayoutChange, getHomeLayout)
  const [tabs, setTabs] = useState<TabSummary[]>([])
  const stripRef = useRef<HTMLDivElement>(null)

  // Double-click a file tab to rename the underlying file inline (Home's row
  // rename, one tab over): the input prefills the base name, Enter/blur commits
  // through the same renameFile IPC (title syncs via tabManager.renameTabFile),
  // Escape cancels. Home tabs and untitled documents cannot be renamed.
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null)
  const renamingRef = useRef(renaming)
  renamingRef.current = renaming
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  /** open the inline rename box on a file tab (double-click, or "Rename" in the tab menu) */
  const beginRename = (tab: TabSummary) => {
    if (tab.id === 'home' || !tab.filePath) return
    // whole name, extension included: only the shell may change an extension
    setRenaming({ id: tab.id, value: tab.title })
  }
  const beginRenameRef = useRef(beginRename)
  beginRenameRef.current = beginRename
  useEffect(
    () =>
      window.chaOfficeTabs.onStartRename?.((id) => {
        const tab = tabsRef.current.find((candidate) => candidate.id === id)
        if (tab) beginRenameRef.current(tab)
      }),
    [],
  )
  const commitRename = () => {
    const r = renamingRef.current
    renamingRef.current = null
    setRenaming(null)
    if (!r) return
    const tab = tabsRef.current.find((tb) => tb.id === r.id)
    const value = r.value.trim()
    if (!tab?.filePath || !value) return
    const newName = renamedFileName(tab.filePath, value)
    if (newName === tab.title) return
    void window.chaOffice.renameFile(tab.filePath, newName).then((result) => {
      if (!result.ok) window.alert(result.error ?? t('renameFailed'))
      // Home shares this renderer and only re-pulls on window focus, which the
      // rename input already holds: tell it the recents / folder rows moved.
      else notifyFilesChanged()
    })
  }

  // Chrome-style drag-to-reorder: the grabbed tab tracks the pointer 1:1 while
  // its neighbours slide aside live; the final order is committed on release.
  // Leaving the strip vertically tears the tab off into its own window, which
  // then follows the still-held pointer; coming back over the strip docks it.
  interface DragInfo {
    pointerId: number
    id: string
    from: number
    startX: number
    /** viewport-x left edge + width of every tab, sampled at drag start */
    lefts: number[]
    widths: number[]
    /** the strip's vertical band, sampled at drag start (tear-off threshold) */
    stripTop: number
    stripBottom: number
    target: number
    started: boolean
    /** tear-off requested, main has not answered yet */
    tearing: boolean
    /** the tab is a window now; moves steer it, release lets it go */
    torn: boolean
  }
  const dragRef = useRef<DragInfo | null>(null)
  const [dragVisual, setDragVisual] = useState<{
    id: string
    dx: number
    from: number
    target: number
    width: number
  } | null>(null)
  // a detached window is being dragged over the strip: insertion indicator x
  // (strip-relative) — the main process asks, this strip answers with the slot
  const [dockX, setDockX] = useState<number | null>(null)

  const tabRects = () =>
    Array.from(stripRef.current?.querySelectorAll<HTMLElement>('.tab-item') ?? [], (el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, width: r.width }
    })

  const finishDrag = (pointerId: number, commit: boolean) => {
    const drag = dragRef.current
    if (!drag || pointerId !== drag.pointerId) return
    dragRef.current = null
    if (drag.torn) {
      // release: the window under the pointer stays where it is and takes focus
      void window.chaOfficeTabs.endTornDrag()
      return
    }
    // released while main is still creating the window: the tearOff callback
    // sees no drag and ends the drag itself
    if (drag.tearing) return
    if (!drag.started) {
      // plain click: the in-view scroll was suppressed while the press was
      // held (dragRef was set), so honor it now that the press is over
      stripRef.current
        ?.querySelector('.tab-item.active')
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
      return
    }
    setDragVisual(null)
    if (commit && drag.target !== drag.from) {
      // optimistic local reorder so clearing the transforms causes no flash;
      // the main-process broadcast arrives with the identical order
      setTabs((prev) => {
        // look the tab up by id — the list may have changed mid-drag (e.g.
        // Cmd+W), which would make the indices captured at pointer-down stale
        const fromIdx = prev.findIndex((tb) => tb.id === drag.id)
        if (fromIdx < 0) return prev
        const next = [...prev]
        const [moved] = next.splice(fromIdx, 1)
        next.splice(Math.min(Math.max(drag.target, 1), next.length), 0, moved)
        return next
      })
      void window.chaOfficeTabs.reorder(drag.id, drag.target)
    }
  }

  useEffect(() => {
    void window.chaOfficeTabs.list().then(setTabs)
    return window.chaOfficeTabs.onChanged(setTabs)
  }, [])

  // document tabs are sibling WebContentsViews: they see neither this press
  // nor a focus change, so relay it for them to dismiss open popovers
  useEffect(() => {
    const notify = (): void => window.chaOfficeTabs.notifyChromePressed?.()
    document.addEventListener('pointerdown', notify, true)
    return () => document.removeEventListener('pointerdown', notify, true)
  }, [])

  // mirror the home tree's visibility and width into the main process: document
  // views inset by the sidebar so the tree strip stays visible beside them
  // (the sidebar itself is the shell document, always rendered underneath).
  // The same width feeds --tree-width for tabbar.css's .doc-active clip-path —
  // it must track live or a user-resized strip gets cut at the stale default,
  // taking the divider and drag handle with it. The right-side files pane gets
  // the same treatment (--files-width + setFilesInset) so it also stays
  // visible beside an editor instead of hiding under the view.
  useEffect(() => {
    if (!('chaOfficeTabs' in window)) return
    const send = (): void => {
      const layout = getHomeLayout()
      window.chaOfficeTabs.setTreeInset(!layout.leftCollapsed)
      window.chaOfficeTabs.setTreeWidth(layout.sidebarWidth)
      document.documentElement.style.setProperty(
        '--tree-width',
        layout.leftCollapsed ? '0px' : `${layout.sidebarWidth}px`,
      )
      window.chaOfficeTabs.setFilesInset?.(!layout.rightCollapsed)
      document.documentElement.style.setProperty(
        '--files-width',
        layout.rightCollapsed ? '0px' : `${FILES_PANE_WIDTH}px`,
      )
    }
    send()
    return onHomeLayoutChange(send)
  }, [])

  // if the dragged tab is closed mid-drag (e.g. Cmd+W) its element unmounts
  // and pointerup/pointercancel never fire — clear the drag state ourselves
  useEffect(() => {
    const drag = dragRef.current
    // a torn-off tab leaves the list by design and its drag goes on
    if (drag && !drag.torn && !drag.tearing && !tabs.some((t) => t.id === drag.id)) {
      dragRef.current = null
      setDragVisual(null)
    }
  }, [tabs])

  // A detached window dragged over this strip: place the insertion indicator
  // at the slot under the pointer and tell main which slot that is.
  useEffect(() => {
    return window.chaOfficeTabs.onDockPreview?.((preview) => {
      const strip = stripRef.current
      if (!preview || !strip) {
        setDockX(null)
        return
      }
      const rects = tabRects()
      const index = insertionIndexForX(rects, preview.x)
      window.chaOfficeTabs.reportDockIndex(index)
      const stripLeft = strip.getBoundingClientRect().left - strip.scrollLeft
      const slot = rects[index]
      const last = rects[rects.length - 1]
      const edge = slot ? slot.left : last ? last.left + last.width : preview.x
      setDockX(Math.round(edge - stripLeft))
    })
  }, [])

  /** pointer moves during a drag, delivered to the strip (it holds the capture) */
  const handleDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || event.pointerId !== drag.pointerId) return
    if (drag.torn) {
      window.chaOfficeTabs.dragTornWindow(event.screenX, event.screenY)
      // back over the strip: the window folds back into a tab at the pointer's slot
      if (!isBeyondBand(event.clientY, drag.stripTop, drag.stripBottom, 0)) {
        dragRef.current = null
        void window.chaOfficeTabs.dockTornWindow(insertionIndexForX(tabRects(), event.clientX))
      }
      return
    }
    if (drag.tearing) return
    let dx = event.clientX - drag.startX
    // 4px dead zone so plain clicks never wiggle the tab
    if (!drag.started) {
      if (Math.abs(dx) < 4 && Math.abs(event.clientY - (drag.stripTop + drag.stripBottom) / 2) < 4)
        return
      // re-sample geometry the moment the drag really starts — the
      // pointer-down activation re-renders and could have moved tabs
      const rects = tabRects()
      drag.lefts = rects.map((r) => r.left)
      drag.widths = rects.map((r) => r.width)
      drag.started = true
    }
    // far enough above or below the strip: tear the tab off into its own window
    if (isBeyondBand(event.clientY, drag.stripTop, drag.stripBottom, TEAR_OFF_SLACK)) {
      drag.tearing = true
      const { screenX, screenY, pointerId } = event
      void window.chaOfficeTabs.tearOff(drag.id, screenX, screenY).then((ok) => {
        const current = dragRef.current
        if (!current || current.pointerId !== pointerId) {
          // released meanwhile: let the window go (it exists only when ok)
          if (ok) void window.chaOfficeTabs.endTornDrag()
          return
        }
        current.tearing = false
        if (!ok) return
        current.torn = true
        setDragVisual(null)
      })
      return
    }
    // keep the tab inside the strip; slot 0 (Home) is off limits
    const last = drag.lefts.length - 1
    const minDx = drag.lefts[1] - drag.lefts[drag.from]
    const maxDx =
      drag.lefts[last] + drag.widths[last] - drag.widths[drag.from] - drag.lefts[drag.from]
    dx = Math.min(Math.max(dx, minDx), Math.max(minDx, maxDx))
    // Chrome's rule: swap once the grabbed tab's leading edge crosses
    // a neighbour's midpoint (the clamped center can only ever *touch*
    // the first slot's midpoint, so edge-based tests have no dead spot)
    const draggedLeft = drag.lefts[drag.from] + dx
    const draggedRight = draggedLeft + drag.widths[drag.from]
    let target = drag.from
    for (let i = 1; i < drag.from; i++) {
      if (draggedLeft < drag.lefts[i] + drag.widths[i] / 2) {
        target = i
        break
      }
    }
    for (let i = last; i > drag.from; i--) {
      if (draggedRight > drag.lefts[i] + drag.widths[i] / 2) {
        target = i
        break
      }
    }
    drag.target = target
    setDragVisual({
      id: drag.id,
      dx,
      from: drag.from,
      target,
      width: drag.widths[drag.from],
    })
  }

  // Trackpads scroll the strip natively; map a mouse's vertical wheel to
  // horizontal scrolling. Native listener because React registers wheel as
  // passive, which forbids preventDefault.
  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    const onWheel = (event: WheelEvent) => {
      if (strip.scrollWidth <= strip.clientWidth) return
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      event.preventDefault()
      strip.scrollLeft += event.deltaY
    }
    strip.addEventListener('wheel', onWheel, { passive: false })
    return () => strip.removeEventListener('wheel', onWheel)
  }, [])

  // Home sticks at the strip's start (genoffice#2990): scrolling a tab into
  // view keeps it clear of Home instead of parking it underneath. The tabs
  // arrive after mount, so this waits for Home to be in the strip.
  const hasHome = tabs.some((tab) => tab.kind === 'home')
  useEffect(() => {
    const strip = stripRef.current
    const home = strip?.querySelector<HTMLElement>('.tab-item.tab-home')
    if (!strip || !home) return
    const pad = (): void => {
      // the strip's 8px edge padding, Home, and the 3px gap after it
      strip.style.scrollPaddingInlineStart = `${home.offsetWidth + 11}px`
    }
    pad()
    const observer = new ResizeObserver(pad)
    observer.observe(home)
    return () => observer.disconnect()
  }, [hasHome])

  // keep the active tab in view — new tabs open at the far end of the strip
  const activeId = tabs.find((tab) => tab.active)?.id
  useEffect(() => {
    // pointer-down activation runs while the user is pressing that tab — it is
    // already visible, and scrolling the strip mid-press would invalidate the
    // drag geometry sampled at pointer-down
    if (dragRef.current) return
    stripRef.current
      ?.querySelector('.tab-item.active')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [activeId])

  const platform = window.chaOfficeWindow?.platform ?? ''
  const controlSide = platform === 'darwin' ? 'left' : 'right'
  return (
    <div className="tab-bar">
      {controlSide === 'left' && <WindowControls side="left" />}
      <div className="tab-bar-drag-spacer" />
      {!IS_MAC && (
        <button
          className="tab-app-menu-btn"
          title={t('appMenu')}
          aria-label={t('appMenu')}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            void window.chaOfficeTabs.showAppMenu(Math.round(rect.left), Math.round(rect.bottom))
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
      {/* Home three-pane toggles: always visible, they only affect the home
          layout (the middle chat pane can never be collapsed) */}
      <button
        className={`tab-pane-toggle${layout.leftCollapsed ? ' collapsed' : ''}`}
        title={t('toggleSidebar')}
        aria-label={t('toggleSidebar')}
        aria-pressed={!layout.leftCollapsed}
        onClick={() => setHomeLayout({ leftCollapsed: !layout.leftCollapsed })}
      >
        <PaneToggleIcon side="left" />
      </button>

      <div
        className={`tab-strip ${dragVisual ? 'dragging' : ''} ${dockX !== null ? 'dock-target' : ''}`}
        ref={stripRef}
        // the strip, not the grabbed tab, owns the pointer capture: a torn-off
        // tab's element unmounts mid-gesture, and the moves must keep coming
        onPointerMove={handleDragMove}
        onPointerUp={(event) => finishDrag(event.pointerId, true)}
        onPointerCancel={(event) => finishDrag(event.pointerId, false)}
        onLostPointerCapture={(event) => finishDrag(event.pointerId, false)}
      >
        {dockX !== null && (
          <div className="tab-dock-indicator" style={{ left: dockX }} aria-hidden="true" />
        )}
        {tabs.map((tab, index) => {
          // live transforms: the grabbed tab tracks the pointer; tabs between
          // the origin and the current target slide aside by the grabbed width
          let dragStyle: CSSProperties | undefined
          if (dragVisual) {
            if (dragVisual.id === tab.id) {
              dragStyle = { transform: `translateX(${dragVisual.dx}px)` }
            } else if (dragVisual.target <= index && index < dragVisual.from) {
              dragStyle = { transform: `translateX(${dragVisual.width}px)` }
            } else if (dragVisual.from < index && index <= dragVisual.target) {
              dragStyle = { transform: `translateX(-${dragVisual.width}px)` }
            }
          }
          return (
            <div
              key={tab.id}
              data-docs-drop-tab-id={tab.kind === 'docs' ? tab.id : undefined}
              className={`tab-item ${tab.kind === 'home' ? 'tab-home' : ''} ${tab.active ? 'active' : ''} ${tab.dormant ? 'tab-dormant' : ''} ${dragVisual?.id === tab.id ? 'drag-source' : ''}`}
              // long file names ellipsize in the strip — hover reveals the
              // full title and where the file is (the close button's own tooltip still wins there)
              title={
                tab.dormant
                  ? `${formatTabTooltip(tab)} (${t('tabSleeping')})`
                  : formatTabTooltip(tab)
              }
              style={dragStyle}
              onAuxClick={(event) => {
                if (event.button !== 1 || !tab.closable) return
                event.preventDefault()
                void window.chaOfficeTabs.close(tab.id)
              }}
              onMouseDown={(event) => {
                // middle button: stop Chromium's autoscroll on the scrollable
                // strip so the tab is still under the pointer at auxclick
                if (event.button === 1) {
                  event.preventDefault()
                  return
                }
                // the strip captures the pointer for dragging, which retargets
                // the derived dblclick to the strip; pointer events carry no
                // click count either, so read it off the compat mousedown
                if (event.button !== 0 || event.detail !== 2) return
                if (tab.id === 'home' || !tab.filePath) return
                if ((event.target as HTMLElement).closest('.tab-close')) return
                if ((event.target as HTMLElement).closest('.tab-rename-input')) return
                // the input mounts and autofocuses inside this dispatch; the
                // default mousedown focus step would blur it straight away
                event.preventDefault()
                beginRename(tab)
              }}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                if ((event.target as HTMLElement).closest('.tab-close')) return
                if ((event.target as HTMLElement).closest('.tab-rename-input')) return
                // Chrome-style: pressing a tab activates it immediately, so
                // activation never depends on the click that a drag would eat
                if (!tab.active) void window.chaOfficeTabs.activate(tab.id)
                if (tab.id === 'home') return
                const strip = stripRef.current
                if (!strip) return
                const rects = tabRects()
                const band = strip.getBoundingClientRect()
                dragRef.current = {
                  pointerId: event.pointerId,
                  id: tab.id,
                  from: index,
                  startX: event.clientX,
                  lefts: rects.map((r) => r.left),
                  widths: rects.map((r) => r.width),
                  stripTop: band.top,
                  stripBottom: band.bottom,
                  target: index,
                  started: false,
                  tearing: false,
                  torn: false,
                }
                strip.setPointerCapture(event.pointerId)
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                if (tab.id === 'home') return
                void window.chaOfficeTabs.showTabContextMenu(
                  Math.round(event.clientX),
                  Math.round(event.clientY),
                  tab.id,
                )
              }}
            >
              {/* highlight plate behind the content — hover capsule / active white body */}
              <span className="tab-plate" aria-hidden="true" />
              <span className="tab-icon">{KIND_ICON[tab.kind]}</span>
              {renaming?.id === tab.id ? (
                <input
                  className="tab-rename-input"
                  autoFocus
                  value={renaming.value}
                  aria-label={t('rename')}
                  spellCheck={false}
                  onClick={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={(event) => setRenaming({ id: tab.id, value: event.target.value })}
                  onKeyDown={(event) => {
                    // Enter that confirms an IME candidate is not a commit (Home's rename does the same)
                    if (event.nativeEvent.isComposing) return
                    if (event.key === 'Enter') commitRename()
                    else if (event.key === 'Escape') {
                      renamingRef.current = null
                      setRenaming(null)
                    }
                  }}
                  onBlur={commitRename}
                />
              ) : (
                <>
                  <span className="tab-title">
                    {tab.kind === 'home' ? t('brandName') : tab.title}
                  </span>
                  {tab.docked && <span className="tab-docked-dot" aria-hidden="true" />}
                </>
              )}
              {tab.closable && (
                <button
                  className="tab-close"
                  title={t('closeTab')}
                  aria-label={t('closeTab')}
                  onClick={(event) => {
                    event.stopPropagation()
                    void window.chaOfficeTabs.close(tab.id)
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
        <button
          className="tab-new-btn"
          title={t('newTab')}
          aria-label={t('newTab')}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            void window.chaOfficeTabs.showNewMenu(Math.round(rect.left), Math.round(rect.bottom))
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 4.286v15.429M4.286 12h15.429"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="tab-bar-drag-gutter" />
      <VoiceTabButton />
      <button
        className="tab-overflow-btn"
        title={t('tabList')}
        aria-label={t('tabList')}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          void window.chaOfficeTabs.showMenu(Math.round(rect.left), Math.round(rect.bottom))
        }}
      >
        {/* window-with-tab-bar glyph: slanted tab cells above a full-width
            header divider (from design asset tab.svg) */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M21 4H3C2.44772 4 2 4.44772 2 5V19C2 19.5523 2.44772 20 3 20H21C21.5523 20 22 19.5523 22 19V5C22 4.44772 21.5523 4 21 4Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 9.5H22M11.5 9.5L9.5 4M17.5 9.5L15.5 4M2 19V8.5M22 19V8.5M4.5 20H19.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {/* LOCAL(2026-11-19, r43)：右上角文件图标恢复（2026-09-14 首页重构时随三栏
          内容栏一起退役）——现在切换主页右侧文件树（zcode-ref SidePane 同款
          PanelRight 开合语义：只翻转 rightCollapsed，树内容由最后请求的根决定） */}
      <button
        className={`tab-pane-toggle${layout.rightCollapsed ? ' collapsed' : ''}`}
        title={t('toggleFilesPane')}
        aria-label={t('toggleFilesPane')}
        aria-pressed={!layout.rightCollapsed}
        onClick={() => setHomeLayout({ rightCollapsed: !layout.rightCollapsed })}
      >
        <PaneToggleIcon side="right" />
      </button>
      {controlSide === 'right' && <WindowControls side="right" />}
    </div>
  )
}
