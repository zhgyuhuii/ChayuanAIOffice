// src/renderer/chamind/XMindStatusBar.tsx
// 底部 28px 多画布栏（收割 §三.3）：左侧 Sheet 页签（新建/切换/双击改名/右键
// 删除复制）+ 右侧主题计数 ∣ 缩放下拉（50~200%+适应画布）∣ 大纲切换。

import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { XMindSheet } from '@chaoffice/chamind-core'
import { useT } from '../i18n/locale'

export interface XMindStatusBarProps {
  sheets: XMindSheet[]
  activeSheet: number
  topicCount: number
  zoom: number
  saveState: 'idle' | 'saving' | 'saved' | 'failed'
  dirty: boolean
  viewMode: 'mindmap' | 'outliner'
  onSelectSheet: (index: number) => void
  onAddSheet: () => void
  onDuplicateSheet: (index: number) => void
  onDeleteSheet: (index: number) => void
  onRenameSheet: (index: number, title: string) => void
  onZoom: (action: 'in' | 'out' | 'reset' | 'fit') => void
  onSetZoom: (zoom: number) => void
  onSetViewMode: (mode: 'mindmap' | 'outliner') => void
}

const ZOOM_STEPS = [50, 80, 100, 120, 150, 200]

export function XMindStatusBar(props: XMindStatusBarProps): ReactElement {
  const t = useT()
  const [renaming, setRenaming] = useState<number | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [zoomOpen, setZoomOpen] = useState(false)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent): void => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setZoomOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [])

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
    <footer className="xm-statusbar">
      <div className="xm-status-left">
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
                    if (e.key === 'Enter') {
                      props.onRenameSheet(i, renameDraft)
                      setRenaming(null)
                    }
                    if (e.key === 'Escape') setRenaming(null)
                    e.stopPropagation()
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
                      { label: t('sbRenameSheet'), run: () => {
                        setRenaming(idx)
                        setRenameDraft(props.sheets[idx]!.title)
                      } },
                      { label: t('sbDelSheet'), run: () => props.onDeleteSheet(idx) },
                    ]
                    showSheetMenu(e.clientX, e.clientY, menu)
                  }}
                >
                  {sheet.title}
                </button>
              )}
            </div>
          ))}
          <button type="button" className="xm-sheet-add" title={t('sbNewSheet')} onClick={props.onAddSheet}>
            +
          </button>
        </div>
        {saveLabel ? <span className={`xm-save-state is-${props.saveState}${props.dirty ? ' is-dirty' : ''}`}>{saveLabel}</span> : null}
      </div>

      <div className="xm-status-right">
        <span className="xm-topic-count">{t('sbTopicsOf', { n: props.topicCount })}</span>
        <div className="xm-v-sep" />
        <div ref={popRef} style={{ position: 'relative' }}>
          <button type="button" className="xm-status-btn" onClick={() => setZoomOpen(!zoomOpen)}>
            {Math.round(props.zoom * 100)}% ⌄
          </button>
          {zoomOpen ? (
            <div className="xm-popover align-right xm-popover-up">
              {ZOOM_STEPS.map((z) => (
                <button
                  key={z}
                  type="button"
                  className="xm-dropdown-item"
                  onClick={() => {
                    setZoomOpen(false)
                    props.onSetZoom(z / 100)
                  }}
                >
                  {z}%
                </button>
              ))}
              <div className="xm-menu-divider" />
              <button
                type="button"
                className="xm-dropdown-item"
                onClick={() => {
                  setZoomOpen(false)
                  props.onZoom('fit')
                }}
              >
                {t('zoomFit')}
              </button>
            </div>
          ) : null}
        </div>
        <div className="xm-v-sep" />
        <button
          type="button"
          className={`xm-status-btn${props.viewMode === 'outliner' ? ' is-active' : ''}`}
          onClick={() => props.onSetViewMode(props.viewMode === 'outliner' ? 'mindmap' : 'outliner')}
        >
          {t('viewOutliner')}
        </button>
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
