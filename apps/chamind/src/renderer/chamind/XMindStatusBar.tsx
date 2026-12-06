// src/renderer/chamind/XMindStatusBar.tsx
// 底部状态栏（收割 html 编辑器布局，base apps/html footer.status-bar）：左 = 多画布页签
// （切换/双击改名/右键复制删除/色标）+ 保存状态 + 分支聚焦横幅；右 = 主题数、字数、
// 缩放（− / 滑杆 / + / 百分比）。容器 DOM 与度量和 html/docs 的状态栏一致。

import { useEffect, useState, type ReactElement } from 'react'
import type { XMindSheet } from '@chaoffice/chamind-core'
import { useI18n, type StringKey } from '../i18n/locale'
import { getSheetConfig } from './theme'

export interface XMindStatusBarProps {
  sheets: XMindSheet[]
  activeSheet: number
  topicCount: number
  /** canvas zoom as a ratio (1 = 100%) */
  zoom: number
  saveState: 'idle' | 'saving' | 'saved' | 'failed'
  dirty: boolean
  wordCount: number
  /** 分支聚焦横幅 */
  focusBranchTitle?: string | null
  onExitFocusBranch?: () => void
  /** 聚焦路径面包屑（1205/4-6.md：根 → … → 聚焦分支，点上级即上移一层；给了就不看 focusBranchTitle） */
  focusTrail?: Array<{ id: string; title: string }>
  onFocusTrail?: (id: string | null) => void
  onSetSheetTabColor?: (index: number, color: string | undefined) => void
  onSelectSheet: (index: number) => void
  onAddSheet: () => void
  onDuplicateSheet: (index: number) => void
  onDeleteSheet: (index: number) => void
  onRenameSheet: (index: number, title: string) => void
  onZoom: (action: 'in' | 'out' | 'reset' | 'fit') => void
  onSetZoom: (zoom: number) => void
  /** 收割 1205/2.md：右侧栏开合 + 画布全屏（缩放区右侧的两个常驻按钮） */
  inspectorOpen?: boolean
  onToggleInspector?: () => void
  fullscreen?: boolean
  onToggleFullscreen?: () => void
}

/** canvas zoom bounds in percent（与 App 的 ZOOM_MIN/ZOOM_MAX 一致） */
const ZOOM_MIN_PCT = 15
const ZOOM_MAX_PCT = 500
/** 工作表 6 色标签色板 */
const TAB_COLORS = ['#FA4B42', '#FF9429', '#18B663', '#1A6AFF', '#8B5CF6', '#86909C']

export function XMindStatusBar(props: XMindStatusBarProps): ReactElement {
  const { t } = useI18n()
  const [renaming, setRenaming] = useState<number | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const pct = Math.round(props.zoom * 100)

  useEffect(() => {
    if (renaming === null) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      setRenaming(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [renaming])

  const saveLabel =
    props.saveState === 'saving'
      ? t('sbSaving')
      : props.saveState === 'failed'
        ? t('sbFailed')
        : props.dirty
          ? t('sbUnsaved')
          : props.saveState === 'saved'
            ? t('sbSaved')
            : ''

  return (
    <footer className="status-bar">
      <div className="status-left">
        <div className="xm-sheet-strip">
          {props.sheets.map((sheet, i) => (
            <div key={sheet.id} className={`xm-sheet-tab${i === props.activeSheet ? ' is-active' : ''}`}>
              {renaming === i ? (
                <input
                  className="xm-sheet-input"
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => {
                    props.onRenameSheet(i, renameDraft)
                    setRenaming(null)
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation()
                    // 输入法合成中的 Enter 是确认拼音，不是提交改名
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Enter') {
                      props.onRenameSheet(i, renameDraft)
                      setRenaming(null)
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => props.onSelectSheet(i)}
                  onDoubleClick={() => {
                    setRenaming(i)
                    setRenameDraft(sheet.title)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    const idx = i
                    const menu = [
                      { label: t('sbDupSheet'), run: () => props.onDuplicateSheet(idx) },
                      {
                        label: t('sbRenameSheet'),
                        run: () => {
                          setRenaming(idx)
                          setRenameDraft(props.sheets[idx]!.title)
                        },
                      },
                      { label: t('sbDelSheet'), run: () => props.onDeleteSheet(idx) },
                    ]
                    if (props.onSetSheetTabColor) {
                      const cur = getSheetConfig(props.sheets[idx] ?? sheet).tabColor
                      const colorLabel = (key: StringKey): string => t('sbTabColor', { n: t(key) })
                      menu.push({
                        label: cur ? t('sbClearColor') : colorLabel('sbColorRed'),
                        run: () => props.onSetSheetTabColor!(idx, cur ? undefined : TAB_COLORS[0]),
                      })
                      const palette: Array<[StringKey, string]> = [
                        ['sbColorOrange', TAB_COLORS[1]!],
                        ['sbColorGreen', TAB_COLORS[2]!],
                        ['sbColorBlue', TAB_COLORS[3]!],
                        ['sbColorPurple', TAB_COLORS[4]!],
                        ['sbColorGray', TAB_COLORS[5]!],
                      ]
                      for (const [key, color] of palette) menu.push({ label: colorLabel(key), run: () => props.onSetSheetTabColor!(idx, color) })
                    }
                    showSheetMenu(e.clientX, e.clientY, menu)
                  }}
                >
                  {getSheetConfig(sheet).tabColor ? <span className="xm-sheet-dot" style={{ background: getSheetConfig(sheet).tabColor }} /> : null}
                  {sheet.title}
                </button>
              )}
            </div>
          ))}
          <button type="button" className="xm-sheet-add" title={t('sbNewSheet')} aria-label={t('sbNewSheet')} onClick={props.onAddSheet}>
            +
          </button>
        </div>
        {saveLabel ? <span className={`status-save status-${props.saveState}`}>{saveLabel}</span> : null}
        {props.focusTrail && props.focusTrail.length > 0 ? (
          <span className="xm-focus-banner">
            {t('sbFocus')}
            {props.focusTrail.map((crumb, i) => {
              const last = i === props.focusTrail!.length - 1
              return (
                <span key={crumb.id} className="xm-focus-crumb-wrap">
                  {i > 0 ? <span className="xm-focus-sep">›</span> : null}
                  {last ? (
                    <b className="xm-focus-current">{crumb.title}</b>
                  ) : (
                    <button
                      type="button"
                      className="xm-focus-crumb"
                      title={t('sbFocusCrumb', { n: crumb.title })}
                      onClick={() => (i === 0 ? props.onFocusTrail?.(null) : props.onFocusTrail?.(crumb.id))}
                    >
                      {crumb.title}
                    </button>
                  )}
                </span>
              )
            })}
            <button type="button" className="xm-focus-exit" onClick={() => props.onExitFocusBranch?.()}>
              {t('sbFocusExit')}
            </button>
          </span>
        ) : null}
      </div>

      <div className="status-right">
        <span className="status-item">{t('stTopics', { n: props.topicCount })}</span>
        <span className="status-item">{t('stWords', { n: props.wordCount })}</span>
        <button
          type="button"
          className="zoom-btn"
          aria-label={t('mZoomOut')}
          data-tip={t('mZoomOut')}
          onClick={() => props.onZoom('out')}
          disabled={pct <= ZOOM_MIN_PCT}
        >
          −
        </button>
        <input
          className="zoom-slider"
          type="range"
          min={ZOOM_MIN_PCT}
          max={ZOOM_MAX_PCT}
          step={5}
          value={Math.min(ZOOM_MAX_PCT, Math.max(ZOOM_MIN_PCT, pct))}
          aria-label={t('sbZoom')}
          onChange={(e) => props.onSetZoom(Number(e.target.value) / 100)}
        />
        <button
          type="button"
          className="zoom-btn"
          aria-label={t('mZoomIn')}
          data-tip={t('mZoomIn')}
          onClick={() => props.onZoom('in')}
          disabled={pct >= ZOOM_MAX_PCT}
        >
          +
        </button>
        <button type="button" className="zoom-value zoom-fit" data-tip={t('zoomFit')} aria-label={t('zoomFit')} onClick={() => props.onZoom('fit')}>
          {pct}%
        </button>
        {props.onToggleInspector ? (
          <button
            type="button"
            className={`sb-tool${props.inspectorOpen ? ' is-on' : ''}`}
            data-tip={props.inspectorOpen ? t('insHide') : t('insShow')}
            aria-label={props.inspectorOpen ? t('insHide') : t('insShow')}
            aria-pressed={props.inspectorOpen}
            onClick={props.onToggleInspector}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              <rect x="2" y="3" width="12" height="10" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <path d="M10 3v10" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
          </button>
        ) : null}
        {props.onToggleFullscreen ? (
          <button
            type="button"
            className={`sb-tool${props.fullscreen ? ' is-on' : ''}`}
            data-tip={props.fullscreen ? t('fullscreenExit') : t('viewFullscreen')}
            aria-label={props.fullscreen ? t('fullscreenExit') : t('viewFullscreen')}
            aria-pressed={props.fullscreen}
            onClick={props.onToggleFullscreen}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              {props.fullscreen ? (
                <path d="M6 2v3a1 1 0 01-1 1H2M10 2v3a1 1 0 001 1h3M6 14v-3a1 1 0 00-1-1H2M10 14v-3a1 1 0 011-1h3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M2 6V3.5A1.5 1.5 0 013.5 2H6M10 2h2.5A1.5 1.5 0 0114 3.5V6M14 10v2.5a1.5 1.5 0 01-1.5 1.5H10M6 14H3.5A1.5 1.5 0 012 12.5V10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          </button>
        ) : null}
      </div>
    </footer>
  )
}

/** 极简右键菜单：临时挂载于 body 的浮层（Sheet 页签专用） */
function showSheetMenu(x: number, y: number, items: Array<{ label: string; run: () => void }>): void {
  const host = document.createElement('div')
  host.className = 'xm-popover'
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:4000;min-width:140px;`
  for (const item of items) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'xm-dropdown-item'
    btn.textContent = item.label
    btn.onclick = () => {
      item.run()
      host.remove()
    }
    host.appendChild(btn)
  }
  document.body.appendChild(host)
  const dismiss = (e: MouseEvent): void => {
    if (!host.contains(e.target as Node)) {
      host.remove()
      window.removeEventListener('mousedown', dismiss)
    }
  }
  window.addEventListener('mousedown', dismiss)
}
