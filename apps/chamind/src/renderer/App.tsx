// src/renderer/App.tsx
// chaMind 渲染壳（收割 1204 全量实施）：launcher/editor 双屏路由、mindmap/
// outliner 双视图、多选区间概要外框、锚定节点 Popover（笔记/标签/链接）、
// 画布搜索浮条、ZEN/演说、多画布保存链与字节保真导出。

import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import {
  layoutSheet,
  layoutToSvg,
  openXmind,
  saveXmind,
  workbookToOutline,
  type XMindSheet,
  type XMindTopic,
} from '@chaoffice/chamind-core'
import { useT } from './i18n/locale'
import { useWorkbook } from './chamind/use-workbook'
import { SCENARIO_TEMPLATES, createStandardSheet, recordRecentFile } from './chamind/theme'
import { ChamindCanvas, type CanvasHandle } from './chamind/ChamindCanvas'
import { LauncherView } from './chamind/LauncherView'
import { XMindToolbar } from './chamind/XMindToolbar'
import { XMindInspector } from './chamind/XMindInspector'
import { OutlinerView } from './chamind/OutlinerView'
import { XMindStatusBar } from './chamind/XMindStatusBar'
import type { ExportKind, SaveMode } from '../shared/ipc'

type LoadStatus = 'loading' | 'ready' | 'error'

const IS_MAC = /Mac/i.test(navigator.platform)
const IS_MAC_STANDALONE = IS_MAC // 独立窗模式（shell 内嵌由 query 区分不了，按 mac 默认给）

type PopoverSpec = { kind: 'notes' | 'labels' | 'href'; topicId: string; value: string } | null

declare global {
  interface Window {
    __chamindZoom?: (dir: 'in' | 'out' | 'reset' | 'fit') => void
  }
}

export default function App(): ReactElement {
  const t = useT()
  const wb = useWorkbook()
  const run = wb.run
  const canvasRef = useRef<CanvasHandle>(null)
  const canvasAreaRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [loadError, setLoadError] = useState('')
  const [, setFilePath] = useState<string | null>(null)
  const [rawMembers, setRawMembers] = useState<Map<string, Uint8Array>>(new Map())
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [zoom, setZoom] = useState(1)
  const [reloadOffer, setReloadOffer] = useState<string | null>(null)
  const [popover, setPopover] = useState<PopoverSpec>(null)
  const [info, setInfo] = useState<{ title: string; body: string } | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const autoSaveRef = useRef<{ on: boolean }>({ on: false })
  const busyRef = useRef(false)
  const wbRef = useRef(wb)
  wbRef.current = wb

  const sheet = wb.sheet
  const state = wb.state
  // dev/verify aid: CDP introspection
  ;(window as unknown as { __chamindSheet?: XMindSheet }).__chamindSheet = sheet
  const topicCount = useMemo(() => countTopics(sheet.rootTopic), [sheet])
  const selection = wb.selection
  const selectedIds = wb.selectedIds
  const editing = state.editing
  const linkingFrom = state.linkingFrom

  const markDirty = useCallback((d: boolean) => {
    setDirty(d)
    window.chamindApi.setDirty(d)
  }, [])

  // ---- boot ----
  useEffect(() => {
    void (async () => {
      try {
        const pending = await window.chamindApi.consumePending()
        if (pending) await openPath(pending)
        else setStatus('ready') // 无路径 → launcher
      } catch {
        setStatus('ready')
      }
      try {
        autoSaveRef.current = await window.chamindApi.getAutoSaveDefault()
      } catch {
        /* standalone dev: channel absent */
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- autosave ----
  useEffect(() => {
    if (!dirty || !autoSaveRef.current.on || busyRef.current) return
    const timer = setTimeout(() => void doSave('save'), 1500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, state.revision])

  // ---- shell menus / read-text / rename / disk change ----
  useEffect(() => {
    const offSave = window.chamindApi.onSaveRequest((mode) => {
      void doSave(mode).then((ok) => window.chamindApi.sendSaveRequestAck(ok))
    })
    const offClose = window.chamindApi.onCloseSaveRequest(() => {
      void doSave('save').then((ok) => window.chamindApi.sendCloseSaveResult(ok))
    })
    const offRead = window.chamindApi.onReadTextRequest(() => {
      try {
        window.chamindApi.sendReadTextResult({ text: workbookToOutline(wbRef.current.state.sheets) })
      } catch (err) {
        window.chamindApi.sendReadTextResult({ error: String(err) })
      }
    })
    const offExport = window.chamindApi.onExportRequest((kind) => void runExport(kind))
    const offRename = window.chamindApi.onFileRenamed((newPath) => setFilePath(newPath))
    const offDisk = window.chamindApi.onFileChangedOnDisk((path) => setReloadOffer(path))
    return () => {
      offSave()
      offClose()
      offRead()
      offExport()
      offRename()
      offDisk()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openPath = useCallback(
    async (path: string): Promise<void> => {
      try {
        const bytes = await window.chamindApi.readFile(path)
        const opened = openXmind(new Uint8Array(bytes))
        setRawMembers(opened.raw)
        setFilePath(path)
        wb.dispatch({ type: 'load', sheets: opened.sheets })
        recordRecentFile(path)
        markDirty(false)
        setSaveState('idle')
        setStatus('ready')
      } catch (err) {
        const legacy = err instanceof Error && err.name === 'LegacyXmindError'
        setLoadError(legacy ? t('errLegacy') : t('errOpen', { msg: err instanceof Error ? err.message : String(err) }))
        setStatus('error')
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wb.dispatch, markDirty, t],
  )

  // ---- save chain ----
  const serialize = useCallback(
    (): Uint8Array => saveXmind({ sheets: wbRef.current.state.sheets, raw: rawMembers }),
    [rawMembers],
  )

  const doSave = useCallback(
    async (mode: SaveMode, overwrite = false): Promise<boolean> => {
      if (busyRef.current) return false
      busyRef.current = true
      setSaveState('saving')
      try {
        const result = await window.chamindApi.save({
          bytes: serialize(),
          mode,
          suggestedName: `${sheet.title || t('newMapName')}.xmind`,
          overwrite,
        })
        if (result.ok && 'path' in result) {
          setFilePath(result.path)
          recordRecentFile(result.path)
          markDirty(false)
          setSaveState('saved')
          return true
        }
        if (result.ok && 'canceled' in result) {
          setSaveState('idle')
          return false
        }
        if (result.conflict) {
          if (window.confirm(t('dConflictSave'))) return await doSave(mode, true)
        }
        setSaveState('failed')
        return false
      } finally {
        busyRef.current = false
      }
    },
    [serialize, sheet.title, markDirty, t],
  )

  const reloadChanged = useCallback(
    async (path: string) => {
      window.chamindApi.ackFileChangedOnDisk()
      setReloadOffer(null)
      await openPath(path)
    },
    [openPath],
  )

  // ---- exports ----
  const exportSvgString = useCallback((): string | null => {
    try {
      const current = wbRef.current.sheet
      const result = layoutSheet(current, (topic, level) => {
        // canvas 用的富测量在此简化为主题文本宽（导出不含徽标宽度亦可读）
        const v = topic.title || ' '
        const fs = level === 0 ? 22 : level === 1 ? 16 : 13
        return { w: Math.max(64, v.length * fs * 0.62 + 40), h: fs * 2.4 }
      })
      return layoutToSvg(result, current.title)
    } catch {
      return null
    }
  }, [])

  const runExport = useCallback(
    async (kind: ExportKind): Promise<void> => {
      const base = (wbRef.current.sheet.title || t('newMapName')).replace(/\.xmind$/i, '')
      if (kind === 'md') {
        await window.chamindApi.exportAs({
          kind,
          bytes: new TextEncoder().encode(workbookToOutline(wbRef.current.state.sheets)),
          suggestedName: `${base}.md`,
        })
        return
      }
      if (kind === 'svg') {
        const svg = exportSvgString()
        if (svg) await window.chamindApi.exportAs({ kind, bytes: new TextEncoder().encode(svg), suggestedName: `${base}.svg` })
        return
      }
      if (kind === 'png') {
        const svg = exportSvgString()
        if (!svg) return
        const png = await rasterizeSvg(svg)
        if (png) await window.chamindApi.exportAs({ kind, bytes: png, suggestedName: `${base}.png` })
      }
    },
    [exportSvgString, t],
  )

  // ---- launcher/open/new ----
  const openViaDialog = useCallback(async () => {
    const path = await window.chamindApi.openDialog()
    if (path) await openPath(path)
  }, [openPath])

  const newBlankFromLauncher = useCallback(
    (structureClass: string, themeId?: string) => {
      const fresh = createStandardSheet({
        structureClass,
        themeId,
        sheetTitle: t('newMapName'),
        centralTitle: t('centralTopic'),
        mainPrefix: t('mainTopicPrefix'),
      })
      setFilePath(null)
      setRawMembers(new Map())
      wb.dispatch({ type: 'reset', sheets: [fresh], goEditor: true })
      markDirty(false)
      setStatus('ready')
    },
    [t, wb, markDirty],
  )

  const openTemplate = useCallback(
    (preset: (typeof SCENARIO_TEMPLATES)[number]) => {
      const fresh = preset.buildSheet()
      setFilePath(null)
      setRawMembers(new Map())
      wb.dispatch({ type: 'reset', sheets: [fresh], goEditor: true })
      markDirty(false)
      setStatus('ready')
    },
    [wb, markDirty],
  )

  const goHome = useCallback(() => {
    wb.dispatch({ type: 'setScreen', screen: 'launcher' })
  }, [wb])

  // ---- topic ops（多选区间） ----
  const findTopic = useCallback(
    (id: string | null): XMindTopic | null => {
      if (!id) return null
      const walk = (node: XMindTopic): XMindTopic | null => {
        if (node.id === id) return node
        for (const c of node.children?.attached ?? []) {
          const hit = walk(c)
          if (hit) return hit
        }
        for (const c of node.children?.detached ?? []) {
          const hit = walk(c)
          if (hit) return hit
        }
        return null
      }
      return walk(sheet.rootTopic)
    },
    [sheet],
  )

  const selected = findTopic(selection)
  const isRootSelected = selected?.id === sheet.rootTopic.id

  const addSibling = useCallback(() => {
    if (selection && selection !== sheet.rootTopic.id) run({ op: 'addSibling', topicId: selection }, { edit: true })
  }, [selection, sheet.rootTopic.id, run])

  const addChild = useCallback(() => {
    const id = selection ?? sheet.rootTopic.id
    run({ op: 'addChild', parentId: id }, { edit: true })
  }, [selection, sheet.rootTopic.id, run])

  const deleteSelected = useCallback(() => {
    const ids = selectedIds.filter((id) => id !== sheet.rootTopic.id)
    if (ids.length > 0) run({ op: 'delete', topicIds: ids }, { select: null })
  }, [selectedIds, sheet.rootTopic.id, run])

  const changeStructure = useCallback(
    (structureId: string) => {
      const target = isRootSelected || !selection ? sheet.rootTopic.id : selection
      run({ op: 'setStructure', topicId: target, structureClass: structureId })
    },
    [selection, isRootSelected, sheet.rootTopic.id, run],
  )

  const startRelationship = useCallback(() => {
    if (selection) wb.dispatch({ type: 'setLinking', from: selection })
  }, [selection, wb])

  /** 框选/多选下：同父连续区间的 min..max 下标（XMind 跨节点概要与外框） */
  const decorRange = useCallback((): { parentId: string; start: number; end: number } | null => {
    if (selectedIds.length === 0) return null
    const refs = selectedIds
      .map((id) => findParentAndIndex(sheet.rootTopic, id))
      .filter((r): r is { parent: XMindTopic; index: number } => r !== null)
    if (refs.length === 0) return null
    const parent = refs[0]!.parent
    const indices = refs.filter((r) => r.parent === parent).map((r) => r.index)
    if (indices.length === 0) return null
    return { parentId: parent.id, start: Math.min(...indices), end: Math.max(...indices) }
  }, [selectedIds, sheet])

  const addSummary = useCallback(() => {
    const range = decorRange()
    if (range) run({ op: 'addSummary', parentId: range.parentId, start: range.start, end: range.end })
  }, [decorRange, run])

  const addBoundary = useCallback(() => {
    const range = decorRange()
    if (range) run({ op: 'addBoundary', parentId: range.parentId, start: range.start, end: range.end, title: undefined })
  }, [decorRange, run])

  const toggleTodo = useCallback(() => {
    if (!selected) return
    wb.mutateSheet((draft) => {
      const target = topicById(draft.rootTopic, selected.id)
      if (!target) return
      const cur = (target as XMindTopic & { todo?: { enabled: boolean; checked: boolean } }).todo
      ;(target as XMindTopic & { todo?: { enabled: boolean; checked: boolean } }).todo = cur?.enabled
        ? { enabled: false, checked: false }
        : { enabled: true, checked: false }
    })
  }, [selected, wb])

  const toggleMarker = useCallback(
    (markerId: string) => {
      if (!selected) return
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, selected.id)
        if (!target) return
        const markers = target.markers ?? []
        const exists = markers.some((m) => m.markerId === markerId)
        const next = exists ? markers.filter((m) => m.markerId !== markerId) : [...markers, { markerId }]
        if (next.length === 0) delete target.markers
        else target.markers = next
      })
    },
    [selected, wb],
  )

  const editNotes = useCallback(() => {
    if (!selected) return
    setPopover({ kind: 'notes', topicId: selected.id, value: selected.notes?.plain?.content ?? '' })
  }, [selected])

  const editLabels = useCallback(() => {
    if (!selected) return
    setPopover({ kind: 'labels', topicId: selected.id, value: (selected.labels ?? []).join(', ') })
  }, [selected])

  const editHref = useCallback(() => {
    if (!selected) return
    setPopover({ kind: 'href', topicId: selected.id, value: selected.href ?? '' })
  }, [selected])

  const renameDoc = useCallback(
    (title: string) => {
      run({ op: 'renameSheet', title })
    },
    [run],
  )

  const createDetached = useCallback(
    (pos: { x: number; y: number }) => {
      run({ op: 'addDetached', position: pos, title: t('mDetached') }, { edit: true })
    },
    [run, t],
  )

  const relate = useCallback(
    (from: string, to: string) => {
      run({ op: 'addRelationship', end1Id: from, end2Id: to })
    },
    [run],
  )

  const commitEdit = useCallback(
    (id: string, title: string) => {
      run({ op: 'setTitle', topicId: id, title })
      wb.dispatch({ type: 'setEditing', editing: null })
    },
    [run, wb],
  )

  const commitPopover = useCallback(
    (value: string) => {
      if (!popover) return
      if (popover.kind === 'notes') run({ op: 'setNotes', topicId: popover.topicId, content: value || null })
      else if (popover.kind === 'labels') run({ op: 'setLabels', topicId: popover.topicId, labels: value.split(/[,，]/) })
      else if (popover.kind === 'href') run({ op: 'setHref', topicId: popover.topicId, href: value || null })
      setPopover(null)
    },
    [popover, run],
  )

  // ---- search float ----
  const runSearch = useCallback(
    (query: string): string | null => {
      if (!query.trim()) return null
      const q = query.trim().toLowerCase()
      const hit = (function walk(node: XMindTopic): string | null {
        if (node.title.toLowerCase().includes(q)) return node.id
        for (const c of node.children?.attached ?? []) {
          const r = walk(c)
          if (r) return r
        }
        return null
      })(sheet.rootTopic)
      if (hit) {
        wb.dispatch({ type: 'select', id: hit })
        return null
      }
      return t('findNone')
    },
    [sheet, wb, t],
  )

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      const inField = target.closest('input, textarea, [contenteditable="true"]')
      const mod = IS_MAC ? e.metaKey : e.ctrlKey
      if (e.key === 'Escape') {
        if (linkingFrom) wb.dispatch({ type: 'setLinking', from: null })
        if (popover) setPopover(null)
        if (state.zenMode) wb.dispatch({ type: 'setZenMode', on: false })
        return
      }
      if (inField) return
      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        goHome()
        return
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        void openViaDialog()
        return
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void doSave(e.shiftKey ? 'saveAs' : 'save')
        return
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) wb.dispatch({ type: 'redo' })
        else wb.dispatch({ type: 'undo' })
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        wb.dispatch({ type: 'redo' })
        return
      }
      if (mod && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        startRelationship()
        return
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        addSummary()
        return
      }
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        addBoundary()
        return
      }
      if (mod && e.key === '0') {
        e.preventDefault()
        canvasRef.current?.fitView()
        return
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        canvasRef.current?.zoomIn()
        return
      }
      if (mod && e.key === '-') {
        e.preventDefault()
        canvasRef.current?.zoomOut()
        return
      }
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setSearchOpen((v) => !v)
        return
      }
      if (state.screen !== 'editor') return
      if (e.key === 'Tab') {
        e.preventDefault()
        addChild()
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        addSibling()
        return
      }
      if (e.key === ' ') {
        e.preventDefault()
        if (selection) wb.dispatch({ type: 'setEditing', editing: { id: selection } })
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelected()
        return
      }
      if (mod && e.key === '/') {
        e.preventDefault()
        if (selection) run({ op: 'toggleFold', topicId: selection })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
     
  }, [state.screen, state.zenMode, popover, linkingFrom, selection, selectedIds, addSibling, addChild, deleteSelected, addSummary, addBoundary, startRelationship, doSave, goHome, openViaDialog, run, wb])

  // drag & drop .xmind
  useEffect(() => {
    const onDrop = (e: DragEvent): void => {
      e.preventDefault()
      const file = e.dataTransfer?.files?.[0]
      if (!file || !/\.xmind$/i.test(file.name)) return
      const path = window.chamindApi.getPathForFile(file)
      if (path) void openPath(path)
    }
    const onDragOver = (e: DragEvent): void => e.preventDefault()
    window.addEventListener('drop', onDrop)
    window.addEventListener('dragover', onDragOver)
    return () => {
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('dragover', onDragOver)
    }
  }, [openPath])

  window.__chamindZoom = (dir) => {
    if (dir === 'in') canvasRef.current?.zoomIn()
    else if (dir === 'out') canvasRef.current?.zoomOut()
    else if (dir === 'fit') canvasRef.current?.fitView()
    else canvasRef.current?.zoomReset()
  }

  // ---- boot screens ----
  if (status === 'loading') {
    return (
      <div className="chamind-boot">
        <div className="chamind-boot-logo">chaMind</div>
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="chamind-boot chamind-boot-error">
        <div className="chamind-boot-logo">chaMind</div>
        <div className="chamind-boot-msg">{loadError}</div>
        <button type="button" className="xm-dialog-btn xm-dialog-primary" onClick={() => { setStatus('ready'); goHome() }}>
          {t('mHome')}
        </button>
      </div>
    )
  }

  // launcher screen
  if (state.screen === 'launcher') {
    return (
      <div className="chamind-app">
        <LauncherView
          isMacStandalone={IS_MAC_STANDALONE}
          onOpenSkeleton={(structureClass, themeId) => newBlankFromLauncher(structureClass, themeId)}
          onOpenTemplate={openTemplate}
          onOpenPath={(path) => void openPath(path)}
          onOpenDialog={() => void openViaDialog()}
        />
        <InfoDialog title={info?.title ?? ''} body={info?.body ?? ''} onClose={() => setInfo(null)} />
      </div>
    )
  }

  const popoverBox = popover ? canvasRef.current?.nodeScreenBox(popover.topicId) : null

  return (
    <div className={`chamind-app${state.zenMode ? ' is-zen' : ''}`}>
      {state.zenMode ? null : (
        <XMindToolbar
          state={{
            docTitle: sheet.title || t('newMapName'),
            dirty,
            canUndo: wb.canUndo,
            canRedo: wb.canRedo,
            hasSelection: Boolean(selection),
            isRootSelected,
            structureId: selected?.structureClass ?? sheet.rootTopic.structureClass ?? 'org.xmind.ui.map.unbalanced',
            viewMode: state.viewMode,
            inspectorOpen: state.inspectorOpen && state.viewMode === 'mindmap',
            zenMode: state.zenMode,
            pitchMode: state.pitchMode,
            linking: Boolean(linkingFrom),
            isMacStandalone: IS_MAC_STANDALONE,
            isMac: IS_MAC,
          }}
          actions={{
            onHome: goHome,
            onUndo: () => wb.dispatch({ type: 'undo' }),
            onRedo: () => wb.dispatch({ type: 'redo' }),
            onAddSibling: addSibling,
            onAddChild: addChild,
            onStartRelationship: startRelationship,
            onAddSummary: addSummary,
            onAddBoundary: addBoundary,
            onToggleTodo: toggleTodo,
            onEditNotes: editNotes,
            onEditLabels: editLabels,
            onEditHref: editHref,
            onToggleMarker: toggleMarker,
            onRenameDoc: renameDoc,
            onSetViewMode: (mode) => wb.dispatch({ type: 'setViewMode', viewMode: mode }),
            onToggleZen: () => wb.dispatch({ type: 'setZenMode', on: !state.zenMode }),
            onTogglePitch: () => wb.dispatch({ type: 'setPitchMode', on: !state.pitchMode }),
            onToggleSearch: () => setSearchOpen((v) => !v),
            onToggleInspector: () => wb.dispatch({ type: 'toggleInspector' }),
            onChangeStructure: changeStructure,
            onFit: () => canvasRef.current?.fitView(),
            onExportSvg: () => void runExport('svg'),
            onExportMd: () => void runExport('md'),
            onExportPng: () => void runExport('png'),
            onSave: () => void doSave('save'),
            onSaveAs: () => void doSave('saveAs'),
            onOpenFile: () => void openViaDialog(),
            onNewMap: goHome,
            onShortcuts: () => setShortcutsOpen(true),
            onAbout: () => setInfo({ title: t('dAboutTitle'), body: t('dAboutBody') }),
          }}
        />
      )}

      <div className={`chamind-main${state.zenMode ? ' is-zen' : ''}`}>
        {state.viewMode === 'outliner' ? (
          <OutlinerView
            sheet={sheet}
            selectedIds={selectedIds}
            editing={editing}
            onSelect={(id, additive) => wb.dispatch({ type: 'select', id: additive && selection ? selection : id })}
            onStartEdit={(id) => wb.dispatch({ type: 'setEditing', editing: { id, initialText: findTopic(id)?.title ?? '' } })}
            onCommitEdit={commitEdit}
            onCancelEdit={() => wb.dispatch({ type: 'setEditing', editing: null })}
            onAddSibling={addSibling}
            onDelete={deleteSelected}
            onIndent={wb.indentTopic}
            onOutdent={wb.outdentTopic}
            onToggleFold={(id) => run({ op: 'toggleFold', topicId: id })}
            onCreateDetached={() => createDetached({ x: 240, y: -160 })}
          />
        ) : (
          <div className="chamind-canvas-area" ref={canvasAreaRef}>
            {reloadOffer ? (
              <div className="chamind-reload-offer">
                <span>{t('dReloadPrompt')}</span>
                <button type="button" className="xm-dialog-btn xm-dialog-primary" onClick={() => void reloadChanged(reloadOffer)}>
                  {t('dReload')}
                </button>
                <button
                  type="button"
                  className="xm-dialog-btn"
                  onClick={() => {
                    window.chamindApi.ackFileChangedOnDisk()
                    setReloadOffer(null)
                  }}
                >
                  {t('dKeepMine')}
                </button>
              </div>
            ) : null}
            <ChamindCanvas
              ref={canvasRef}
              sheet={sheet}
              revision={state.revision}
              selectedIds={selectedIds}
              editing={editing}
              linkingFrom={linkingFrom}
              linkingHint={t('linkingHint')}
              onSelect={(id, additive) => {
                if (id === null) wb.dispatch({ type: 'select', id: null })
                else if (additive) wb.dispatch({ type: 'toggleSelect', id })
                else wb.dispatch({ type: 'select', id })
              }}
              onStartEdit={(id) =>
                wb.dispatch({ type: 'setEditing', editing: { id, initialText: findTopic(id)?.title ?? '' } })
              }
              onCommitEdit={commitEdit}
              onCancelEdit={() => wb.dispatch({ type: 'setEditing', editing: null })}
              onToggleFold={(id) => run({ op: 'toggleFold', topicId: id })}
              onCreateDetached={createDetached}
              onRelate={relate}
              onRemoveRelationship={(relId) => run({ op: 'removeRelationship', relationshipId: relId })}
              onZoomChanged={setZoom}
            />
            {/* 节点锚定 Popover：笔记/标签/链接（替代旧全屏弹窗） */}
            {popover && popoverBox ? (
              <div
                className="xm-node-popover"
                style={{ left: popoverBox.left + popoverBox.width / 2 - 150, top: popoverBox.top + popoverBox.height + 10 }}
              >
                <div className="xm-node-popover-head">
                  {popover.kind === 'notes' ? t('dNotesTitle') : popover.kind === 'labels' ? t('dLabelTitle') : t('dHrefTitle')}
                </div>
                <PopoverField key={popover.kind + popover.topicId} spec={popover} onCommit={commitPopover} onCancel={() => setPopover(null)} />
              </div>
            ) : null}
            {/* 搜索浮条（画布右上角） */}
            {searchOpen ? (
              <div className="xm-search-float" style={{ position: 'absolute', right: 16, top: 12, zIndex: 60 }}>
                <input
                  autoFocus
                  placeholder={t('findPh')}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    runSearch(e.target.value)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSearchOpen(false)
                    e.stopPropagation()
                  }}
                />
              </div>
            ) : null}
          </div>
        )}
        {state.inspectorOpen && state.viewMode === 'mindmap' && !state.zenMode ? (
          <XMindInspector sheet={sheet} selectedIds={selectedIds} mutateSheet={wb.mutateSheet} onChangeStructure={changeStructure} />
        ) : null}
      </div>

      {state.zenMode ? (
        <button
          type="button"
          className="xm-zen-exit-btn"
          onClick={() => wb.dispatch({ type: 'setZenMode', on: false })}
        >
          {t('zenExit')}
        </button>
      ) : (
        <XMindStatusBar
          sheets={state.sheets}
          activeSheet={state.activeSheet}
          topicCount={topicCount}
          zoom={zoom}
          saveState={saveState}
          dirty={dirty}
          viewMode={state.viewMode}
          onSelectSheet={(i) => wb.dispatch({ type: 'selectSheet', index: i })}
          onAddSheet={() => wb.dispatch({ type: 'addSheet' })}
          onDuplicateSheet={(i) => wb.dispatch({ type: 'duplicateSheet', index: i })}
          onDeleteSheet={(i) => wb.dispatch({ type: 'deleteSheet', index: i })}
          onRenameSheet={(i, title) => wb.dispatch({ type: 'renameSheetByIndex', index: i, title })}
          onZoom={(action) => window.__chamindZoom?.(action)}
          onSetZoom={(z) => {
            // 直接缩放到指定值：经 canvas handle 不可达，走 zoomReset 后放大近似不可取；
            // 暴露专用 setter 于 window 由画布内部消费
            window.dispatchEvent(new CustomEvent('chamind:zoom-to', { detail: z }))
          }}
          onSetViewMode={(mode) => wb.dispatch({ type: 'setViewMode', viewMode: mode })}
        />
      )}

      {state.pitchMode ? <PitchOverlay sheet={sheet} onClose={() => wb.dispatch({ type: 'setPitchMode', on: false })} /> : null}
      <InfoDialog title={info?.title ?? ''} body={info?.body ?? ''} onClose={() => setInfo(null)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  )
}

// ---- Popover field ----------------------------------------------------------

function PopoverField(props: {
  spec: NonNullable<PopoverSpec>
  onCommit: (value: string) => void
  onCancel: () => void
}): ReactElement {
  const t = useT()
  const [value, setValue] = useState(props.spec.value)
  const isArea = props.spec.kind === 'notes'
  return (
    <>
      {isArea ? (
        <textarea
          className="xm-node-popover-area"
          autoFocus
          rows={5}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
      ) : (
        <input
          className="xm-node-popover-input"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') props.onCommit(value)
            if (e.key === 'Escape') props.onCancel()
            e.stopPropagation()
          }}
        />
      )}
      <div className="xm-node-popover-foot">
        <button type="button" className="xm-dialog-btn" onClick={props.onCancel}>
          {t('dCancel')}
        </button>
        <button type="button" className="xm-dialog-btn xm-dialog-primary" onClick={() => props.onCommit(value)}>
          {t('dOk')}
        </button>
      </div>
    </>
  )
}

// ---- pitch overlay（最小演说模式：一级分支逐张卡片）-------------------------

function PitchOverlay({ sheet, onClose }: { sheet: XMindSheet; onClose: () => void }): ReactElement {
  const t = useT()
  const [slide, setSlide] = useState(-1)
  const mains = attached(sheet.rootTopic)
  const total = mains.length
  const advance = (dir: 1 | -1): void => setSlide((s) => Math.max(-1, Math.min(total - 1, s + dir)))
  return (
    <div className="xm-pitch-overlay" onClick={() => advance(1)}>
      <div className="xm-pitch-top">
        <span className="xm-pitch-kicker">{sheet.title}</span>
        <div className="xm-pitch-controls">
          <button type="button" className="xm-pitch-btn" onClick={(e) => { e.stopPropagation(); advance(-1) }}>
            ‹
          </button>
          <span>{slide + 1} / {total + 1}</span>
          <button type="button" className="xm-pitch-btn" onClick={(e) => { e.stopPropagation(); advance(1) }}>
            ›
          </button>
          <button type="button" className="xm-pitch-btn" onClick={onClose}>
            {t('dCancel')}
          </button>
        </div>
      </div>
      {slide === -1 ? (
        <div className="xm-pitch-slide">
          <div className="xm-pitch-title">{sheet.rootTopic.title}</div>
          <div className="xm-pitch-bullets">
            {mains.slice(0, 6).map((m, i) => (
              <span key={m.id}>{i + 1}. {m.title}</span>
            ))}
          </div>
        </div>
      ) : (
        <div className="xm-pitch-slide">
          <div className="xm-pitch-title">{mains[slide]!.title}</div>
          <div className="xm-pitch-bullets">
            {attached(mains[slide]!).map((c) => (
              <span key={c.id}>· {c.title}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---- dialogs ----------------------------------------------------------------

function InfoDialog(props: { title: string; body: string; onClose: () => void }): ReactElement {
  const t = useT()
  if (!props.title) return <></>
  return (
    <div className="xm-dialog-mask" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className="xm-dialog">
        <div className="xm-dialog-title">{props.title}</div>
        <div className="xm-dialog-body">{props.body}</div>
        <div className="xm-dialog-actions">
          <button type="button" className="xm-dialog-btn xm-dialog-primary" onClick={props.onClose}>
            {t('dOk')}
          </button>
        </div>
      </div>
    </div>
  )
}

function ShortcutsDialog(props: { open: boolean; onClose: () => void }): ReactElement {
  const t = useT()
  if (!props.open) return <></>
  const rows: Array<[string, string]> = [
    ['Tab', t('mChild')],
    ['Enter', t('mSibling')],
    ['Space', t('mNotes').replace('…', '')],
    ['Delete / ⌫', t('mDelete')],
    ['Ctrl+/ ⌘/', t('mExpandAll') + ' / ' + t('mCollapseAll')],
    ['Ctrl+Z / Ctrl+Y', t('mUndo') + ' / ' + t('mRedo')],
    ['Ctrl+L', t('mRelationship')],
    ['Ctrl+G', t('mSummary')],
    ['Ctrl+B', t('mBoundary')],
    ['Ctrl+F', t('tbFind')],
    ['Ctrl+0', t('mFit')],
    ['Ctrl+= / Ctrl+-', t('mZoomIn') + ' / ' + t('mZoomOut')],
    ['Ctrl+N / Ctrl+O / Ctrl+S', t('mNewMap') + ' / ' + t('mOpen') + ' / ' + t('mSave')],
    ['双击画布', t('mDetached')],
  ]
  return (
    <div className="xm-dialog-mask" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className="xm-dialog xm-dialog-wide">
        <div className="xm-dialog-title">{t('dShortcutsTitle')}</div>
        <div className="xm-keys">
          {rows.map(([k, v]) => (
            <div key={k} className="xm-keys-row">
              <kbd>{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <div className="xm-dialog-actions">
          <button type="button" className="xm-dialog-btn xm-dialog-primary" onClick={props.onClose}>
            {t('dOk')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---- helpers ----------------------------------------------------------------

function attached(topic: XMindTopic): XMindTopic[] {
  return topic.children?.attached ?? []
}

function topicById(root: XMindTopic, id: string): XMindTopic | null {
  const walk = (node: XMindTopic): XMindTopic | null => {
    if (node.id === id) return node
    for (const c of node.children?.attached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    for (const c of node.children?.detached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    return null
  }
  return walk(root)
}

function countTopics(root: XMindTopic): number {
  let n = 1
  for (const c of root.children?.attached ?? []) n += countTopics(c)
  for (const c of root.children?.detached ?? []) n += countTopics(c)
  return n
}

function findParentAndIndex(
  root: XMindTopic,
  id: string,
): { parent: XMindTopic; index: number } | null {
  const kids = attached(root)
  const idx = kids.findIndex((c) => c.id === id)
  if (idx >= 0) return { parent: root, index: idx }
  for (const c of kids) {
    const hit = findParentAndIndex(c, id)
    if (hit) return hit
  }
  return null
}

async function rasterizeSvg(svg: string): Promise<Uint8Array | null> {
  try {
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('svg load failed'))
      img.src = url
    })
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = img.width * scale || 1200
    canvas.height = img.height * scale || 900
    const ctx = canvas.getContext('2d')!
    ctx.scale(scale, scale)
    ctx.drawImage(img, 0, 0)
    URL.revokeObjectURL(url)
    const blob2: Blob | null = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
    if (!blob2) return null
    return new Uint8Array(await blob2.arrayBuffer())
  } catch {
    return null
  }
}
