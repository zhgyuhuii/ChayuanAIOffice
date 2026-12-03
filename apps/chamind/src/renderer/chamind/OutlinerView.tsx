// src/renderer/chamind/OutlinerView.tsx
// 全屏大纲视图（收割 §三.3）：点击状态栏「大纲」后主工作区整体切换为白底
// 文档流编辑器（内容区最大 820px），与画布共享同一份 XMindSheet——
// Enter 同级 / Tab 降级 / Shift+Tab 升级 / 空行 Backspace 删除 / 点圆点折叠。

import { useEffect, useRef, useState, type ReactElement } from 'react'
import { attachedOf, isFolded, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import { useT } from '../i18n/locale'

export interface OutlinerViewProps {
  sheet: XMindSheet
  selectedIds: string[]
  editing: { id: string; initialText?: string } | null
  onSelect: (id: string | null, additive: boolean) => void
  onStartEdit: (id: string) => void
  onCommitEdit: (id: string, title: string) => void
  onCancelEdit: () => void
  onAddSibling: (id: string) => void
  onDelete: (id: string) => void
  onIndent: (id: string) => void
  onOutdent: (id: string) => void
  onToggleFold: (id: string) => void
  onCreateDetached: () => void
}

export function OutlinerView(props: OutlinerViewProps): ReactElement {
  const t = useT()
  const { sheet, editing } = props
  const root = sheet.rootTopic
  const selectedSet = new Set(props.selectedIds)
  const [draft, setDraft] = useState('')
  const inputRefs = useRef(new Map<string, HTMLInputElement>())

  // 编辑目标切换时重置草稿（逐字段依赖，编辑对象引用整体变化由 id 驱动）
  useEffect(() => {
    if (editing) setDraft(editing.initialText ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, editing?.initialText])

  const commit = (topic: XMindTopic): void => {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== topic.title) props.onCommitEdit(topic.id, trimmed)
    else props.onCancelEdit()
  }

  const renderRow = (topic: XMindTopic, level: number, isRoot: boolean): ReactElement => {
    const folded = isFolded(topic)
    const children = attachedOf(topic)
    const isEditing = editing?.id === topic.id
    const isSelected = selectedSet.has(topic.id)
    return (
      <div key={topic.id}>
        <div className={`xm-outliner-item${isSelected ? ' is-selected' : ''}`} style={{ paddingLeft: 8 + level * 26 }}>
          {children.length > 0 || folded ? (
            <button
              type="button"
              className={`xm-outliner-bullet${folded ? ' is-folded' : ''}`}
              onClick={() => props.onToggleFold(topic.id)}
              title={folded ? '展开' : '折叠'}
            >
              {folded ? '▸' : '▾'}
            </button>
          ) : (
            <span className="xm-outliner-bullet" />
          )}
          <input
            ref={(el) => {
              if (el) inputRefs.current.set(topic.id, el)
              else inputRefs.current.delete(topic.id)
            }}
            className={isRoot ? 'xm-outliner-root-input' : 'xm-outliner-input'}
            value={isEditing ? draft : topic.title}
            readOnly={!isEditing}
            onFocus={() => props.onSelect(topic.id, false)}
            onClick={() => {
              if (!isEditing) props.onStartEdit(topic.id)
            }}
            onChange={(e) => {
              if (isEditing) setDraft(e.target.value)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (!isEditing) return
              if (e.key === 'Enter') {
                e.preventDefault()
                commit(topic)
                props.onAddSibling(topic.id)
              } else if (e.key === 'Tab') {
                e.preventDefault()
                commit(topic)
                if (e.shiftKey) props.onOutdent(topic.id)
                else props.onIndent(topic.id)
              } else if (e.key === 'Backspace' && draft === '') {
                e.preventDefault()
                props.onDelete(topic.id)
              } else if (e.key === 'Escape') {
                props.onCancelEdit()
              }
            }}
            onBlur={() => {
              if (isEditing) commit(topic)
            }}
          />
        </div>
        {!folded ? children.map((c) => renderRow(c, level + 1, false)) : null}
      </div>
    )
  }

  return (
    <div className="xm-outliner-stage">
      <div className="xm-outliner-paper">
        {renderRow(root, 0, true)}
        <button type="button" className="xm-outliner-fold-btn" onClick={props.onCreateDetached}>
          + {t('tbFree')}
        </button>
        <div className="xm-outliner-hint">{t('outlinerHint')}</div>
      </div>
    </div>
  )
}
