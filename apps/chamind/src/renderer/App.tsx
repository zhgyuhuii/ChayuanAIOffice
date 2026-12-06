// src/renderer/App.tsx
// LOCAL(2026-12-04, base apps/html App.tsx 骨架): chaMind 编辑器——与 html / docs /
// sheets 同构的编辑器布局：DockShell（左停靠对话栏）包住 .editor-col = Ribbon（QAT 快捷行
// + 功能区）+ .app-content（工作区 + 状态栏）。html 的「预览 iframe + 源码 pane」在这里
// 换成 XMind 画布 / 大纲 / 格式栏；对话栏经 ai/ 的 ChamindAiDeps 与导图对接。
//
// 先前（收割 1204）的 launcher 双屏路由已退役：「新建」是编辑页左上角的按钮，
// 弹出只含模板区的选择窗（components/TemplatePicker.tsx）。

import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import {
  DockShell,
  FindPanel,
  aiPanelInitiallyOpen,
  findInText,
  isMacStandaloneWindow,
  rememberAiPanelOpen,
  useAiSidebarEnabled,
  useAutoSavePref,
  type DockLabels,
  type FindFocusRequest,
  type FindPanelStrings,
  type FindTarget,
} from '@chaoffice/ui'
import {
  descendantIds,
  findSpatialNeighbor,
  findTopic as findTopicInTree,
  imageBytesToDataUrl,
  openXmind,
  parseOutlineClipboard,
  probeImageSize,
  projectCompatSheet,
  projectStandardTheme,
  reduceSheet,
  saveXmind,
  setCoreDefaultTitles,
  topicsToOutlineClipboard,
  workbookToOutline,
  type SheetOp,
  type XMindSheet,
  type XMindTopic,
} from '@chaoffice/chamind-core'
import { fullLayoutToSvg } from './chamind/svg-export'
import { renderSheetThumbnail, THUMBNAIL_MEMBER } from './chamind/thumbnail'
import { useI18n, useLang } from './i18n/locale'
import { useWorkbook } from './chamind/use-workbook'
import {
  ALL_SKELETONS,
  clearRecentFiles,
  buildThemeProjection,
  calloutTextOf,
  skeletonConfigPatch,
  createStandardSheet,
  formulaOf,
  getSheetConfig,
  getTopicExtras,
  localizeUntouchedTitles,
  setCalloutText,
  topicMatchesQuery,
  canonicalMarkerId, sameMarkerId,
  findMarkerDef,
  MARKER_GROUPS,
  RESOURCE_DIR,
  imageMemberName,
  imageSrcOfMember,
  setImageSourceResolver,
  loadRecentFiles,
  makeUid,
  recordRecentFile,
  type ChamindTopicStyle,
  type RecentFileEntry,
  type SkeletonPreset,
  type TemplatePreset,
} from './chamind/theme'
import { ChamindCanvas, type CanvasContextEntry, type CanvasContextHit, type CanvasHandle, type OverlayRef } from './chamind/ChamindCanvas'
import { AiPanel, type AiPreset, type ChamindAiDeps, type ChamindSnapshot } from './ai/AiPanel'
import { createChamindSkill, type ChamindDocAccess } from './ai/chamind-skill'
import { Ribbon, type ViewMode } from './components/Ribbon'
import { TemplatePickerDialog } from './components/TemplatePicker'
import { XMindInspector } from './chamind/XMindInspector'
import { OutlinerView } from './chamind/OutlinerView'
import { XMindStatusBar } from './chamind/XMindStatusBar'
import { PitchShow } from './chamind/PitchShow'
import type { ExportKind, SaveMode } from '../shared/ipc'

type LoadStatus = 'loading' | 'ready' | 'error'

const IS_MAC = /Mac/i.test(navigator.platform)
/** 快捷键提示里的修饰键写法 */
const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl+'
/** mac 独立窗（hiddenInset）：红绿灯压在 QAT 行左侧，行首要让位 */
const MAC_TRAFFIC_LIGHTS = isMacStandaloneWindow()
/** shell 以 panel=0 启动停靠编辑器：对话由首页承接，编辑器自带面板启动时隐藏（P1 契约） */
const DOCKED_BOOT = new URLSearchParams(window.location.search).get('panel') === '0'

const VIEW_STORAGE = 'chamindapp.viewMode'
/** 节点本地图片的体积上限（字节原样进 .xmind 归档，不设上限文件会失控） */
const IMAGE_MAX_BYTES = 20 * 1024 * 1024
const AI_OPEN_STORAGE = 'chamindapp.showAi'
/** the boot effect has run for this page (see the effect: it must survive remounts) */
let booted = false

type PopoverSpec = { kind: 'notes' | 'labels' | 'href' | 'formula' | 'callout'; topicId: string; value: string } | null

declare global {
  interface Window {
    __chamindZoom?: (dir: 'in' | 'out' | 'reset' | 'fit') => void
    __chamindTool?: (name: string, input: Record<string, unknown>) => Promise<{ output: string; isError?: boolean; mutated?: boolean; summary?: string }>
    /** dev/verify aid (CDP)：文件对话框无法自动化，图片入口与保存序列化在这里露出同一份实现 */
    __chamindVerify?: {
      insertImage: (file: File) => Promise<void>
      /** 当前文档的 .xmind 字节（与「保存」写盘的是同一个 serialize） */
      serialize: () => Promise<{ b64: string; members: string[] }>
      /** 当前画布集的 SVG 导出串（导出菜单走文件对话框，无法自动化） */
      svg: () => string
    }
  }
}

export default function App(): ReactElement {
  const { t } = useI18n()
  const lang = useLang()
  // core 默认标题族（新建文档/主题/概要/Markdown 导出前缀）跟随界面语言；
  // reducer/archive 的兜底直调路径由此拿到与 UI 一致的译文
  useEffect(() => {
    setCoreDefaultTitles({
      centralTopic: t('centralTopic'),
      unnamedMap: t('newMapName'),
      newTopic: t('newTopicDefault'),
      floatingTopic: t('mDetached'),
      summaryTopic: t('mSummary'),
      summaryMarkdownPrefix: t('outlineSummaryPrefix'),
    })
  }, [lang])
  const wb = useWorkbook()
  const run = wb.run
  const canvasRef = useRef<CanvasHandle>(null)
  const canvasAreaRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [loadError, setLoadError] = useState('')
  const [filePath, setFilePath] = useState<string | null>(null)
  const [rawMembers, setRawMembers] = useState<Map<string, Uint8Array>>(new Map())
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [zoom, setZoom] = useState(1)
  const [reloadOffer, setReloadOffer] = useState<string | null>(null)
  const [popover, setPopover] = useState<PopoverSpec>(null)
  const [info, setInfo] = useState<{ title: string; body: string } | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const [findFocus, setFindFocus] = useState<FindFocusRequest>({ field: 'find', nonce: 0 })
  /** the canvas's search highlight（FindPanel 的全部命中） */
  const [searchQuery, setSearchQuery] = useState('')
  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>([])
  /** 剪贴板里是否有可粘贴内容（本应用复制时置位；决定菜单「粘贴」是否可用） */
  const [hasClipboard, setHasClipboard] = useState(false)
  /** 图片选择框（Ribbon「本地图片…」触发） */
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false)
  const [aiPreset, setAiPreset] = useState<AiPreset | null>(null)
  /** ribbon preset nonce：同一指令连点两次也要各触发一次 */
  const presetNonceRef = useRef(0)
  const busyRef = useRef(false)
  const wbRef = useRef(wb)
  wbRef.current = wb
  const rawMembersRef = useRef(rawMembers)
  rawMembersRef.current = rawMembers
  /** chaMind 自己写入的图片成员：保存时回收其中已无人引用的（打开时带来的成员一律原样保留） */
  const createdImageMembersRef = useRef(new Set<string>())
  /** 内部剪贴板：子树的结构化副本（粘回本应用时笔记 / 标记 / 待办零损耗） */
  const clipboardRef = useRef<{ topics: XMindTopic[]; text: string } | null>(null)
  /** 已解码的图片成员（成员名 → 字节引用 + data URL；字节对象换了就重算） */
  const imageCacheRef = useRef(new Map<string, { bytes: Uint8Array; source: { dataUrl: string; width?: number; height?: number } }>())
  /** 保存时被回收、但撤销历史里仍有主题引用的图片字节（撤销后照常显示，不随文件保存） */
  const evictedImageBytesRef = useRef(new Map<string, Uint8Array>())
  const templatePickerOpenRef = useRef(templatePickerOpen)
  templatePickerOpenRef.current = templatePickerOpen
  const pathRef = useRef<string | null>(null)
  /** 上次「载入 / 保存 / 新建」时的画布集引用：画布数组换成了别的对象即脏（撤销回保存点则不脏） */
  const savedSheetsRef = useRef<XMindSheet[] | null>(null)
  /** 载入 / 新建后自增：随后的提交把当时的画布集记为保存点 */
  const [cleanNonce, setCleanNonce] = useState(0)
  const dirtyRef = useRef(false)

  const sheet = wb.sheet
  const state = wb.state
  // dev/verify aid: CDP introspection
  ;(window as unknown as { __chamindSheet?: XMindSheet }).__chamindSheet = sheet
  ;(window as unknown as { __chamindDbg?: unknown }).__chamindDbg = { getSheetConfig }
  const topicCount = useMemo(() => countTopics(sheet.rootTopic), [sheet])
  const selection = wb.selection
  const selectedIds = wb.selectedIds
  const editing = state.editing
  const linkingFrom = state.linkingFrom
  const zenMode = state.zenMode
  const view: ViewMode = state.viewMode

  // ---- docked / AI panel state（html 同口径：shell 开关是软隐藏，显式 AI 动作仍可打开） ----
  const dockedRef = useRef(DOCKED_BOOT)
  const [dockedEditor, setDockedEditor] = useState(DOCKED_BOOT)
  useEffect(() => {
    const off = window.chamindApi.onDockedState((docked) => {
      dockedRef.current = docked
      setDockedEditor(docked)
      // popped out to a full tab: the editor's own panel preference returns
      if (!docked) setAiOpen(localStorage.getItem(AI_OPEN_STORAGE) !== '0')
    })
    return () => off()
  }, [])
  const [aiOpen, setAiOpen] = useState(() => !DOCKED_BOOT && aiPanelInitiallyOpen(AI_OPEN_STORAGE))
  const aiSidebarEnabled = useAiSidebarEnabled(setAiOpen)
  const [autoSave, setAutoSave] = useAutoSavePref('chamindapp.autoSave', window.chamindApi)

  useEffect(() => {
    rememberAiPanelOpen(AI_OPEN_STORAGE, aiOpen)
  }, [aiOpen])

  useEffect(() => {
    localStorage.setItem(VIEW_STORAGE, view)
  }, [view])

  const recomputeDirty = useCallback(() => {
    const next = savedSheetsRef.current !== null && wbRef.current.state.sheets !== savedSheetsRef.current
    dirtyRef.current = next
    setDirty(next)
    window.chamindApi.setDirty(next)
  }, [])

  // ---- dirty：画布集引用离开保存点即脏 ----
  // capture 先于 recompute（声明序）：载入 / 新建那一次提交后先记保存点，再算出「不脏」
  useEffect(() => {
    savedSheetsRef.current = wbRef.current.state.sheets
  }, [cleanNonce])
  useEffect(() => {
    recomputeDirty()
  }, [state.sheets, cleanNonce, recomputeDirty])

  // ---- boot ----
  useEffect(() => {
    // once per page load: a remount (dev StrictMode double mount, Fast Refresh) must not
    // re-consume a pending open or pop the template dialog over a file that just opened
    if (booted) return
    booted = true
    void (async () => {
      // a docked boot must not clobber the user's persisted view preference
      const pending = await window.chamindApi.consumePending().catch(() => null)
      if (pending) {
        await openPath(pending)
        return
      }
      const stored = localStorage.getItem(VIEW_STORAGE)
      if (stored === 'outliner' || stored === 'mindmap') wb.dispatch({ type: 'setViewMode', viewMode: stored })
      setRecentFiles(loadRecentFiles())
      setStatus('ready')
      // 无文件启动 = 一次「新建」：默认空白导图打底，直接弹出模板选择
      setTemplatePickerOpen(true)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const requestFit = useCallback(() => {
    // the canvas re-lays out on the next commit; fit once the new bounds are in
    window.setTimeout(() => canvasRef.current?.fitView(), 120)
  }, [])

  // ZEN and the editor chrome hand the canvas rooms of very different sizes: on each switch
  // bring the whole map back into view (a plain mount keeps the restored zoom)
  const zenPrevRef = useRef(zenMode)
  useEffect(() => {
    if (zenPrevRef.current === zenMode) return
    zenPrevRef.current = zenMode
    requestFit()
  }, [zenMode, requestFit])

  // ---- 画布全屏（1205/2.md 用户实测「画布不能全屏」）----
  // 进全屏 = 只留画布：联动进专注模式；退出（按钮 / F11 / Esc / 系统手势）时还原进全屏前的专注状态。
  // 被宿主拒绝进不了系统全屏时退一步切专注模式——快捷键不至于毫无反应
  const [isFullscreen, setIsFullscreen] = useState(false)
  // 全屏态临时格式栏（1205/3.md #8）：进全屏 = 联动专注模式，状态栏 / 格式栏都被收起——
  // 右下角控制胶囊补回缩放 / 适应画布，并可把格式栏临时浮出来（不挤压画布，退出全屏自动收回）
  const [fsFormatOpen, setFsFormatOpen] = useState(false)
  const zenBeforeFsRef = useRef(false)
  const zenModeRef = useRef(zenMode)
  zenModeRef.current = zenMode
  useEffect(() => {
    const onFsChange = (): void => {
      const on = Boolean(document.fullscreenElement)
      setIsFullscreen(on)
      if (!on) setFsFormatOpen(false)
      if (on) {
        zenBeforeFsRef.current = zenMode
        if (!zenMode) wb.dispatch({ type: 'setZenMode', on: true })
      } else if (!zenBeforeFsRef.current && zenMode) {
        wb.dispatch({ type: 'setZenMode', on: false })
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [zenMode, wb])
  const toggleFullscreen = useCallback(async (): Promise<void> => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      wb.dispatch({ type: 'setZenMode', on: !zenModeRef.current })
    }
  }, [wb])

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
    const offRename = window.chamindApi.onFileRenamed((newPath) => {
      pathRef.current = newPath
      setFilePath(newPath)
    })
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
    async (path: string): Promise<boolean> => {
      try {
        const bytes = await window.chamindApi.readFile(path)
        const opened = openXmind(new Uint8Array(bytes))
        setRawMembers(opened.raw)
        // 换文档：同名成员可能对应不同字节，登记与解码缓存都不能带过去
        createdImageMembersRef.current.clear()
        imageCacheRef.current.clear()
        evictedImageBytesRef.current.clear()
        pathRef.current = path
        setFilePath(path)
        // 正版的 titleUnedited: 标题是软件按界面语言填的默认文案。空标题 + titleUnedited 的主题按层级回填本地化默认文案
        // （1205/7.md D4）。真实样本里标题恒有值，这只是对「标题为空」的兜底；有标题的主题一字不碰
        const sheets = localizeUntouchedTitles(opened.sheets, {
          central: t('centralTopic'),
          main: (n) => `${t('mainTopicPrefix')}${n}`,
          sub: (n) => `${t('subTopicPrefix')}${n}`,
          floating: t('mDetached'),
        })
        wb.dispatch({ type: 'load', sheets })
        setRecentFiles(recordRecentFile(path))
        setReloadOffer(null)
        setSaveState('idle')
        setStatus('ready')
        setCleanNonce((n) => n + 1)
        requestFit()
        return true
      } catch (err) {
        const name = err instanceof Error ? err.name : ''
        setLoadError(
          name === 'LegacyXmindError'
            ? t('errLegacy')
            : name === 'EncryptedXmindError'
              ? t('errEncrypted')
              : t('errOpen', { msg: err instanceof Error ? err.message : String(err) }),
        )
        setStatus('error')
        return false
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wb.dispatch, t, requestFit],
  )

  // ---- save chain ----
  /**
   * 序列化成 .xmind 字节。sheets 缺省取当前画布集；thumbnail 给了就写进缩略图成员（不出图时沿用归档里原有的）。
   * 保存路径两者都由 doSave 在同一时刻取好再传进来——出图要等一帧，期间用户可能还在编辑。
   */
  const serialize = useCallback((thumbnail?: Uint8Array | null, sheetsAtSave?: XMindSheet[]): Uint8Array => {
    // 回收 chaMind 自己插入、但当前画布已没有任何主题引用的图片成员
    const referenced = new Set<string>()
    const collect = (sheets: XMindSheet[]): void => {
      for (const s of sheets) {
        const walk = (t: XMindTopic): void => {
          if (t.image?.src) referenced.add(imageMemberName(t.image.src))
          for (const c of t.children?.attached ?? []) walk(c)
          for (const c of t.children?.detached ?? []) walk(c)
          for (const c of t.children?.summary ?? []) walk(c)
        }
        walk(s.rootTopic)
      }
    }
    const st = sheetsAtSave ? { sheets: sheetsAtSave } : wbRef.current.state
    // 归档只带「当前画布有主题引用」的成员——把撤销 / 重做栈也算进引用集，等于只要还在历史里
    // 就永远回收不掉。历史栈里的引用由内存侧兜底（evictedImageBytesRef）：被回收的字节留一份，
    // 解码器找不到归档成员时用它，撤销后图片照常显示，只是不再随文件保存。
    collect(st.sheets)
    let raw = rawMembers
    if (thumbnail) {
      raw = new Map(rawMembers)
      raw.set(THUMBNAIL_MEMBER, thumbnail)
    }
    for (const name of createdImageMembersRef.current) {
      if (referenced.has(name) || !raw.has(name)) continue
      if (raw === rawMembers) raw = new Map(rawMembers)
      const evicted = raw.get(name)
      if (evicted) evictedImageBytesRef.current.set(name, evicted)
      raw.delete(name)
    }
    // 落盘前做兼容投影（1205/5.md #14）：chaMind 的主题样式（非标准键 chamindStyle）同步成正版 XMind 的
    // styles[] + styleId；标记编号换成官方编号。纯投影、不改内存里的画布集——编辑器照旧按 chamindStyle 渲染
    // 表级同理（1205/7.md 根因 8）：实际生效的外观写进 sheet.theme 角色属性，正版打开时配色 / 字号 / 线型一致
    const compatSheets = st.sheets.map((s) => {
      const spec = buildThemeProjection(s)
      return projectCompatSheet(spec ? projectStandardTheme(s, spec) : s, { markerId: canonicalMarkerId })
    })
    return saveXmind({ sheets: compatSheets, raw })
  }, [rawMembers])

  const doSave = useCallback(
    async (mode: SaveMode, overwrite = false): Promise<boolean> => {
      if (busyRef.current) return false
      busyRef.current = true
      setSaveState('saving')
      // what is being written: edits made while the dialog is open stay dirty
      const sheetsAtSave = wbRef.current.state.sheets
      try {
        // 缩略图取保存这一刻的活动表（正版每次保存都重出，访达预览才跟得上内容）
        const thumbnail = await renderSheetThumbnail(sheetsAtSave[wbRef.current.state.activeSheet] ?? sheetsAtSave[0]!)
        const result = await window.chamindApi.save({
          bytes: serialize(thumbnail, sheetsAtSave),
          mode,
          suggestedName: `${wbRef.current.sheet.title || t('newMapName')}.xmind`,
          overwrite,
        })
        if (result.ok && 'path' in result) {
          pathRef.current = result.path
          setFilePath(result.path)
          setRecentFiles(recordRecentFile(result.path))
          savedSheetsRef.current = sheetsAtSave
          recomputeDirty()
          setSaveState('saved')
          return true
        }
        if (result.ok && 'canceled' in result) {
          setSaveState('idle')
          return false
        }
        if (result.conflict) {
          if (window.confirm(t('dConflictSave'))) {
            busyRef.current = false
            return await doSave(mode, true)
          }
        }
        setSaveState('failed')
        return false
      } finally {
        busyRef.current = false
      }
    },
    [serialize, t, recomputeDirty],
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
      return fullLayoutToSvg(wbRef.current.sheet)
    } catch {
      return null
    }
  }, [])

  ;(window as unknown as { __chamindExportSvg?: () => string | null }).__chamindExportSvg = exportSvgString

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

  // ---- open / new ----
  /** 未保存的修改将被丢弃前问一次（新建模板 / 打开另一文件） */
  const confirmDiscard = useCallback((): boolean => !dirty || window.confirm(t('dDiscardConfirm')), [dirty, t])

  const openViaDialog = useCallback(async () => {
    const path = await window.chamindApi.openDialog()
    if (path) await openPath(path)
  }, [openPath])

  const openRecent = useCallback(
    async (path: string) => {
      if (!confirmDiscard()) return
      if (path === pathRef.current) return
      await openPath(path)
    },
    [confirmDiscard, openPath],
  )

  /** 换成一张新图：未命名、无原始成员、撤销栈清空（干净起点） */
  const newFromSheet = useCallback(
    (fresh: XMindSheet) => {
      pathRef.current = null
      setFilePath(null)
      setRawMembers(new Map())
      createdImageMembersRef.current.clear()
      imageCacheRef.current.clear()
      evictedImageBytesRef.current.clear()
      setReloadOffer(null)
      wb.dispatch({ type: 'reset', sheets: [fresh] })
      setCleanNonce((n) => n + 1)
      setSaveState('idle')
      setStatus('ready')
      requestFit()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wb.dispatch, requestFit],
  )

  const newBlank = useCallback(() => {
    newFromSheet(createStandardSheet({ sheetTitle: t('newMapName'), centralTitle: t('centralTopic'), mainPrefix: t('mainTopicPrefix') }))
  }, [newFromSheet, t])

  // 骨架预设一体应用（结构 + 三级形状 + 线型 + 锥形）：createStandardSheet(skeletonId) 一体写入
  const openSkeletonPreset = useCallback(
    (sk: SkeletonPreset) => {
      newFromSheet(
        createStandardSheet({
          structureClass: sk.structureClass,
          skeletonId: sk.id,
          sheetTitle: t('newMapName'),
          centralTitle: t('centralTopic'),
          mainPrefix: t('mainTopicPrefix'),
        }),
      )
    },
    [newFromSheet, t],
  )

  const openTemplate = useCallback((preset: TemplatePreset) => newFromSheet(preset.buildSheet()), [newFromSheet])

  // ---- topic ops（多选区间） ----
  const findTopic = useCallback(
    (id: string | null): XMindTopic | null => {
      if (!id) return null
      return topicById(sheet.rootTopic, id)
    },
    [sheet],
  )

  const wordCount = useMemo(() => {
    let n = 0
    const walk = (topic: XMindTopic): void => {
      const title = topic.title ?? ''
      const cjk = (title.match(/[\u4e00-\u9fff]/g) ?? []).length
      const words = title.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length
      n += cjk + words
      for (const c of topic.children?.attached ?? []) walk(c)
      for (const c of topic.children?.detached ?? []) walk(c)
      for (const c of topic.children?.summary ?? []) walk(c)
    }
    walk(sheet.rootTopic)
    return n
  }, [sheet])

  const selected = findTopic(selection)
  const isRootSelected = selected?.id === sheet.rootTopic.id

  // ---- 样式剪贴板（复制/粘贴/重置/同步子树） ----
  const copyStyle = useCallback(() => {
    const src = selected ? (getTopicExtras(selected).chamindStyle ?? null) : null
    if (src) wb.dispatch({ type: 'setCopiedStyle', style: { ...src } })
  }, [selected, wb])

  const pasteStyle = useCallback(() => {
    const clip = wb.state.copiedStyle
    if (!clip || !selected) return
    wb.mutateSheet((draft) => {
      const target = topicById(draft.rootTopic, selected.id) as (XMindTopic & { chamindStyle?: ChamindTopicStyle }) | null
      if (!target) return
      target.chamindStyle = { ...clip }
    })
  }, [selected, wb])

  const resetStyle = useCallback(() => {
    if (!selected) return
    wb.mutateSheet((draft) => {
      const target = topicById(draft.rootTopic, selected.id) as (XMindTopic & { chamindStyle?: ChamindTopicStyle }) | null
      if (!target) return
      delete target.chamindStyle
    })
  }, [selected, wb])

  const syncStyleToChildren = useCallback(() => {
    if (!selected) return
    const src = getTopicExtras(selected).chamindStyle
    if (!src) return
    wb.mutateSheet((draft) => {
      const apply = (topic: XMindTopic): void => {
        ;(topic as XMindTopic & { chamindStyle?: ChamindTopicStyle }).chamindStyle = { ...src }
        for (const c of topic.children?.attached ?? []) apply(c)
      }
      const start = topicById(draft.rootTopic, selected.id)
      if (!start) return
      for (const c of start.children?.attached ?? []) apply(c)
    })
  }, [selected, wb])

  const addSibling = useCallback(() => {
    if (selection && selection !== sheet.rootTopic.id) run({ op: 'addSibling', topicId: selection }, { edit: true })
  }, [selection, sheet.rootTopic.id, run])

  const addChild = useCallback(() => {
    const id = selection ?? sheet.rootTopic.id
    run({ op: 'addChild', parentId: id }, { edit: true })
  }, [selection, sheet.rootTopic.id, run])

  /** 被选中的外框还在不在表里（撤销 / 删除后引用会失效） */
  const liveBoundary = useMemo(() => {
    const b = state.selectedBoundary
    if (!b) return null
    return topicById(sheet.rootTopic, b.parentId)?.boundaries?.some((x) => x.id === b.id) ? b : null
  }, [state.selectedBoundary, sheet])

  const deleteSelected = useCallback(() => {
    const ids = selectedIds.filter((id) => id !== sheet.rootTopic.id)
    if (ids.length > 0) {
      run({ op: 'delete', topicIds: ids }, { select: null })
      return
    }
    // 没有选中主题：删选中的联系线 / 外框（它们不再靠双击删除）
    if (state.selectedRelId) run({ op: 'removeRelationship', relationshipId: state.selectedRelId })
    else if (liveBoundary) {
      run({ op: 'removeDecor', parentId: liveBoundary.parentId, decorId: liveBoundary.id })
      wb.dispatch({ type: 'selectBoundary', target: null })
    }
  }, [selectedIds, sheet.rootTopic.id, run, state.selectedRelId, liveBoundary, wb])

  /**
   * 骨架预设应用（结构走撤销事务，骨架配置随同写入）：
   * - 点骨架卡 = 整图换皮：结构 + 三级形状 + 线型 + 锥形 + 手绘（标准文件此时显式切到 chaMind 主题）；
   * - 结构下拉联动 = 只换结构：标准文件只记骨架编号，配色 / 线型 / 锥形仍由文件自带的 theme 块说了算
   *   （口径见 skeletonConfigPatch）。
   */
  const applySkeleton = useCallback(
    (sk: SkeletonPreset, opts: { switchTheme?: boolean } = {}) => {
      run({ op: 'setStructure', topicId: sheet.rootTopic.id, structureClass: sk.structureClass })
      wb.mutateSheet((draft) => {
        ;(draft as XMindSheet & { chamindConfig?: Record<string, unknown> }).chamindConfig = { ...skeletonConfigPatch(draft, sk, opts) }
      })
    },
    [sheet.rootTopic.id, run, wb],
  )

  const changeStructure = useCallback(
    (structureId: string) => {
      const target = isRootSelected || !selection ? sheet.rootTopic.id : selection
      // root 级切换联动骨架预设（线型/锥形/形状覆盖随结构一体）：只给了结构名时取该结构的首个骨架
      if (target === sheet.rootTopic.id) {
        const sk = ALL_SKELETONS.find((x) => x.structureClass === structureId)
        if (sk) {
          applySkeleton(sk, { switchTheme: false })
          return
        }
      }
      run({ op: 'setStructure', topicId: target, structureClass: structureId })
    },
    [selection, isRootSelected, sheet.rootTopic.id, run, applySkeleton],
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

  /** 待办复选框开关：多选时只要有一个没框就全部加上；全都有框则全部摘掉（一次撤销事务） */
  const toggleTodo = useCallback(() => {
    if (selectedIds.length === 0) return
    wb.mutateSheet((draft) => {
      const targets = selectedIds.map((id) => topicById(draft.rootTopic, id)).filter((t): t is XMindTopic => Boolean(t))
      const anyWithout = targets.some((t) => t.todo?.enabled !== true)
      for (const t of targets) {
        if (anyWithout) t.todo = { enabled: true, checked: false }
        else delete t.todo
      }
    })
  }, [selectedIds, wb])

  const toggleMarker = useCallback(
    (markerId: string) => {
      if (!selected) return
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, selected.id)
        if (!target) return
        const markers = target.markers ?? []
        // 旧编号（emo-smile）与官方并存拼写（c_simbol-right）都算同一枚：再点一次同样取消
        const isSame = (m: { markerId: string }): boolean => sameMarkerId(m.markerId, markerId)
        const exists = markers.some(isSame)
        if (exists) {
          const next = markers.filter((m) => !isSame(m))
          if (next.length === 0) delete target.markers
          else target.markers = next
          return
        }
        // 同组互斥替换（优先级/进度/旗帜等同组只留一枚）
        const group = findMarkerDef(markerId)?.group
        const deduped = group ? markers.filter((m) => findMarkerDef(m.markerId)?.group !== group) : markers
        target.markers = [...deduped, { markerId }]
      })
    },
    [selected, wb],
  )

  const insertParent = useCallback(() => {
    if (selection && selection !== sheet.rootTopic.id) run({ op: 'insertParent', topicId: selection }, { edit: true })
  }, [selection, sheet.rootTopic.id, run])

  // ⌥↑/⌥↓：同父同级内上/下移一位（1205/1.md 差距 27）
  const moveSelected = useCallback(
    (delta: 1 | -1): void => {
      if (!selection || selection === sheet.rootTopic.id) return
      const ctx = findSiblingCtx(sheet.rootTopic, selection)
      if (!ctx) return
      const target = ctx.index + delta
      if (target < 0 || target >= ctx.siblings.length) return
      run({ op: 'move', topicId: selection, newParentId: ctx.parent.id, index: target })
    },
    [selection, sheet, run],
  )

  // ---- 分支聚焦 ----
  const focusBranch = useCallback(
    (id: string) => {
      if (id && id !== sheet.rootTopic.id) wb.dispatch({ type: 'setFocusRoot', topicId: id })
    },
    [sheet.rootTopic.id, wb],
  )
  const exitFocus = useCallback(() => wb.dispatch({ type: 'setFocusRoot', topicId: null }), [wb])
  const copyStyleOf = useCallback(
    (id: string) => {
      const topic = findTopic(id)
      const st = topic ? getTopicExtras(topic).chamindStyle ?? null : null
      if (st) wb.dispatch({ type: 'setCopiedStyle', style: { ...st } })
    },
    [findTopic, wb],
  )
  const pasteStyleTo = useCallback(
    (id: string) => {
      const clip = wb.state.copiedStyle
      if (!clip) return
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, id) as (XMindTopic & { chamindStyle?: ChamindTopicStyle }) | null
        if (!target) return
        target.chamindStyle = { ...clip }
      })
    },
    [wb],
  )
  const deleteTopicById = useCallback((id: string) => run({ op: 'delete', topicIds: [id] }, { select: null }), [run])

  const editCallout = useCallback(() => {
    if (!selected) return
    setPopover({ kind: 'callout', topicId: selected.id, value: calloutTextOf(selected) })
  }, [selected])

  // ---- 贴纸同组互斥（再点取消） ----
  const toggleSticker = useCallback(
    (stickerId: string) => {
      if (!selected) return
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, selected.id) as (XMindTopic & { stickerId?: string }) | null
        if (!target) return
        if (target.stickerId === stickerId) delete target.stickerId
        else target.stickerId = stickerId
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

  const editFormula = useCallback(() => {
    if (!selected) return
    // 公式源串：chaMind 自己的 topic.formula，或正版扩展里的公式（宽容读取，见 formulaOf）
    setPopover({ kind: 'formula', topicId: selected.id, value: formulaOf(selected) ?? '' })
  }, [selected])

  const createDetached = useCallback(
    (pos: { x: number; y: number }) => {
      run({ op: 'addDetached', position: pos, title: t('mDetached') }, { edit: true })
    },
    [run, t],
  )

  // ---- 1205/4-6.md 收割：画布上的直接操作 ----
  /** 点复选框 = 翻转完成态（父任务按子任务完成度回算；只有汇总框的父任务作用于全部子任务） */
  const toggleTodoCheck = useCallback((id: string) => run({ op: 'setTodo', topicId: id }), [run])

  /** 点标记 = 同组内循环到下一枚，末枚再点移除 */
  const cycleMarker = useCallback(
    (id: string, markerId: string) => {
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, id)
        if (!target) return
        const def = findMarkerDef(markerId)
        const group = def ? MARKER_GROUPS.find((g) => g.key === def.group) : undefined
        const markers = target.markers ?? []
        const idx = markers.findIndex((m) => m.markerId === markerId)
        if (idx < 0) return
        // markerId 可能是旧别名：按规范 id 在组内找位置
        const at = def && group ? group.items.findIndex((m) => m.id === def.id) : -1
        if (!group || at < 0 || at === group.items.length - 1) {
          const next = markers.filter((m) => m.markerId !== markerId)
          if (next.length === 0) delete target.markers
          else target.markers = next
          return
        }
        const next = [...markers]
        next[idx] = { markerId: group.items[at + 1]!.id }
        target.markers = next
      })
    },
    [wb],
  )

  /** 点节点上的笔记 / 链接 / 公式角标 = 打开对应浮层 */
  const openBadge = useCallback(
    (id: string, kind: 'notes' | 'href' | 'formula' | 'callout') => {
      const topic = findTopic(id)
      if (!topic) return
      if (kind === 'notes') setPopover({ kind: 'notes', topicId: id, value: topic.notes?.plain?.content ?? '' })
      else if (kind === 'href') setPopover({ kind: 'href', topicId: id, value: topic.href ?? '' })
      else if (kind === 'callout') setPopover({ kind: 'callout', topicId: id, value: calloutTextOf(topic) })
      else setPopover({ kind: 'formula', topicId: id, value: formulaOf(topic) ?? '' })
    },
    [findTopic],
  )

  // 改名走 mutateSheet 而不是 run：run（applyOp）会清空选中，面板里改个名面板自己就关了
  const renameOverlay = useCallback(
    (target: OverlayRef, title: string) => {
      wb.mutateSheet((draft) => {
        if (target.kind === 'relationship') {
          const rel = (draft.relationships ?? []).find((r) => r.id === target.id)
          if (!rel) return
          if (title) rel.title = title
          else delete rel.title
          return
        }
        const owner = topicById(draft.rootTopic, target.parentId)
        const boundary = owner?.boundaries?.find((b) => b.id === target.id)
        if (!boundary) return
        if (title) boundary.title = title
        else delete boundary.title
      })
    },
    [wb],
  )

  // ---- 剪贴板（⌘C / ⌘X / ⌘V / ⌘D）：内部走结构化副本，系统剪贴板写缩进大纲 ----
  const copySelection = useCallback(
    async (cut: boolean, ids: string[] = selectedIds): Promise<void> => {
      // 中心主题不可剪切；多选里同时含祖先与后代时只复制最顶层的，免得粘出来两份
      const pick = ids.filter((id) => id !== sheet.rootTopic.id)
      const topics = pick
        .map((id) => findTopic(id))
        .filter((topic): topic is XMindTopic => Boolean(topic))
      const covered = new Set<string>()
      for (const topic of topics) for (const d of descendantIds(topic)) covered.add(d)
      const top = topics.filter((topic) => !covered.has(topic.id))
      if (top.length === 0) return
      const text = topicsToOutlineClipboard(top)
      clipboardRef.current = { topics: structuredClone(top), text }
      setHasClipboard(true)
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        /* 剪贴板写入被拒时内部剪贴板仍可用 */
      }
      if (cut) run({ op: 'delete', topicIds: top.map((topic) => topic.id) }, { select: null })
    },
    [selectedIds, sheet.rootTopic.id, findTopic, run],
  )

  const pasteInto = useCallback(
    (text: string | null): void => {
      const clip = clipboardRef.current
      // 系统剪贴板读不到（权限 / 无焦点）或内容正是自己写的那份 → 用结构化副本
      const topics = clip && (text === null || text === clip.text) ? clip.topics : parseOutlineClipboard(text ?? '')
      if (topics.length === 0) return
      run({ op: 'insertTopics', parentId: selection ?? sheet.rootTopic.id, topics })
    },
    [selection, sheet.rootTopic.id, run],
  )

  /** 菜单里的「粘贴」：点击是用户手势，可读系统剪贴板；读不到就退回内部剪贴板 */
  const pasteViaMenu = useCallback(async (): Promise<void> => {
    // 读不到（权限被拒 / 文档无焦点）返回 null，pasteInto 会退回内部剪贴板
    const text = await navigator.clipboard.readText().catch(() => null)
    pasteInto(text)
  }, [pasteInto])


  // ---- 方向键：朝该方向空间上最近的节点（画布包围盒 + core 的邻居算法） ----
  const navigate = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down'): void => {
      const boxes = canvasRef.current?.getNodeBoxes() ?? []
      if (boxes.length === 0) return
      if (!selection) {
        wb.dispatch({ type: 'select', id: sheet.rootTopic.id })
        return
      }
      const next = findSpatialNeighbor(boxes, selection, dir)
      if (!next) return
      wb.dispatch({ type: 'select', id: next.id })
      canvasRef.current?.revealNode(next.id)
    },
    [selection, sheet.rootTopic.id, wb],
  )

  // ---- 节点图片（XMind 标准字段 image.src = xap:resources/<id>，字节落在归档成员里） ----
  const insertImage = useCallback(
    async (file: File): Promise<void> => {
      const id = selection ?? sheet.rootTopic.id
      if (file.size > IMAGE_MAX_BYTES) {
        setInfo({ title: t('insImage'), body: t('imgTooLarge') })
        return
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const probe = probeImageSize(bytes)
      if (!probe) {
        setInfo({ title: t('insImage'), body: t('imgUnsupported') })
        return
      }
      const member = `${RESOURCE_DIR}${makeUid('img')}`
      createdImageMembersRef.current.add(member)
      setRawMembers((prev) => new Map(prev).set(member, bytes))
      wb.mutateSheet((draft) => {
        const target = topicById(draft.rootTopic, id)
        if (!target) return
        target.image = { src: imageSrcOfMember(member), width: probe.width, height: probe.height, align: 'top' }
      })
    },
    [selection, sheet.rootTopic.id, wb, t],
  )
  /** 逐个建副本（⌘D / 右键菜单；中心主题跳过） */
  const duplicateIds = useCallback(
    (ids: string[]): void => {
      for (const id of ids) {
        if (id !== sheet.rootTopic.id) run({ op: 'duplicate', topicId: id })
      }
    },
    [sheet.rootTopic.id, run],
  )

  const insertImageRef = useRef(insertImage)
  insertImageRef.current = insertImage
  const pasteIntoRef = useRef(pasteInto)
  pasteIntoRef.current = pasteInto

  const removeImage = useCallback(() => {
    if (!selection) return
    wb.mutateSheet((draft) => {
      const target = topicById(draft.rootTopic, selection)
      if (target) delete target.image
    })
  }, [selection, wb])

  const selectionHasImage = Boolean(selected?.image?.src || (selected && getTopicExtras(selected).imageDataUrl))

  // ---- 右键菜单：画布只判定命中对象，条目与动作在这里组装 ----
  const buildContextMenu = useCallback(
    (hit: CanvasContextHit): CanvasContextEntry[] => {
      const items: CanvasContextEntry[] = []
      const sep = (): void => {
        if (items.length > 0 && items[items.length - 1] !== '-') items.push('-')
      }
      if (hit.kind === 'topic') {
        const topic = findTopic(hit.id)
        if (!topic) return items
        const isRoot = hit.id === sheet.rootTopic.id
        // 右键已选中的节点 = 菜单作用于整个多选；右键没选中的节点只作用于它自己
        const ids = selectedIds.includes(hit.id) ? selectedIds : [hit.id]
        const rootFree = ids.filter((id) => id !== sheet.rootTopic.id)
        items.push({ label: t('ctxEdit'), kbd: 'F2', run: () => wb.dispatch({ type: 'setEditing', editing: { id: hit.id } }) })
        items.push({ label: t('ctxAddChild'), kbd: 'Tab', run: () => run({ op: 'addChild', parentId: hit.id }, { edit: true }) })
        if (!isRoot) items.push({ label: t('ctxAddSibling'), kbd: 'Enter', run: () => run({ op: 'addSibling', topicId: hit.id }, { edit: true }) })
        sep()
        const tasked = topic.todo?.enabled === true
        items.push({ label: t('ctxTask'), checked: tasked, run: () => run({ op: 'setTodo', topicId: hit.id, enable: !tasked }) })
        if ((topic.children?.attached?.length ?? 0) > 0) {
          items.push({ label: topic.branch === 'folded' ? t('ctxExpand') : t('ctxCollapse'), run: () => run({ op: 'toggleFold', topicId: hit.id }) })
        }
        sep()
        if (rootFree.length > 0) items.push({ label: t('ctxCut'), kbd: `${MOD_KEY}X`, run: () => void copySelection(true, ids) })
        items.push({ label: t('ctxCopy'), kbd: `${MOD_KEY}C`, run: () => void copySelection(false, ids) })
        items.push({ label: t('ctxPaste'), kbd: `${MOD_KEY}V`, disabled: !hasClipboard, run: () => void pasteViaMenu() })
        if (rootFree.length > 0) items.push({ label: t('ctxDuplicate'), kbd: `${MOD_KEY}D`, run: () => duplicateIds(rootFree) })
        sep()
        items.push({ label: t('mRelationship'), kbd: `${MOD_KEY}L`, run: () => wb.dispatch({ type: 'setLinking', from: hit.id }) })
        // 概要 / 外框作用于当前多选区间（右键的节点须在其中）
        if (ids.length >= 2 && selectedIds.includes(hit.id)) {
          items.push({ label: t('mSummary'), kbd: `${MOD_KEY}G`, run: addSummary })
          items.push({ label: t('mBoundary'), kbd: `${MOD_KEY}B`, run: addBoundary })
        }
        if (!isRoot) items.push({ label: t('ctxFocusBranch'), run: () => focusBranch(hit.id) })
        items.push({ label: t('ctxCopyStyle'), run: () => copyStyleOf(hit.id) })
        items.push({ label: t('ctxPasteStyle'), disabled: !wb.state.copiedStyle, run: () => pasteStyleTo(hit.id) })
        sep()
        if (rootFree.length > 0) items.push({ label: t('ctxDeleteTopic'), kbd: '⌫', danger: true, run: () => run({ op: 'delete', topicIds: rootFree }, { select: null }) })
        return items
      }
      if (hit.kind === 'boundary') {
        const target: OverlayRef = { kind: 'boundary', parentId: hit.parentId, id: hit.id }
        items.push({ label: t('ctxRename'), run: () => canvasRef.current?.openOverlayEdit(target) })
        items.push('-')
        items.push({
          label: t('ctxDeleteBoundary'),
          danger: true,
          run: () => {
            run({ op: 'removeDecor', parentId: hit.parentId, decorId: hit.id })
            wb.dispatch({ type: 'selectBoundary', target: null })
          },
        })
        return items
      }
      if (hit.kind === 'relationship') {
        items.push({
          label: t('ctxRename'),
          run: () => canvasRef.current?.openOverlayEdit({ kind: 'relationship', id: hit.id }),
        })
        items.push('-')
        items.push({ label: t('ctxDeleteRelationship'), danger: true, run: () => run({ op: 'removeRelationship', relationshipId: hit.id }) })
        return items
      }
      // 空白处
      items.push({ label: t('ctxDetachHere'), run: () => createDetached({ x: hit.worldX, y: hit.worldY }) })
      items.push({ label: t('ctxPasteHere'), kbd: `${MOD_KEY}V`, disabled: !hasClipboard, run: () => void pasteViaMenu() })
      items.push('-')
      items.push({ label: t('mExpandAll'), run: () => run({ op: 'foldAll', topicId: sheet.rootTopic.id, folded: false }) })
      items.push({ label: t('mCollapseAll'), run: () => run({ op: 'foldAll', topicId: sheet.rootTopic.id, folded: true }) })
      if (state.focusRootId) items.push({ label: t('ctxExitFocus'), run: exitFocus })
      items.push('-')
      items.push({ label: t('ctxFit'), kbd: `${MOD_KEY}0`, run: () => canvasRef.current?.fitView() })
      return items
    },
    [findTopic, sheet.rootTopic.id, selectedIds, t, wb, run, hasClipboard, copySelection, pasteViaMenu, duplicateIds, addSummary, addBoundary, focusBranch, exitFocus, copyStyleOf, pasteStyleTo, createDetached, state.focusRootId],
  )

  /** 聚焦路径（根 → … → 聚焦分支）：状态栏面包屑，点上级即上移一层 */
  const focusTrail = useMemo(() => {
    const focusId = state.focusRootId
    if (!focusId) return []
    return (pathToTopic(sheet.rootTopic, focusId) ?? []).map((topic) => ({ id: topic.id, title: topic.title }))
  }, [state.focusRootId, sheet])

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
      else if (popover.kind === 'callout')
        wb.mutateSheet((draft) => {
          const target = topicById(draft.rootTopic, popover.topicId)
          if (!target) return
          // 写正版的真实形态（children.callout 子主题），不再写自有的 calloutText 字段
          setCalloutText(target, value, makeUid)
        })
      else if (popover.kind === 'formula')
        wb.mutateSheet((draft) => {
          const target = topicById(draft.rootTopic, popover.topicId) as (XMindTopic & { formula?: string }) | null
          if (!target) return
          if (value.trim()) target.formula = value.trim()
          else delete target.formula
        })
      setPopover(null)
    },
    [popover, run, wb],
  )

  // ---- find / replace（共享 FindPanel 的导图适配：命中在主题标题里；标签 / 标记命中只计数定位） ----
  interface FindHit {
    topicId: string
    start: number
    end: number
    /** 标签 / 标记命中（1205/7.md G12）：标题里没有可替换的文字区间，只参与计数与定位 */
    meta?: boolean
  }
  const findHitsRef = useRef<FindHit[]>([])
  const findListenersRef = useRef(new Set<() => void>())
  const findTarget = useMemo<FindTarget>(
    () => ({
      editable: true,
      search: (query, opts, activeIndex) => {
        const hits: FindHit[] = []
        const walk = (topic: XMindTopic): void => {
          for (const start of findInText(topic.title ?? '', query, opts)) hits.push({ topicId: topic.id, start, end: start + query.length })
          // 按标签 / 标记命中，与画布暗化同一判定（topicMatchesQuery）：正版按「优先级」「红旗」或某个标签筛节点是常见用法。
          // 此前查找面板只认标题——面板报 0 处命中，画布却留着标签 / 标记命中的节点不暗化，两处口径对不上
          const needle = query.trim().toLowerCase()
          if (needle && topicMatchesQuery(topic, needle) && !(topic.title ?? '').toLowerCase().includes(needle)) {
            hits.push({ topicId: topic.id, start: -1, end: -1, meta: true })
          }
          for (const c of topic.children?.attached ?? []) walk(c)
          for (const c of topic.children?.detached ?? []) walk(c)
          // 概要主题及其子树也在查找范围内（此前 ⌘F 搜不到概要里的文字）
          for (const c of topic.children?.summary ?? []) walk(c)
        }
        walk(wbRef.current.sheet.rootTopic)
        findHitsRef.current = hits
        setSearchQuery(query)
        if (hits.length > 0) {
          const at = hits[Math.min(Math.max(activeIndex, 0), hits.length - 1)]!
          wbRef.current.dispatch({ type: 'select', id: at.topicId })
          canvasRef.current?.focusNode(at.topicId)
        }
        return hits.length
      },
      activate: (index) => {
        const hit = findHitsRef.current[index]
        if (hit) {
          wbRef.current.dispatch({ type: 'select', id: hit.topicId })
          canvasRef.current?.focusNode(hit.topicId)
        }
      },
      replaceOne: (index, replacement) => {
        const hit = findHitsRef.current[index]
        // 标签 / 标记命中没有可替换的文字
        if (!hit || hit.meta) return
        wbRef.current.mutateSheet((draft) => {
          const topic = topicById(draft.rootTopic, hit.topicId)
          if (topic) topic.title = topic.title.slice(0, hit.start) + replacement + topic.title.slice(hit.end)
        })
      },
      replaceAll: (replacement) => {
        const hits = findHitsRef.current
        if (hits.length === 0) return
        wbRef.current.mutateSheet((draft) => {
          const byTopic = new Map<string, FindHit[]>()
          for (const hit of hits) {
            if (hit.meta) continue
            byTopic.set(hit.topicId, [...(byTopic.get(hit.topicId) ?? []), hit])
          }
          for (const [id, list] of byTopic) {
            const topic = topicById(draft.rootTopic, id)
            if (!topic) continue
            // apply from the end so earlier offsets stay valid
            let title = topic.title
            for (const hit of [...list].sort((a, b) => b.start - a.start)) title = title.slice(0, hit.start) + replacement + title.slice(hit.end)
            topic.title = title
          }
        })
      },
      clear: () => {
        findHitsRef.current = []
        setSearchQuery('')
      },
      onDocChanged: (listener) => {
        findListenersRef.current.add(listener)
        return () => findListenersRef.current.delete(listener)
      },
    }),
    [],
  )
  // the panel rescans after any map edit (typing, AI edits) so its match list never goes stale
  useEffect(() => {
    for (const listener of findListenersRef.current) listener()
  }, [state.revision])

  const openFind = useCallback((replace: boolean) => {
    setFindFocus((req) => ({ field: replace ? 'replace' : 'find', nonce: req.nonce + 1 }))
    setFindOpen(true)
  }, [])
  const closeFind = useCallback(() => setFindOpen(false), [])

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      const inField = Boolean(target.closest?.('input, textarea, [contenteditable="true"]'))
      const mod = IS_MAC ? e.metaKey : e.ctrlKey
      if (templatePickerOpen) return
      // 输入法合成中的按键是给输入法的，不当成应用快捷键
      if (e.isComposing) return
      if (e.key === 'Escape') {
        if (linkingFrom) wb.dispatch({ type: 'setLinking', from: null })
        if (popover) setPopover(null)
        if (state.zenMode) wb.dispatch({ type: 'setZenMode', on: false })
        return
      }
      // 画布全屏：F11 / ⌘⇧F / Ctrl+⇧F（不带修饰键，须排在 mod 门槛之前）
      if (e.key === 'F11' || (mod && e.shiftKey && e.key.toLowerCase() === 'f')) {
        e.preventDefault()
        void toggleFullscreen()
        return
      }
      if (!mod || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'n') {
        e.preventDefault()
        setTemplatePickerOpen(true)
        return
      }
      if (key === 'o') {
        e.preventDefault()
        void openViaDialog()
        return
      }
      if (key === 's') {
        e.preventDefault()
        void doSave(e.shiftKey ? 'saveAs' : 'save')
        return
      }
      // text fields keep their own history（对话栏输入框 / 查找框 / 节点内联编辑）
      if (inField) return
      if (key === 'z') {
        e.preventDefault()
        wb.dispatch({ type: e.shiftKey ? 'redo' : 'undo' })
        return
      }
      if (key === 'y') {
        e.preventDefault()
        wb.dispatch({ type: 'redo' })
        return
      }
      if (key === 'l') {
        e.preventDefault()
        startRelationship()
        return
      }
      if (key === 'g') {
        e.preventDefault()
        addSummary()
        return
      }
      if (key === 'b') {
        e.preventDefault()
        addBoundary()
        return
      }
      if (key === 'f' && !e.shiftKey) {
        e.preventDefault()
        openFind(false)
        return
      }
      if (key === 'h' && !e.shiftKey) {
        e.preventDefault()
        openFind(true)
        return
      }
      if (e.key === '0') {
        e.preventDefault()
        canvasRef.current?.fitView()
        return
      }
      if (e.key === '=' || e.key === '+') {
        e.preventDefault()
        canvasRef.current?.zoomIn()
        return
      }
      if (e.key === '-') {
        e.preventDefault()
        canvasRef.current?.zoomOut()
      }
    }
    // canvas keys（Tab / Enter / Space / Delete / 折叠）不吃输入框里的事件
    const onCanvasKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      if (target.closest?.('input, textarea, [contenteditable="true"], [role="dialog"]')) return
      if (view !== 'mindmap' || templatePickerOpen || state.pitchMode) return
      const mod = IS_MAC ? e.metaKey : e.ctrlKey
      if (e.key === 'Tab') {
        e.preventDefault()
        addChild()
        return
      }
      if (e.key === 'Enter' && !mod) {
        e.preventDefault()
        addSibling()
        return
      }
      // Space 的「轻点 = 编辑、按住拖 = 平移」由画布在 keyup 判定（要区分拖没拖过）
      // 方向键：在节点间移动焦点（1205/4-6.md）
      if (!mod && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        navigate(e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key === 'ArrowLeft' ? 'left' : 'right')
        return
      }
      if (e.key === 'F2' && selection) {
        e.preventDefault()
        wb.dispatch({ type: 'setEditing', editing: { id: selection } })
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelected()
        return
      }
      // ⌘V 不在这里拦：交给原生 paste 事件（不必申请剪贴板读权限就能拿到内容）
      const lower = e.key.toLowerCase()
      if (mod && lower === 'c') {
        e.preventDefault()
        void copySelection(false)
        return
      }
      if (mod && lower === 'x') {
        e.preventDefault()
        void copySelection(true)
        return
      }
      if (mod && lower === 'd') {
        e.preventDefault()
        duplicateIds(selectedIds)
        return
      }
      // ⌘K：给选中主题挂超链接（XMind 同款快捷键）
      if (mod && lower === 'k') {
        e.preventDefault()
        editHref()
        return
      }
      // `/`（或 ⌘/）：折叠 / 展开选中分支——XMind 同款快捷键（1205/5.md：此前只认 ⌘/）
      if ((e.key === '/' && !mod && !e.altKey) || (mod && e.key === '/')) {
        e.preventDefault()
        if (selection) run({ op: 'toggleFold', topicId: selection })
        return
      }
      // ⌘.：把选中分支下钻聚焦；已在聚焦中且没有选中主题时再按 = 退出聚焦
      if (mod && e.key === '.') {
        e.preventDefault()
        if (selection && selection !== state.focusRootId) focusBranch(selection)
        else if (state.focusRootId) exitFocus()
        return
      }
      // 收割 1205/1.md 差距 27：XMind 快捷键补齐
      if (mod && e.key === 'Enter') {
        e.preventDefault()
        insertParent()
        return
      }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault()
        moveSelected(e.key === 'ArrowUp' ? -1 : 1)
        return
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onCanvasKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onCanvasKey)
    }
  }, [
    view,
    templatePickerOpen,
    state.zenMode,
    state.pitchMode,
    popover,
    linkingFrom,
    selection,
    addSibling,
    addChild,
    deleteSelected,
    insertParent,
    moveSelected,
    addSummary,
    addBoundary,
    startRelationship,
    doSave,
    openViaDialog,
    openFind,
    run,
    wb,
    toggleFullscreen,
    navigate,
    copySelection,
    duplicateIds,
    editHref,
    focusBranch,
    exitFocus,
    selectedIds,
    state.focusRootId,
  ])

  // drag & drop .xmind
  useEffect(() => {
    const onDrop = (e: DragEvent): void => {
      e.preventDefault()
      const file = e.dataTransfer?.files?.[0]
      if (!file) return
      if (/\.xmind$/i.test(file.name)) {
        const path = window.chamindApi.getPathForFile(file)
        if (path) void openPath(path)
        return
      }
      // 图片文件拖进来 = 插到当前选中主题（没有选中则落中心主题）
      if (file.type.startsWith('image/') && view === 'mindmap' && !state.pitchMode) void insertImageRef.current(file)
    }
    const onDragOver = (e: DragEvent): void => e.preventDefault()
    window.addEventListener('drop', onDrop)
    window.addEventListener('dragover', onDragOver)
    return () => {
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('dragover', onDragOver)
    }
  }, [openPath, view, state.pitchMode])

  // ⌘V 走原生 paste 事件：只有它能在不申请剪贴板读权限的前提下拿到系统剪贴板内容。
  // 文本 → 解析成子树贴到选中主题下；图片 → 直接插入选中主题。
  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const target = e.target as HTMLElement
      if (target.closest?.('input, textarea, [contenteditable="true"]')) return
      if (templatePickerOpenRef.current || wbRef.current.state.pitchMode) return
      e.preventDefault()
      const image = Array.from(e.clipboardData?.items ?? []).find((item) => item.kind === 'file' && item.type.startsWith('image/'))
      if (image) {
        const file = image.getAsFile()
        if (file) void insertImageRef.current(file)
        return
      }
      pasteIntoRef.current(e.clipboardData?.getData('text/plain') ?? '')
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  // 节点图片解码：theme 的度量 / 导出按 image.src 来要 data URL，这里接上归档成员字节
  useEffect(() => {
    setImageSourceResolver((src) => {
      const member = imageMemberName(src)
      // 归档成员优先；保存时被回收的（撤销历史里还有引用）退回内存兜底字节
      const bytes = rawMembersRef.current.get(member) ?? evictedImageBytesRef.current.get(member)
      if (!bytes) return undefined
      let hit = imageCacheRef.current.get(member)
      // 成员名可能撞上另一份文档里的同名成员：字节对象不同就得重算
      if (!hit || hit.bytes !== bytes) {
        const probe = probeImageSize(bytes)
        if (!probe) return undefined
        hit = { bytes, source: { dataUrl: imageBytesToDataUrl(bytes, probe.mime), width: probe.width, height: probe.height } }
        imageCacheRef.current.set(member, hit)
      }
      return hit.source
    })
    return () => setImageSourceResolver(null)
  }, [])

  // autosave: every 30s and on window blur; untitled maps wait for an explicit first save
  useEffect(() => {
    if (!autoSave) return
    const tick = () => {
      // a native Save As dialog blurs the window: autosave must not queue a write behind a user-driven save
      if (!pathRef.current || busyRef.current || !dirtyRef.current) return
      void doSave('save')
    }
    const id = window.setInterval(tick, 30_000)
    window.addEventListener('blur', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('blur', tick)
    }
  }, [autoSave, doSave])

  window.__chamindZoom = (dir) => {
    if (dir === 'in') canvasRef.current?.zoomIn()
    else if (dir === 'out') canvasRef.current?.zoomOut()
    else if (dir === 'fit') canvasRef.current?.fitView()
    else canvasRef.current?.zoomReset()
  }

  // ---- AI 对话栏 ↔ 导图对接 ----
  const aiAccess = useMemo<ChamindDocAccess>(
    () => ({
      getSheet: () => wbRef.current.sheet,
      getSelectedId: () => wbRef.current.selection,
      getSelectionScope: () => {
        const { sheet: current, selection: picked } = wbRef.current
        if (!picked || picked === current.rootTopic.id) return null
        const topic = topicById(current.rootTopic, picked)
        return topic ? { title: topic.title, notes: topic.notes?.plain?.content || undefined } : null
      },
      getFilePath: () => pathRef.current,
      mutate: (recipe) => wbRef.current.mutateSheet(recipe),
      applyOp: (op: SheetOp) => {
        // dry-run first: the reducer is pure, so a rejected op never pollutes the history
        if (!reduceSheet(wbRef.current.sheet, op).ok) return false
        wbRef.current.run(op)
        return true
      },
      replaceMap: ({ root, structureClass, paletteId, variation }) => {
        const rootId = makeUid('root')
        const title = root.title
        wbRef.current.dispatch({
          type: 'mutateSheet',
          recipe: (draft) => {
            const sk = ALL_SKELETONS.find((x) => x.structureClass === structureClass)
            const d = draft as XMindSheet & { chamindConfig?: Record<string, unknown> }
            d.rootTopic = { ...root, id: rootId, structureClass }
            delete d.relationships
            d.title = title
            // 与骨架卡 / 结构下拉同口径（skeletonConfigPatch）：标准文件没指定配色时保持文件自带的主题，只记骨架编号
            d.chamindConfig = {
              ...(sk ? skeletonConfigPatch(draft, sk, { switchTheme: Boolean(paletteId) }) : ((d.chamindConfig ?? {}) as Record<string, unknown>)),
              ...(paletteId ? { themeId: paletteId } : {}),
              ...(variation ? { variation } : {}),
            }
          },
        })
        return rootId
      },
      select: (id) => wbRef.current.dispatch({ type: 'select', id }),
    }),
    [],
  )

  const aiDeps = useMemo<ChamindAiDeps>(
    () => ({
      access: aiAccess,
      getSnapshot: (): ChamindSnapshot => ({
        sheets: structuredClone(wbRef.current.state.sheets),
        activeSheet: wbRef.current.state.activeSheet,
      }),
      restoreSnapshot: (snapshot) => {
        wbRef.current.dispatch({ type: 'restoreSheets', sheets: structuredClone(snapshot.sheets), activeSheet: snapshot.activeSheet })
        requestFit()
      },
      onPrompt: (text) => {
        // an untitled map takes its provisional tab name from the first request
        if (pathRef.current) return
        const name = nameFromPrompt(text)
        if (name) window.chamindApi.setProvisionalTitle(`${name}.xmind`)
      },
      onRunDone: (mutated) => {
        // AI 重排/建图后画布边界变了：整图回到视野内
        if (mutated) requestFit()
      },
      navigateTo: (topicId) => {
        if (wbRef.current.state.viewMode !== 'mindmap') wbRef.current.dispatch({ type: 'setViewMode', viewMode: 'mindmap' })
        wbRef.current.dispatch({ type: 'select', id: topicId })
      },
    }),
    [aiAccess, requestFit],
  )
  // dev/verify aid (CDP)：图片入口 / 保存序列化（文件对话框无法自动化）
  useEffect(() => {
    window.__chamindVerify = {
      insertImage: (file) => insertImageRef.current(file),
      serialize: async () => {
        // 与 doSave 同一条路：先出缩略图，正文取同一时刻的画布集
        const st = wbRef.current.state
        const thumbnail = await renderSheetThumbnail(st.sheets[st.activeSheet] ?? st.sheets[0])
        const bytes = serialize(thumbnail, st.sheets)
        let binary = ''
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        return { b64: btoa(binary), members: [...rawMembersRef.current.keys()] }
      },
      /** 当前画布集的 SVG 导出串（导出菜单走文件对话框，无法自动化） */
      svg: () => fullLayoutToSvg(wbRef.current.sheet),
    }
    return () => {
      delete window.__chamindVerify
    }
  }, [serialize])

  // dev/verify aid (CDP): run one chamind tool against the live document
  window.__chamindTool = (name, input) =>
    Promise.resolve(createChamindSkill(aiAccess).executeTool({ id: 'verify', name, input }, new AbortController().signal))

  const dockLabels: DockLabels = {
    panelTitle: t('aiPanelTitle'),
    layoutMenu: t('aiDockLayoutTitle'),
    dockLeft: t('aiDockLeft'),
    dockRight: t('aiDockRight'),
    dockBottom: t('aiDockBottom'),
    dockTop: t('aiDockTop'),
    float: t('aiDockFloat'),
    maximize: t('aiDockMaximize'),
    restore: t('aiDockRestore'),
    collapse: t('aiCollapsePanel'),
  }

  const findStrings: FindPanelStrings = {
    findPlaceholder: t('findPlaceholder'),
    replacePlaceholder: t('replacePlaceholder'),
    matchCase: t('matchCase'),
    wholeWord: t('wholeWord'),
    noResults: t('noResults'),
    prevMatch: t('prevMatch'),
    nextMatch: t('nextMatch'),
    closeEsc: t('closeEsc'),
    replace: t('replace'),
    replaceAll: t('replaceAll'),
  }

  // ---- boot screens（html 同款 .center-note） ----
  if (status === 'loading') {
    return (
      <div className="center-note">
        <span className="boot-wordmark">chaMind</span>
        {t('loading')}
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="center-note center-note-column">
        <span className="boot-wordmark">chaMind</span>
        <span className="center-note-msg">{loadError}</span>
        <span className="center-note-actions">
          <button type="button" className="note-btn" onClick={() => void openViaDialog()}>
            {t('mOpen')}
          </button>
          <button
            type="button"
            className="note-btn note-btn-primary"
            onClick={() => {
              newBlank()
              setTemplatePickerOpen(true)
            }}
          >
            {t('mNewTpl')}
          </button>
        </span>
      </div>
    )
  }

  const popoverBox = popover ? canvasRef.current?.nodeScreenBox(popover.topicId) : null

  return (
    <div className={`app${zenMode ? ' is-zen' : ''}${isFullscreen && fsFormatOpen ? ' is-fs-format' : ''}`}>
      <DockShell
        className={`app-main${MAC_TRAFFIC_LIGHTS ? ' mac-standalone' : ''}`}
        storageKey="aichamind.dock"
        open={aiOpen}
        onOpenChange={setAiOpen}
        panelAvailable={aiSidebarEnabled || aiOpen}
        labels={dockLabels}
        renderPanel={(dockChrome) => <AiPanel deps={aiDeps} filePath={filePath} preset={aiPreset} dockChrome={dockChrome} />}
      >
        <div className="editor-col">
          {/* ribbon inside the dock body: a left/right docked AI panel spans the
              full window height, level with the ribbon's top edge */}
          <Ribbon
            disabled={status !== 'ready'}
            dirty={dirty}
            macTrafficLights={MAC_TRAFFIC_LIGHTS}
            onOpenDialog={() => void openViaDialog()}
            recentFiles={recentFiles}
            onOpenRecent={(path) => void openRecent(path)}
            onClearRecents={() => {
              clearRecentFiles()
              setRecentFiles([])
            }}
            onExport={(kind) => void runExport(kind)}
            onSave={() => void doSave('save')}
            onSaveAs={() => void doSave('saveAs')}
            canUndo={wb.canUndo}
            canRedo={wb.canRedo}
            onUndo={() => wb.dispatch({ type: 'undo' })}
            onRedo={() => wb.dispatch({ type: 'redo' })}
            onFind={() => openFind(false)}
            autoSave={autoSave}
            onToggleAutoSave={setAutoSave}
            aiPanelAvailable={!dockedEditor && status === 'ready'}
            aiPanelOpen={aiOpen}
            onToggleAiPanel={() => setAiOpen((v) => !v)}
            onAiPreset={(text) => {
              if (dockedRef.current) return
              setAiOpen(true)
              presetNonceRef.current += 1
              setAiPreset({ text, nonce: presetNonceRef.current })
            }}
            hasSelection={Boolean(selection)}
            isRootSelected={isRootSelected}
            onAddSibling={addSibling}
            onAddChild={addChild}
            onCreateDetached={() => createDetached({ x: 240, y: -160 })}
            onStartRelationship={startRelationship}
            onAddSummary={addSummary}
            onAddBoundary={addBoundary}
            onToggleMarker={toggleMarker}
            onToggleSticker={toggleSticker}
            onToggleTodo={toggleTodo}
            onEditNotes={editNotes}
            onEditLabels={editLabels}
            onEditHref={editHref}
            onEditFormula={editFormula}
            onInsertParent={insertParent}
            onEditCallout={editCallout}
            onInsertImage={() => imageInputRef.current?.click()}
            onRemoveImage={removeImage}
            canRemoveImage={selectionHasImage}
            structureId={selected?.structureClass ?? sheet.rootTopic.structureClass ?? 'org.xmind.ui.map.unbalanced'}
            onChangeStructure={changeStructure}
            inspectorOpen={state.inspectorOpen && view === 'mindmap'}
            onToggleInspector={() => wb.dispatch({ type: 'toggleInspector' })}
            onFit={() => canvasRef.current?.fitView()}
            view={view}
            onView={(mode) => wb.dispatch({ type: 'setViewMode', viewMode: mode })}
            zenMode={zenMode}
            onToggleZen={() => wb.dispatch({ type: 'setZenMode', on: !zenMode })}
            onStartPitch={() => wb.dispatch({ type: 'setPitchMode', on: true })}
          />

          <div className="app-content">
            {reloadOffer && (
              <div className="disk-notice" role="status">
                <span>{t('diskChangedMsg')}</span>
                <button type="button" onClick={() => void reloadChanged(reloadOffer)}>
                  {t('dReload')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.chamindApi.ackFileChangedOnDisk()
                    setReloadOffer(null)
                  }}
                >
                  {t('dKeepMine')}
                </button>
              </div>
            )}
            {findOpen && <FindPanel target={findTarget} strings={findStrings} onClose={closeFind} focusRequest={findFocus} />}

            {/* 退出胶囊挂工作区层：画布/大纲两视图都可见（原在画布 pane 内，大纲视图无退出——1205 二报 Bug①）。
                全屏时同一位置换成「退出全屏」：全屏已联动专注模式，一个胶囊管两件事 */}
            {zenMode || isFullscreen ? (
              <button
                type="button"
                className="present-exit"
                onClick={() => {
                  if (isFullscreen) void toggleFullscreen()
                  else wb.dispatch({ type: 'setZenMode', on: false })
                }}
              >
                {isFullscreen ? t('fullscreenExit') : t('zenExit')}
              </button>
            ) : null}

            <div className={`workspace view-${view}`}>
              {view === 'outliner' ? (
                <div className="pane pane-outliner">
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
                    onToggleTodo={toggleTodoCheck}
                  />
                </div>
              ) : (
                <>
                  <div className="pane pane-canvas">
                    {/* the editing surface: html's preview stage, holding the mind-map canvas */}
                    <div className="canvas-stage chamind-canvas-area" ref={canvasAreaRef}>
                      <ChamindCanvas
                        ref={canvasRef}
                        sheet={sheet}
                        revision={state.revision}
                        selectedIds={selectedIds}
                        editing={editing}
                        linkingFrom={linkingFrom}
                        linkingHint={t('linkingHint')}
                        searchQuery={searchQuery}
                        onSelect={(id, additive) => {
                          if (id === null) wb.dispatch({ type: 'select', id: null })
                          else if (additive) wb.dispatch({ type: 'toggleSelect', id })
                          else wb.dispatch({ type: 'select', id })
                        }}
                        onStartEdit={(id) =>
                          wb.dispatch({ type: 'setEditing', editing: { id, initialText: findTopic(id)?.title ?? '' } })
                        }
                        onCommitEdit={commitEdit}
                        onEditTab={(id, shift) => {
                          // 提交后按住的是同一个主题：Tab = 在它下面加子主题并进入编辑；Shift+Tab = 升一级
                          if (shift) {
                            if (id !== sheet.rootTopic.id) wb.outdentTopic(id)
                            return
                          }
                          run({ op: 'addChild', parentId: id }, { edit: true })
                        }}
                        mutateSheet={wb.mutateSheet}
                        onToggleTodo={toggleTodoCheck}
                        onCancelEdit={() => wb.dispatch({ type: 'setEditing', editing: null })}
                        onToggleFold={(id) => run({ op: 'toggleFold', topicId: id })}
                        onCreateDetached={createDetached}
                        onRelate={relate}
                        onSelectRelationship={(relId) => wb.dispatch({ type: 'selectRelationship', id: relId })}
                        selectedRelId={state.selectedRelId}
                        onZoomChanged={setZoom}
                        onQuickAddChild={(id) => run({ op: 'addChild', parentId: id }, { edit: true })}
                        onMoveTopic={(topicId, newParentId, index) => run({ op: 'move', topicId, newParentId, index })}
                        onSetPosition={(topicId, x, y) => run({ op: 'setPosition', topicId, x, y })}
                        onDetachTopic={(topicId, pos) => run({ op: 'detachTopic', topicId, x: pos.x, y: pos.y })}
                        onSetRelControl={(relId, which, dx, dy) =>
                          wb.mutateSheet((draft) => {
                            const d = draft as {
                              chamindConfig?: { relControls?: Record<string, { cp1?: { dx: number; dy: number }; cp2?: { dx: number; dy: number } }> }
                            }
                            if (!d.chamindConfig) d.chamindConfig = {}
                            if (!d.chamindConfig.relControls) d.chamindConfig.relControls = {}
                            const cur = d.chamindConfig.relControls[relId] ?? {}
                            d.chamindConfig.relControls[relId] = { ...cur, [which]: { dx, dy } }
                          })
                        }
                        onSetSelection={(ids) => wb.dispatch({ type: 'setSelection', ids })}
                        focusRootId={state.focusRootId}
                        onFocusBranch={focusBranch}
                        onExitFocusBranch={exitFocus}
                        onCopyStyleOf={copyStyleOf}
                        onPasteStyleTo={pasteStyleTo}
                        onDeleteTopic={deleteTopicById}
                        onToggleTodoCheck={toggleTodoCheck}
                        onCycleMarker={cycleMarker}
                        onOpenBadge={openBadge}
                        selectedBoundary={liveBoundary}
                        onSelectBoundary={(target) => wb.dispatch({ type: 'selectBoundary', target })}
                        onRenameOverlay={renameOverlay}
                        getContextMenu={buildContextMenu}
                        overlayPlaceholder={t('ctxOverlayPlaceholder')}
                      />
                      {/* 节点锚定 Popover：笔记/标签/链接/公式/标注（替代旧全屏弹窗） */}
                      {popover && popoverBox ? (
                        <div
                          className="xm-node-popover"
                          role="dialog"
                          style={{ left: popoverBox.left + popoverBox.width / 2 - 150, top: popoverBox.top + popoverBox.height + 10 }}
                        >
                          <div className="xm-node-popover-head">
                            {popover.kind === 'notes'
                              ? t('dNotesTitle')
                              : popover.kind === 'labels'
                                ? t('dLabelTitle')
                                : popover.kind === 'formula'
                                  ? t('dFormulaTitle')
                                  : popover.kind === 'callout'
                                    ? t('dCalloutTitle')
                                    : t('dHrefTitle')}
                          </div>
                          <PopoverField key={popover.kind + popover.topicId} spec={popover} onCommit={commitPopover} onCancel={() => setPopover(null)} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {/* 右侧栏收起后的耳标（1205/2.md「右侧栏不能没有隐藏展开按钮」）：贴画布右缘，点开还原面板 */}
                  {!state.inspectorOpen && !zenMode ? (
                    <button
                      type="button"
                      className="ins-ear"
                      title={t('insShow')}
                      aria-label={t('insShow')}
                      onClick={() => wb.dispatch({ type: 'toggleInspector' })}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                        <path d="M13 8H6M9.5 4.5L6 8l3.5 3.5M2 3v10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  ) : null}
                  {state.inspectorOpen || (isFullscreen && fsFormatOpen) ? (
                    <div className="pane pane-inspector">
                      <XMindInspector
                        sheet={sheet}
                        selectedIds={selectedIds}
                        mutateSheet={wb.mutateSheet}
                        onChangeStructure={changeStructure}
                        onChangeSkeleton={(sk) => applySkeleton(sk, { switchTheme: true })}
                        onCollapse={() => (isFullscreen ? setFsFormatOpen(false) : wb.dispatch({ type: 'toggleInspector' }))}
                        copiedStyle={wb.state.copiedStyle}
                        onCopyStyle={copyStyle}
                        onPasteStyle={pasteStyle}
                        onResetStyle={resetStyle}
                        onSyncStyleToChildren={syncStyleToChildren}
                        onStartPitch={() => wb.dispatch({ type: 'setPitchMode', on: true })}
                        selectedBoundary={liveBoundary}
                        selectedRelationshipId={state.selectedRelId}
                        onRenameBoundary={(title) => {
                          if (liveBoundary) renameOverlay({ kind: 'boundary', ...liveBoundary }, title)
                        }}
                        onDeleteBoundary={deleteSelected}
                        onRenameRelationship={(title) => {
                          if (state.selectedRelId) renameOverlay({ kind: 'relationship', id: state.selectedRelId }, title)
                        }}
                        onDeleteRelationship={deleteSelected}
                      />
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <XMindStatusBar
              sheets={state.sheets}
              activeSheet={state.activeSheet}
              topicCount={topicCount}
              zoom={zoom}
              saveState={saveState}
              dirty={dirty}
              wordCount={wordCount}
              focusBranchTitle={state.focusRootId ? findTopic(state.focusRootId)?.title ?? null : null}
              focusTrail={focusTrail}
              onFocusTrail={(id) => wb.dispatch({ type: 'setFocusRoot', topicId: id })}
              onExitFocusBranch={exitFocus}
              onSelectSheet={(i) => wb.dispatch({ type: 'selectSheet', index: i })}
              onAddSheet={() => wb.dispatch({ type: 'addSheet' })}
              onDuplicateSheet={(i) => wb.dispatch({ type: 'duplicateSheet', index: i })}
              onDeleteSheet={(i) => wb.dispatch({ type: 'deleteSheet', index: i })}
              onRenameSheet={(i, title) => wb.dispatch({ type: 'renameSheetByIndex', index: i, title })}
              onZoom={(action) => window.__chamindZoom?.(action)}
              inspectorOpen={state.inspectorOpen}
              onToggleInspector={() => wb.dispatch({ type: 'toggleInspector' })}
              fullscreen={isFullscreen}
              onToggleFullscreen={() => void toggleFullscreen()}
              onSetZoom={(z) => {
                // 直接缩放到指定值：画布内部监听该事件
                window.dispatchEvent(new CustomEvent('chamind:zoom-to', { detail: z }))
              }}
              onSetSheetTabColor={(_index, color) =>
                wb.mutateSheet((draft) => {
                  const d = draft as { chamindConfig?: { tabColor?: string } }
                  if (!d.chamindConfig) d.chamindConfig = {}
                  if (color) d.chamindConfig.tabColor = color
                  else delete d.chamindConfig.tabColor
                })
              }
            />
            {/* 全屏态右下角控制胶囊（1205/3.md #8）：缩放 −/100%/+、适应画布、临时呼出格式栏 */}
            {isFullscreen && view === 'mindmap' ? (
              <div className="fs-dock" role="toolbar" aria-label={t('fsDock')}>
                <button type="button" className="fs-dock-btn" title={t('mZoomOut')} aria-label={t('mZoomOut')} onClick={() => window.__chamindZoom?.('out')}>
                  −
                </button>
                <button type="button" className="fs-dock-btn fs-dock-zoom" title={t('sbZoom')} aria-label={t('sbZoom')} onClick={() => window.__chamindZoom?.('reset')}>
                  {Math.round(zoom * 100)}%
                </button>
                <button type="button" className="fs-dock-btn" title={t('mZoomIn')} aria-label={t('mZoomIn')} onClick={() => window.__chamindZoom?.('in')}>
                  +
                </button>
                <span className="fs-dock-sep" aria-hidden />
                <button type="button" className="fs-dock-btn" title={t('zoomFit')} aria-label={t('zoomFit')} onClick={() => window.__chamindZoom?.('fit')}>
                  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                    <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`fs-dock-btn${fsFormatOpen ? ' is-on' : ''}`}
                  title={fsFormatOpen ? t('insHide') : t('insShow')}
                  aria-label={fsFormatOpen ? t('insHide') : t('insShow')}
                  aria-pressed={fsFormatOpen}
                  onClick={() => setFsFormatOpen((v) => !v)}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                    <path d="M2 4h12M2 8h8M2 12h12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </DockShell>

      {templatePickerOpen && (
        <TemplatePickerDialog
          onClose={() => setTemplatePickerOpen(false)}
          onPickBlank={() => {
            if (!confirmDiscard()) return
            newBlank()
            setTemplatePickerOpen(false)
          }}
          onPickSkeleton={(sk) => {
            if (!confirmDiscard()) return
            openSkeletonPreset(sk)
            setTemplatePickerOpen(false)
          }}
          onPickTemplate={(tpl) => {
            if (!confirmDiscard()) return
            openTemplate(tpl)
            setTemplatePickerOpen(false)
          }}
        />
      )}
      {/* 节点图片入口（Ribbon 插入 › 更多）：系统文件对话框只认 <input type=file> */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/svg+xml"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void insertImage(file)
        }}
      />
      <InfoDialog title={info?.title ?? ''} body={info?.body ?? ''} onClose={() => setInfo(null)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {state.pitchMode ? <PitchShow sheet={sheet} onClose={() => wb.dispatch({ type: 'setPitchMode', on: false })} /> : null}
    </div>
  )
}

// ---- Popover field ----------------------------------------------------------

function PopoverField(props: { spec: NonNullable<PopoverSpec>; onCommit: (value: string) => void; onCancel: () => void }): ReactElement {
  const t = useI18n().t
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
            e.stopPropagation()
            // 输入法合成中的 Enter / Escape 是「确认 / 取消拼音」，不是提交编辑（真机实测：合成中按 Enter
            // 收到 key='Enter' 且 isComposing=true，不拦的话中文每确认一个词浮层就关掉）
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') props.onCommit(value)
            else if (e.key === 'Escape') props.onCancel()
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

// ⌥↑/⌥↓ 同级移动用：定位主题在父级 attached 里的位置
// 下钻 attached / detached / summary 三张表：自由主题的子级、概要主题的子级同样能在同级间上下移
function findSiblingCtx(root: XMindTopic, id: string): { parent: XMindTopic; siblings: XMindTopic[]; index: number } | null {
  const attached = root.children?.attached ?? []
  const idx = attached.findIndex((c) => c.id === id)
  if (idx >= 0) return { parent: root, siblings: attached, index: idx }
  for (const c of [...attached, ...(root.children?.detached ?? []), ...(root.children?.summary ?? [])]) {
    const hit = findSiblingCtx(c, id)
    if (hit) return hit
  }
  return null
}

// ---- dialogs ----------------------------------------------------------------

function InfoDialog(props: { title: string; body: string; onClose: () => void }): ReactElement {
  const t = useI18n().t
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
  const t = useI18n().t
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
    ['Ctrl+F / Ctrl+H', t('tbFind') + ' / ' + t('replace')],
    ['Ctrl+0', t('mFit')],
    ['Ctrl+= / Ctrl+-', t('mZoomIn') + ' / ' + t('mZoomOut')],
    ['Ctrl+N / Ctrl+O / Ctrl+S', t('mNewTpl') + ' / ' + t('mOpen') + ' / ' + t('mSave')],
    [t('dblCanvas'), t('mDetached')],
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

/** an untitled map's provisional name: the request minus its lead-in verbs / punctuation */
function nameFromPrompt(text: string): string | null {
  const cleaned = text
    .replace(/^(?:帮我|请你|请|麻烦|能不能|可否|我想|我要|生成|创建|制作|做|画|来|一张|一个|关于|把|将|\s)+/, '')
    .replace(/(?:思维导图|导图|脑图|mind\s*map)/gi, ' ')
    .replace(/[\s\p{P}]+/gu, ' ')
    .trim()
  return cleaned.split(' ').filter(Boolean).slice(0, 6).join(' ').slice(0, 24).trim() || null
}

function attached(topic: XMindTopic): XMindTopic[] {
  return topic.children?.attached ?? []
}

/** 按 id 找主题：attached / detached / summary 都走（概要主题的编辑 / 查找 / 删除与普通主题同权） */
function topicById(root: XMindTopic, id: string): XMindTopic | null {
  return findTopicInTree(root, id)
}

/** 根 → 目标的主题路径（状态栏聚焦面包屑用） */
function pathToTopic(root: XMindTopic, id: string): XMindTopic[] | null {
  if (root.id === id) return [root]
  const lists = [attached(root), root.children?.detached ?? [], root.children?.summary ?? []]
  for (const list of lists) {
    for (const c of list) {
      const hit = pathToTopic(c, id)
      if (hit) return [root, ...hit]
    }
  }
  return null
}

function countTopics(root: XMindTopic): number {
  let n = 1
  for (const c of root.children?.attached ?? []) n += countTopics(c)
  for (const c of root.children?.detached ?? []) n += countTopics(c)
  for (const c of root.children?.summary ?? []) n += countTopics(c)
  return n
}

function findParentAndIndex(root: XMindTopic, id: string): { parent: XMindTopic; index: number } | null {
  const kids = attached(root)
  const idx = kids.findIndex((c) => c.id === id)
  if (idx >= 0) return { parent: root, index: idx }
  // 概要主题的子级也能被概括 / 加外框（父级 = 概要主题）
  for (const c of [...kids, ...(root.children?.summary ?? [])]) {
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
