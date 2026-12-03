// src/renderer/chamind/XMindToolbar.tsx
// 单层 50px 纯白顶栏（收割 §三.1）：左区视图切换+文件名内联改名，中区
// 主题/子主题|联系/概要/外框|标记/插入，右区 ZEN/搜索/演说/格式。
// 「文件/编辑/…」六菜单交由 shell 原生菜单；独立窗模式给 ≡ 汉堡下拉。
// macOS 独立窗预留 76px 红绿灯间距（is-mac-standalone）。

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { selectableStructures, type StructureDef } from '@chaoffice/chamind-core'
import { MARKER_GROUPS } from './theme'
import { useT } from '../i18n/locale'

export interface XMindToolbarActions {
  onHome: () => void
  onUndo: () => void
  onRedo: () => void
  onAddSibling: () => void
  onAddChild: () => void
  onStartRelationship: () => void
  onAddSummary: () => void
  onAddBoundary: () => void
  onToggleTodo: () => void
  onEditNotes: () => void
  onEditLabels: () => void
  onEditHref: () => void
  onToggleMarker: (markerId: string) => void
  onRenameDoc: (title: string) => void
  onSetViewMode: (mode: 'mindmap' | 'outliner') => void
  onToggleZen: () => void
  onTogglePitch: () => void
  onToggleSearch: () => void
  onToggleInspector: () => void
  onChangeStructure: (structureId: string) => void
  onFit: () => void
  onExportSvg: () => void
  onExportMd: () => void
  onExportPng: () => void
  onSave: () => void
  onSaveAs: () => void
  onOpenFile: () => void
  onNewMap: () => void
  onShortcuts: () => void
  onAbout: () => void
}

export interface XMindToolbarState {
  docTitle: string
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  hasSelection: boolean
  isRootSelected: boolean
  structureId: string
  viewMode: 'mindmap' | 'outliner'
  inspectorOpen: boolean
  zenMode: boolean
  pitchMode: boolean
  linking: boolean
  isMacStandalone: boolean
  isMac: boolean
}

export function XMindToolbar(props: { state: XMindToolbarState; actions: XMindToolbarActions }): ReactElement {
  const t = useT()
  const s = props.state
  const a = props.actions
  const [openPop, setOpenPop] = useState<string | null>(null)
  const [hamburger, setHamburger] = useState(false)
  const barRef = useRef<HTMLElement>(null)
  const [titleDraft, setTitleDraft] = useState(s.docTitle)

  useEffect(() => setTitleDraft(s.docTitle), [s.docTitle])

  useEffect(() => {
    const close = (e: MouseEvent): void => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenPop(null)
        setHamburger(false)
      }
    }
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpenPop(null)
        setHamburger(false)
      }
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [])

  const has = s.hasSelection
  const siblingOk = has && !s.isRootSelected

  const hamburgerItems: Array<{ label: string; run?: () => void; divider?: boolean }> = [
    { label: t('mNewMap'), run: a.onNewMap },
    { label: t('mOpen'), run: a.onOpenFile },
    { label: '', divider: true },
    { label: t('mSave'), run: a.onSave },
    { label: t('mSaveAs'), run: a.onSaveAs },
    { label: '', divider: true },
    { label: t('mExportSvg'), run: a.onExportSvg },
    { label: t('mExportMd'), run: a.onExportMd },
    { label: t('mExportPng'), run: a.onExportPng },
    { label: '', divider: true },
    { label: t('mShortcuts'), run: a.onShortcuts },
    { label: t('mAbout'), run: a.onAbout },
  ]

  const insertItems: Array<{ label: string; run?: () => void }> = [
    { label: t('mTodo'), run: a.onToggleTodo },
    { label: t('mNotes'), run: a.onEditNotes },
    { label: t('mLabel'), run: a.onEditLabels },
    { label: t('mHref'), run: a.onEditHref },
  ]

  const commitTitle = (): void => {
    const trimmed = titleDraft.trim()
    if (trimmed && trimmed !== s.docTitle) a.onRenameDoc(trimmed.replace(/\.xmind$/i, ''))
    else setTitleDraft(s.docTitle)
  }

  return (
    <header className={`xm-topbar${s.isMacStandalone ? ' is-mac-standalone' : ''}`} ref={barRef}>
      <div className="xm-topbar-left">
        {s.isMacStandalone ? null : (
          <div className="xm-pop-anchor">
            <button
              type="button"
              className={`xm-icon-square-btn${hamburger ? ' is-active' : ''}`}
              title={t('menuFile')}
              onClick={() => setHamburger(!hamburger)}
            >
              ≡
            </button>
            {hamburger ? (
              <div className="xm-popover">
                {hamburgerItems.map((item, i) =>
                  item.divider ? (
                    <div key={`d${i}`} className="xm-menu-divider" />
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      className="xm-dropdown-item"
                      onClick={() => {
                        setHamburger(false)
                        item.run?.()
                      }}
                    >
                      {item.label}
                    </button>
                  ),
                )}
              </div>
            ) : null}
          </div>
        )}
        <button type="button" className="xm-bar-toggle" title={t('mHome')} onClick={a.onHome}>
          ⌂
        </button>
        <div className="xm-view-switch-pill">
          <button
            type="button"
            className={s.viewMode === 'mindmap' ? 'is-active' : ''}
            onClick={() => a.onSetViewMode('mindmap')}
          >
            {t('viewMindmap')}
          </button>
          <button
            type="button"
            className={s.viewMode === 'outliner' ? 'is-active' : ''}
            onClick={() => a.onSetViewMode('outliner')}
          >
            {t('viewOutliner')}
          </button>
        </div>
        <div className="xm-doc-pill">
          <input
            className="xm-doc-title-input"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle()
              if (e.key === 'Escape') setTitleDraft(s.docTitle)
              e.stopPropagation()
            }}
            spellCheck={false}
          />
          {s.dirty ? <span className="xm-dirty-dot" /> : null}
        </div>
      </div>

      <div className="xm-topbar-center">
        <ToolBtn label={t('tbTopic')} disabled={!siblingOk} onClick={a.onAddSibling} title={t('mSibling')}>
          <SiblingGlyph />
        </ToolBtn>
        <ToolBtn label={t('tbSubtopic')} disabled={!has} onClick={a.onAddChild} title={t('mChild')}>
          <ChildGlyph />
        </ToolBtn>
        <div className="xm-v-sep" />
        <ToolBtn label={t('tbRelation')} active={s.linking} disabled={!has} onClick={a.onStartRelationship} title={t('mRelationship')}>
          <RelGlyph />
        </ToolBtn>
        <ToolBtn label={t('tbSummary')} disabled={!siblingOk} onClick={a.onAddSummary} title={t('mSummary')}>
          <SummaryGlyph />
        </ToolBtn>
        <ToolBtn label={t('tbBoundary')} disabled={!siblingOk} onClick={a.onAddBoundary} title={t('mBoundary')}>
          <BoundaryGlyph />
        </ToolBtn>
        <div className="xm-v-sep" />
        <div className="xm-pop-anchor">
          <ToolBtn label={t('tbMarker')} disabled={!has} onClick={() => setOpenPop(openPop === 'marker' ? null : 'marker')} title={t('tbMarker')}>
            <StarGlyph />
          </ToolBtn>
          {openPop === 'marker' ? (
            <div className="xm-popover xm-marker-pop">
              {MARKER_GROUPS.map((group) => (
                <div key={group.key} className="xm-marker-group">
                  <div className="xm-marker-group-title">{currentLangIsZh() ? group.label : group.labelEn}</div>
                  <div className="xm-marker-row">
                    {group.items.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className="xm-marker-pill"
                        style={{ background: m.bg, color: m.fg }}
                        onClick={() => {
                          setOpenPop(null)
                          a.onToggleMarker(m.id)
                        }}
                      >
                        {m.glyph}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div className="xm-pop-anchor">
          <ToolBtn label={t('tbInsert')} onClick={() => setOpenPop(openPop === 'insert' ? null : 'insert')} title={t('tbInsert')}>
            <PlusGlyph />
          </ToolBtn>
          {openPop === 'insert' ? (
            <div className="xm-popover">
              {insertItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="xm-dropdown-item"
                  onClick={() => {
                    setOpenPop(null)
                    item.run?.()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="xm-pop-anchor">
          <ToolBtn label={t('tbStructure')} onClick={() => setOpenPop(openPop === 'struct' ? null : 'struct')} title={t('mStructure')}>
            <StructGlyph />
          </ToolBtn>
          {openPop === 'struct' ? (
            <div className="xm-popover align-center">
              {structureMenuItems(s.structureId, a.onChangeStructure).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="xm-dropdown-item"
                  onClick={() => {
                    setOpenPop(null)
                    a.onChangeStructure(item.id)
                  }}
                >
                  {item.checked ? '✓ ' : ''}
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <ToolBtn label={t('tbFree')} onClick={a.onAddChild} title={t('mDetached')}>
          <FreeGlyph />
        </ToolBtn>
      </div>

      <div className="xm-topbar-right">
        <ToolBtn label={t('tbFit')} onClick={a.onFit} title={t('mFit')} iconOnly>
          <FitGlyph />
        </ToolBtn>
        <ToolBtn label={t('tbSearch')} onClick={a.onToggleSearch} title={t('tbFind')} iconOnly>
          <SearchGlyph />
        </ToolBtn>
        <button type="button" className={`xm-bar-toggle${s.zenMode ? ' is-active' : ''}`} onClick={a.onToggleZen} title={t('mZenMode')}>
          {t('tbZen')}
        </button>
        <button type="button" className={`xm-pitch-btn${s.pitchMode ? ' is-active' : ''}`} onClick={a.onTogglePitch} title={t('mPitchMode')}>
          {t('tbPitch')}
        </button>
        <button
          type="button"
          className={`xm-bar-toggle${s.inspectorOpen ? ' is-active' : ''}`}
          onClick={a.onToggleInspector}
          title={t('mToggleInspector')}
        >
          {t('tbFormat')}
        </button>
      </div>
    </header>
  )
}

function currentLangIsZh(): boolean {
  return !document.documentElement.lang.startsWith('en')
}

function structureMenuItems(
  structureId: string,
  _onChange: (id: string) => void,
): Array<{ id: string; label: string; checked: boolean }> {
  return selectableStructures().map((def: StructureDef) => ({
    id: def.id,
    label: currentLangIsZh() ? def.label : def.labelEn,
    checked: def.id === structureId,
  }))
}

function ToolBtn(props: {
  label: string
  title: string
  disabled?: boolean
  active?: boolean
  iconOnly?: boolean
  onClick: () => void
  children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      className={`xm-tool-btn${props.active ? ' is-active' : ''}${props.iconOnly ? ' icon-only' : ''}`}
      disabled={props.disabled}
      onClick={props.onClick}
      title={props.title}
    >
      {props.children}
      {props.iconOnly ? null : <span>{props.label}</span>}
    </button>
  )
}

// ---- 18px 线性图标（1.5px 描边）-------------------------------------------

const G = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const Svg = ({ children }: { children: ReactNode }): ReactElement => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...G}>
    {children}
  </svg>
)

const SiblingGlyph = (): ReactElement => (
  <Svg>
    <rect x="4" y="4" width="16" height="6" rx="2" />
    <rect x="4" y="14" width="16" height="6" rx="2" strokeDasharray="2 2" />
  </Svg>
)
const ChildGlyph = (): ReactElement => (
  <Svg>
    <rect x="3" y="9" width="7" height="7" rx="1.5" />
    <path d="M10 12.5h4" />
    <rect x="14" y="5" width="7" height="5" rx="1.5" />
    <rect x="14" y="14" width="7" height="5" rx="1.5" />
  </Svg>
)
const RelGlyph = (): ReactElement => (
  <Svg>
    <circle cx="5" cy="18" r="2.2" />
    <circle cx="19" cy="6" r="2.2" />
    <path d="M6.5 16.5C10 13 14 11 17.5 7.5" strokeDasharray="3 2.4" />
  </Svg>
)
const SummaryGlyph = (): ReactElement => (
  <Svg>
    <path d="M6 4v6a3 3 0 0 0 3 3 3 3 0 0 1 3 3v2a3 3 0 0 0 3 3 3 3 0 0 0 3-3v-2" />
  </Svg>
)
const BoundaryGlyph = (): ReactElement => (
  <Svg>
    <rect x="3.5" y="5" width="17" height="14" rx="3" strokeDasharray="3.6 2.6" />
    <path d="M8 13.5l2.5 2.5L16 10" />
  </Svg>
)
const StarGlyph = (): ReactElement => (
  <Svg>
    <path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.5l6.3-.8z" />
  </Svg>
)
const PlusGlyph = (): ReactElement => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
const StructGlyph = (): ReactElement => (
  <Svg>
    <rect x="9" y="3" width="7" height="5" rx="1.5" />
    <rect x="3" y="16" width="6" height="5" rx="1.5" />
    <rect x="15" y="16" width="6" height="5" rx="1.5" />
    <path d="M12.5 8v3M12.5 11H6v5M12.5 11h6v5" />
  </Svg>
)
const FreeGlyph = (): ReactElement => (
  <Svg>
    <rect x="9" y="9" width="9" height="7" rx="2" />
    <path d="M13 9V5.5" strokeDasharray="2 2" />
    <circle cx="13" cy="4" r="1.2" />
  </Svg>
)
const FitGlyph = (): ReactElement => (
  <Svg>
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    <circle cx="12" cy="12" r="2.2" />
  </Svg>
)
const SearchGlyph = (): ReactElement => (
  <Svg>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l5 5" />
  </Svg>
)
