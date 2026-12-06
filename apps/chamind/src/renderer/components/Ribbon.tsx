// src/renderer/components/Ribbon.tsx
// chaMind Ribbon（收割 html 编辑器布局，base apps/html components/Ribbon.tsx）：
// QAT 快捷行（新建 / 打开▾ / 导出▾ ∣ 保存 / 另存为 / 撤销 / 重做 / 查找 / 自动保存）
// + 80px 功能区（察元 AI ｜ 插入 ｜ 结构 ｜ 视图 ｜ 演示）。DOM 结构、类名与度量
// 与 html/docs 的 ribbon 一致；差异只在功能区里装的是导图命令。

import { useRef, useState, type ReactElement } from 'react'
import {
  ChayuanAiMark,
  RibbonCollapseButton,
  RibbonExpandButton,
  useDismissablePopover,
  useRibbonCollapse,
} from '@chaoffice/ui'
import { useI18n } from '../i18n/locale'
import { markerGroupLabel, markerLabel, stickerLabel, structureName } from '../i18n/catalog'
import type { StringKey } from '../i18n/locale'
import type { ExportKind } from '../../shared/ipc'
import { ALL_STRUCTURES, MARKER_GROUPS, STICKER_CATALOG_MERGED, type RecentFileEntry } from '../chamind/theme'
import { IconChevronDown, IconPalette, IconPlay, IconPlus, IconRedo, IconSave, IconSearch, IconSummarize, IconUndo, IconWand } from './icons'
import { BoundaryGlyph, ChildGlyph, FitGlyph, FormatGlyph, RelGlyph, StarGlyph, StructGlyph, SummaryGlyph, SiblingGlyph, FreeGlyph, MindMapGlyph, OutlineGlyph, ZenGlyph } from './mind-glyphs'

export type ViewMode = 'mindmap' | 'outliner'

export const VIEW_MODES: ViewMode[] = ['mindmap', 'outliner']

const VIEW_LABEL: Record<ViewMode, StringKey> = {
  mindmap: 'viewMindmap',
  outliner: 'viewOutliner',
}

const VIEW_ICON: Record<ViewMode, (p: { size?: number }) => ReactElement> = {
  mindmap: MindMapGlyph,
  outliner: OutlineGlyph,
}

/** Ribbon AI 风格预设的五个方向（与 html 同键位，chaMind 词条覆写为导图配色语义） */
const THEME_DIRECTIONS: StringKey[] = [
  'aiThemeMinimal',
  'aiThemeEditorial',
  'aiThemeTech',
  'aiThemePlayful',
  'aiThemeDark',
]

/** 「演示」菜单：全屏演说 / ZEN 专注 */
type PresentItem = { kind: 'pitch' | 'zen'; label: StringKey; run: () => void }

interface Props {
  /** no map is ready yet */
  disabled: boolean
  dirty: boolean
  /** mac standalone window: the traffic lights sit in the QAT row's left 84px */
  macTrafficLights: boolean
  /** ⌘N：弹出模板选择 */
  /** ⌘O：系统打开对话框 */
  onOpenDialog: () => void
  recentFiles: RecentFileEntry[]
  onOpenRecent: (path: string) => void
  onClearRecents: () => void
  onExport: (kind: ExportKind) => void
  onSave: () => void
  onSaveAs: () => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onFind: () => void
  autoSave: boolean
  onToggleAutoSave: (on: boolean) => void
  aiPanelAvailable: boolean
  aiPanelOpen: boolean
  onToggleAiPanel: () => void
  /** ribbon AI 预设：直接发给对话栏（运行中则落输入框） */
  onAiPreset: (text: string) => void
  hasSelection: boolean
  isRootSelected: boolean
  onAddSibling: () => void
  onAddChild: () => void
  onCreateDetached: () => void
  onStartRelationship: () => void
  onAddSummary: () => void
  onAddBoundary: () => void
  onToggleMarker: (markerId: string) => void
  onToggleSticker: (stickerId: string) => void
  onToggleTodo: () => void
  onEditNotes: () => void
  onEditLabels: () => void
  onEditHref: () => void
  onEditFormula: () => void
  onInsertParent: () => void
  onEditCallout: () => void
  /** 1205/4-6.md：节点本地图片（标准 image.src 通道） */
  onInsertImage: () => void
  onRemoveImage: () => void
  canRemoveImage: boolean
  structureId: string
  onChangeStructure: (structureId: string) => void
  inspectorOpen: boolean
  onToggleInspector: () => void
  onFit: () => void
  view: ViewMode
  onView: (view: ViewMode) => void
  zenMode: boolean
  onToggleZen: () => void
  onStartPitch: () => void
}

/** which ribbon popover is open (one at a time, like html's InsertPopover) */
type RibbonPopover = 'open' | 'export' | 'theme' | 'marker' | 'insert' | 'structure' | 'present' | null

const ICON = 20

export function Ribbon(p: Props) {
  const { t } = useI18n()
  const collapse = useRibbonCollapse('chamindapp.ribbonCollapsed', { collapse: t('ribbonCollapse'), expand: t('ribbonExpand') })
  const [pop, setPop] = useState<RibbonPopover>(null)
  const openRef = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const themeRef = useRef<HTMLDivElement>(null)
  const markerRef = useRef<HTMLDivElement>(null)
  const insertRef = useRef<HTMLDivElement>(null)
  const structureRef = useRef<HTMLDivElement>(null)
  const presentRef = useRef<HTMLDivElement>(null)
  useDismissablePopover(pop !== null, () => setPop(null), {
    inside: () => [openRef.current, exportRef.current, themeRef.current, markerRef.current, insertRef.current, structureRef.current, presentRef.current],
    escape: true,
  })
  const toggle = (which: Exclude<RibbonPopover, null>) => setPop((cur) => (cur === which ? null : which))
  const [markerTab, setMarkerTab] = useState<'marker' | 'sticker'>('marker')

  const off = p.disabled
  const has = p.hasSelection
  const siblingOk = has && !p.isRootSelected
  const currentStructure = ALL_STRUCTURES.find((x) => x.id === p.structureId) ?? ALL_STRUCTURES[0]!

  const presentItems: PresentItem[] = [
    { kind: 'pitch', label: 'tbPitch', run: p.onStartPitch },
    { kind: 'zen', label: 'mZenMode', run: p.onToggleZen },
  ]

  const insertItems: Array<{ key: StringKey; run: () => void; disabled?: boolean }> = [
    { key: 'mTodo', run: p.onToggleTodo },
    { key: 'mNotes', run: p.onEditNotes },
    { key: 'mLabel', run: p.onEditLabels },
    { key: 'mHref', run: p.onEditHref },
    { key: 'insFormula', run: p.onEditFormula },
    { key: 'mInsertParent', run: p.onInsertParent },
    { key: 'mCallout', run: p.onEditCallout },
    { key: 'insImage', run: p.onInsertImage },
    { key: 'insRemoveImage', run: p.onRemoveImage, disabled: !p.canRemoveImage },
  ]

  return (
    <div className={`ribbon ${collapse.rootClass}`} ref={collapse.rootRef}>
      {/* quick-access row above the ribbon body (new / open / save / undo / redo / find / autosave), same as the docs QAT row */}
      <div className={`ribbon-tabs${p.macTrafficLights ? ' ribbon-tabs-mac' : ''}`}>
        {/* ---- 打开：主按钮开系统对话框，▾ 展开最近文件 ---- */}
        <div className="rb-split rb-open-split" ref={openRef}>
          <button
            type="button"
            className="qa-btn qa-text rb-split-main"
            data-tip={t('mOpen')}
            aria-label={t('mOpen')}
            disabled={off}
            onMouseDown={(e) => e.preventDefault()}
            onClick={p.onOpenDialog}
          >
            {t('rbOpenMenu')}
          </button>
          <button
            type="button"
            className={`qa-btn rb-split-caret${pop === 'open' ? ' active' : ''}`}
            data-tip={t('lnRecents')}
            aria-label={t('lnRecents')}
            aria-haspopup="menu"
            aria-expanded={pop === 'open'}
            disabled={off}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('open')}
          >
            <IconChevronDown size={14} />
          </button>
          {pop === 'open' && (
            <div className="rb-menu rb-open-menu" role="menu">
              {p.recentFiles.length === 0 ? <div className="rb-menu-empty">{t('rbRecentEmpty')}</div> : null}
              {p.recentFiles.map((r) => (
                <button
                  key={r.path}
                  type="button"
                  role="menuitem"
                  className="rb-menu-recent"
                  title={r.path}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPop(null)
                    p.onOpenRecent(r.path)
                  }}
                >
                  <span className="rb-menu-recent-name">{r.name}</span>
                  <span className="rb-menu-recent-path">{r.path}</span>
                </button>
              ))}
              {p.recentFiles.length > 0 ? <div className="xm-menu-divider" /> : null}
              <button
                type="button"
                role="menuitem"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setPop(null)
                  p.onOpenDialog()
                }}
              >
                {t('mOpen')}
              </button>
              {p.recentFiles.length > 0 ? (
                <button
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPop(null)
                    p.onClearRecents()
                  }}
                >
                  {t('lnClearRecents')}
                </button>
              ) : null}
            </div>
          )}
        </div>
        {/* ---- 导出 ▾ ---- */}
        <div className="rb-menu-wrap" ref={exportRef}>
          <button
            type="button"
            className={`qa-btn qa-text${pop === 'export' ? ' active' : ''}`}
            data-tip={t('tbExport')}
            aria-label={t('tbExport')}
            aria-haspopup="menu"
            aria-expanded={pop === 'export'}
            disabled={off}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('export')}
          >
            {t('tbExport')}
            <IconChevronDown size={14} />
          </button>
          {pop === 'export' && (
            <div className="rb-menu" role="menu">
              {(['svg', 'md', 'png'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPop(null)
                    p.onExport(kind)
                  }}
                >
                  {t(kind === 'svg' ? 'mExportSvg' : kind === 'md' ? 'mExportMd' : 'mExportPng')}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="qa-sep" />
        <button
          type="button"
          className="qa-btn"
          data-tip={t('mSave')}
          aria-label={t('mSave')}
          disabled={off || !p.dirty}
          onMouseDown={(e) => e.preventDefault()}
          onClick={p.onSave}
        >
          <IconSave size={16} />
        </button>
        <button
          type="button"
          className="qa-btn qa-text"
          data-tip={t('mSaveAs')}
          aria-label={t('mSaveAs')}
          disabled={off}
          onMouseDown={(e) => e.preventDefault()}
          onClick={p.onSaveAs}
        >
          {t('mSaveAs')}
        </button>
        <button
          type="button"
          className="qa-btn"
          data-tip={t('mUndo')}
          aria-label={t('mUndo')}
          disabled={off || !p.canUndo}
          onMouseDown={(e) => e.preventDefault()}
          onClick={p.onUndo}
        >
          <IconUndo size={16} />
        </button>
        <button
          type="button"
          className="qa-btn"
          data-tip={t('mRedo')}
          aria-label={t('mRedo')}
          disabled={off || !p.canRedo}
          onMouseDown={(e) => e.preventDefault()}
          onClick={p.onRedo}
        >
          <IconRedo size={16} />
        </button>
        <button
          type="button"
          className="qa-btn"
          data-tip={t('mFind')}
          aria-label={t('mFind')}
          disabled={off}
          onMouseDown={(e) => e.preventDefault()}
          onClick={p.onFind}
        >
          <IconSearch size={16} />
        </button>
        <label className={`autosave-toggle${p.autoSave ? ' on' : ''}`} data-tip={t('autoSaveTip')}>
          <span className="autosave-knob" />
          <span className="autosave-text">{t('autoSave')}</span>
          <input
            type="checkbox"
            checked={p.autoSave}
            onChange={(e) => p.onToggleAutoSave(e.target.checked)}
          />
        </label>
        <RibbonExpandButton state={collapse} label={t('ribbonExpand')} />
      </div>

      <div className="ribbon-body" data-ribbon-body="">
        {/* ---- 察元 AI（首位：开合对话栏）+ 三个整图级 AI 动作 ---- */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            {p.aiPanelAvailable && (
              <button
                type="button"
                className={`rb-big ai-entry${p.aiPanelOpen ? ' active' : ''}`}
                data-tip={t('aiOpenAssistant')}
                aria-pressed={p.aiPanelOpen}
                onMouseDown={(e) => e.preventDefault()}
                onClick={p.onToggleAiPanel}
              >
                <span className="rb-big-icon">
                  <ChayuanAiMark size={26} />
                </span>
                <span>察元 AI</span>
              </button>
            )}
            <button
              type="button"
              className="rb-big"
              data-tip={t('aiRestyleBtn')}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => p.onAiPreset(t('aiRestylePrompt'))}
            >
              <span className="rb-big-icon">
                <span className="ai-feature-icon" aria-hidden="true">
                  <IconWand size={24} />
                </span>
              </span>
              <span>{t('aiRestyleBtn')}</span>
            </button>
            <div className="rb-menu-wrap" ref={themeRef}>
              <button
                type="button"
                className={`rb-big${pop === 'theme' ? ' active' : ''}`}
                data-tip={t('aiThemeBtn')}
                aria-haspopup="menu"
                aria-expanded={pop === 'theme'}
                disabled={off}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle('theme')}
              >
                <span className="rb-big-icon">
                  <span className="ai-feature-icon" aria-hidden="true">
                    <IconPalette size={24} />
                  </span>
                </span>
                <span>{t('aiThemeBtn')}</span>
              </button>
              {pop === 'theme' && (
                <div className="rb-menu" role="menu">
                  {THEME_DIRECTIONS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setPop(null)
                        p.onAiPreset(t('aiThemePrompt', { direction: t(key) }))
                      }}
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="rb-big"
              data-tip={t('aiSummarizeBtn')}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => p.onAiPreset(t('aiSummarizePrompt'))}
            >
              <span className="rb-big-icon">
                <span className="ai-feature-icon" aria-hidden="true">
                  <IconSummarize size={24} />
                </span>
              </span>
              <span>{t('aiSummarizeBtn')}</span>
            </button>
          </div>
        </div>

        <div className="rb-sep" />

        {/* ---- 插入：主题 / 子主题 / 自由主题 ∣ 联系 / 概要 / 外框 ∣ 标记 / 更多 ---- */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            <span className="rb-group-lead" aria-hidden="true">
              {t('tbInsert')}
            </span>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mSibling')}
              disabled={off || !siblingOk}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onAddSibling}
            >
              <SiblingGlyph size={ICON} />
              <span>{t('tbTopic')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mChild')}
              disabled={off || !has}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onAddChild}
            >
              <ChildGlyph size={ICON} />
              <span>{t('tbSubtopic')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mDetached')}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onCreateDetached}
            >
              <FreeGlyph size={ICON} />
              <span>{t('tbFree')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mRelationship')}
              disabled={off || !has}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onStartRelationship}
            >
              <RelGlyph size={ICON} />
              <span>{t('tbRelation')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mSummary')}
              disabled={off || !siblingOk}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onAddSummary}
            >
              <SummaryGlyph size={ICON} />
              <span>{t('tbSummary')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('mBoundary')}
              disabled={off || !siblingOk}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onAddBoundary}
            >
              <BoundaryGlyph size={ICON} />
              <span>{t('tbBoundary')}</span>
            </button>
            <div className="rb-menu-wrap" ref={markerRef}>
              <button
                type="button"
                className={`rb-btn rb-view${pop === 'marker' ? ' active' : ''}`}
                data-tip={t('tbMarker')}
                aria-haspopup="dialog"
                aria-expanded={pop === 'marker'}
                disabled={off || !has}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle('marker')}
              >
                <StarGlyph size={ICON} />
                <span>{t('tbMarker')}</span>
                <IconChevronDown size={14} />
              </button>
              {pop === 'marker' && (
                <div className="rb-menu rb-marker-pop" role="dialog" aria-label={t('tbMarker')}>
                  {/* 标记/贴纸双页签浮层 */}
                  <div className="xm-marker-tabs">
                    <button type="button" className={'xm-marker-tab' + (markerTab === 'marker' ? ' is-active' : '')} onClick={() => setMarkerTab('marker')}>
                      {t('tbMarker')}
                    </button>
                    <button type="button" className={'xm-marker-tab' + (markerTab === 'sticker' ? ' is-active' : '')} onClick={() => setMarkerTab('sticker')}>
                      {t('mSticker')}
                    </button>
                  </div>
                  {markerTab === 'marker' ? (
                    <>
                      {MARKER_GROUPS.map((group) => (
                        <div key={group.key} className="xm-marker-group">
                          <div className="xm-marker-group-title">{markerGroupLabel(group.key)}</div>
                          <div className="xm-marker-row">
                            {group.items.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                className="xm-marker-pill"
                                style={{ background: m.bg, color: m.fg }}
                                title={markerLabel(m.id)}
                                onClick={() => {
                                  setPop(null)
                                  p.onToggleMarker(m.id)
                                }}
                              >
                                {m.svgPath ? (
                                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                                    <path d={m.svgPath} stroke={m.fg} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill={/z\s*$/i.test(m.svgPath) ? m.fg : 'none'} />
                                  </svg>
                                ) : (
                                  <span style={{ fontSize: 13 }}>{m.glyph}</span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  ) : (
                    <div className="xm-marker-group">
                      <div className="xm-marker-group-title">{t('mStickerHint')}</div>
                      <div className="xm-marker-row">
                        {STICKER_CATALOG_MERGED.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className="xm-marker-pill"
                            style={{ background: s.bg, color: s.accent ?? '#4E5969', width: 30, height: 30 }}
                            title={stickerLabel(s.id)}
                            onClick={() => {
                              setPop(null)
                              p.onToggleSticker(s.id)
                            }}
                          >
                            {s.svgPath ? (
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                                <path d={s.svgPath} fill="none" stroke={s.accent ?? '#4E5969'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            ) : (
                              <span style={{ fontSize: 15 }}>{s.glyph}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="rb-menu-wrap" ref={insertRef}>
              <button
                type="button"
                className={`rb-btn rb-view${pop === 'insert' ? ' active' : ''}`}
                data-tip={t('tbInsertMore')}
                aria-haspopup="menu"
                aria-expanded={pop === 'insert'}
                disabled={off || !has}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle('insert')}
              >
                <IconPlus size={ICON} />
                <span>{t('tbInsertMore')}</span>
                <IconChevronDown size={14} />
              </button>
              {pop === 'insert' && (
                <div className="rb-menu" role="menu">
                  {insertItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      disabled={item.disabled}
                      onClick={() => {
                        setPop(null)
                        if (!item.disabled) item.run()
                      }}
                    >
                      {t(item.key)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="rb-sep" />

        {/* ---- 结构：整图结构菜单 + 格式栏开合 + 适应画布 ---- */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            <span className="rb-group-lead" aria-hidden="true">
              {t('tbStructure')}
            </span>
            <div className="rb-menu-wrap" ref={structureRef}>
              <button
                type="button"
                className={`rb-btn rb-view${pop === 'structure' ? ' active' : ''}`}
                data-tip={t('mStructure')}
                aria-haspopup="menu"
                aria-expanded={pop === 'structure'}
                disabled={off}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle('structure')}
              >
                <StructGlyph size={ICON} />
                <span>{structureName(currentStructure.id)}</span>
                <IconChevronDown size={14} />
              </button>
              {pop === 'structure' && (
                <div className="rb-menu rb-structure-menu" role="menu">
                  {ALL_STRUCTURES.map((def) => (
                    <button
                      key={def.id}
                      type="button"
                      role="menuitem"
                      aria-checked={def.id === p.structureId}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setPop(null)
                        p.onChangeStructure(def.id)
                      }}
                    >
                      <span className="rb-menu-check">{def.id === p.structureId ? '✓' : ''}</span>
                      {structureName(def.id)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className={`rb-btn rb-view${p.inspectorOpen ? ' active' : ''}`}
              data-tip={t('mToggleInspector')}
              aria-pressed={p.inspectorOpen}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onToggleInspector}
            >
              <FormatGlyph size={ICON} />
              <span>{t('tbFormat')}</span>
            </button>
            <button
              type="button"
              className="rb-btn rb-view"
              data-tip={t('zoomFit')}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={p.onFit}
            >
              <FitGlyph size={ICON} />
              <span>{t('tbFit')}</span>
            </button>
          </div>
        </div>

        <div className="rb-sep" />

        {/* ---- 视图页签：导图 / 大纲 ---- */}
        <div className="ribbon-group" role="tablist">
          <div className="ribbon-group-items">
            {VIEW_MODES.map((mode) => {
              const Glyph = VIEW_ICON[mode]
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  className={`rb-btn rb-view${p.view === mode ? ' active' : ''}`}
                  aria-selected={p.view === mode}
                  data-tip={t(VIEW_LABEL[mode])}
                  disabled={off}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => p.onView(mode)}
                >
                  <Glyph size={ICON} />
                  <span>{t(VIEW_LABEL[mode])}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="rb-sep" />

        {/* ---- 演示 ▾：全屏演说 / ZEN 专注 ---- */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            <div className="rb-menu-wrap" ref={presentRef}>
              <button
                type="button"
                className={`rb-btn rb-view${p.zenMode ? ' active' : ''}`}
                data-tip={t('rbPresent')}
                aria-haspopup="menu"
                aria-expanded={pop === 'present'}
                disabled={off}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle('present')}
              >
                <IconPlay size={ICON} />
                <span>{t('rbPresent')}</span>
                <IconChevronDown size={14} />
              </button>
              {pop === 'present' && (
                <div className="rb-menu" role="menu">
                  {presentItems.map(({ kind, label, run }) => (
                    <button
                      key={kind}
                      type="button"
                      role="menuitem"
                      aria-checked={kind === 'zen' ? p.zenMode : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setPop(null)
                        run()
                      }}
                    >
                      {kind === 'zen' ? <ZenGlyph size={16} /> : <IconPlay size={16} />}
                      {t(label)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <RibbonCollapseButton state={collapse} label={t('ribbonCollapse')} />
    </div>
  )
}
