// src/renderer/chamind/OutlinerView.tsx
// 全屏大纲视图（收割 §三.3）：点击状态栏「大纲」后主工作区整体切换为白底
// 文档流编辑器（内容区最大 820px），与画布共享同一份 XMindSheet——
// Enter 同级 / Tab 降级 / Shift+Tab 升级 / 空行 Backspace 删除 / 点圆点折叠。
// 1205/4-6.md：待办勾选框（点击翻转）、标记徽标、自由主题分区、↑/↓ 在行间移动焦点。

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { attachedOf, isFolded, parseRange, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import { markerRenderDef } from './theme'
import { TodoBadge } from './TodoBadge'
import { useT } from '../i18n/locale'
import { markerLabel } from '../i18n/catalog'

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
  /** 点复选框：翻转完成态（父任务按子任务完成度回算） */
  onToggleTodo: (id: string) => void
}

/** 大纲行（扁平顺序 = 视觉顺序，↑/↓ 用） */
interface Row {
  topic: XMindTopic
  level: number
  isRoot: boolean
  /** 自由主题分区里的行 */
  floating: boolean
  /** 概要主题（挂在所属主题的 children.summary 上，括住它的某几个同级） */
  isSummary: boolean
}

function flatten(topic: XMindTopic, level: number, isRoot: boolean, floating: boolean, out: Row[], isSummary = false): void {
  out.push({ topic, level, isRoot, floating, isSummary })
  // 所属主题折叠时括住的子级都收起了，概要随之一并收起
  if (isFolded(topic)) return
  // 概要主题紧跟在被它括住的最后一个同级之后（对应画布上括号的位置）。
  // 1205 第一遍审查：此前大纲只走 attached / detached，概要整棵不可见
  const kids = attachedOf(topic)
  const summaries = topic.children?.summary ?? []
  const emitted = new Set<string>()
  const afterChild = (idx: number): XMindTopic[] =>
    summaries.filter((s) => {
      if (emitted.has(s.id)) return false
      const ref = (topic.summaries ?? []).find((r) => r.topicId === s.id)
      // 引用缺失或区间越界的概要：排在最后一个子级之后
      const last = kids.length - 1
      const end = ref ? parseRange(ref.range)[1] : -1
      return end === idx || (end < 0 || end > last) && idx === last
    })
  kids.forEach((c, idx) => {
    flatten(c, level + 1, false, floating, out)
    for (const s of afterChild(idx)) {
      emitted.add(s.id)
      flatten(s, level + 1, false, floating, out, true)
    }
  })
}

export function OutlinerView(props: OutlinerViewProps): ReactElement {
  const t = useT()
  const { sheet, editing } = props
  const root = sheet.rootTopic
  const selectedSet = new Set(props.selectedIds)
  const [draft, setDraft] = useState('')
  const inputRefs = useRef(new Map<string, HTMLInputElement>())
  /** 方向键换行时希望光标落在哪一端（'start' | 'end'）；消费一次即清除，普通点击进入编辑不受影响 */
  const pendingCaretRef = useRef<'start' | 'end' | null>(null)
  /** 方向键换行时程序化 focus 的那一行：它的 onFocus 不再回传 onSelect（reducer 的 select 会清掉 editing） */
  const suppressSelectRef = useRef<string | null>(null)

  const rows = useMemo(() => {
    const out: Row[] = []
    flatten(root, 0, true, false, out)
    // 自由主题：主树之后的独立分区，各自成一棵顶层树
    for (const d of root.children?.detached ?? []) flatten(d, 0, false, true, out)
    return out
  }, [root])
  const indexOf = useMemo(() => new Map(rows.map((r, i) => [r.topic.id, i])), [rows])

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

  /** ↑ / ↓：焦点移到上 / 下一行（到头不动） */
  const moveFocus = (topic: XMindTopic, delta: 1 | -1): void => {
    const at = indexOf.get(topic.id)
    if (at === undefined) return
    const next = rows[at + delta]
    if (!next) return
    if (editing?.id === topic.id) commit(topic)
    // 光标落点随方向（↑ 从行尾进入、↓ 从行首进入），记在 ref 里由布局 effect 在输入框可编辑后应用
    pendingCaretRef.current = delta === -1 ? 'end' : 'start'
    // 顺序不能反：随后的程序化 focus 会触发输入框的 onFocus → onSelect，而 reducer 的 select 会清掉 editing。
    // 用一个标记让这次 focus 引发的 onSelect 变成 no-op，编辑态才留得下来
    suppressSelectRef.current = next.topic.id
    props.onSelect(next.topic.id, false)
    props.onStartEdit(next.topic.id)
  }

  /** 上一轮的编辑目标：只有「编辑目标换成了另一行」才接管焦点（Enter 新建同级 / 新建自由主题后要能接着输入） */
  const lastEditingRef = useRef<string | null>(null)

  // 编辑目标就位后，把焦点 / 光标落进它的输入框（在布局提交之后，输入框已是可编辑态）
  const editingId = editing?.id
  useLayoutEffect(() => {
    const switched = lastEditingRef.current !== editingId
    lastEditingRef.current = editingId ?? null
    const want = pendingCaretRef.current
    if (!editingId) return
    const el = inputRefs.current.get(editingId)
    if (!el || el.readOnly) return
    if (want !== null) {
      // 进入编辑态的那一帧输入框 value 还是旧草稿（draft 要等下面的 effect 才换成当前标题）——
      // 这时按 value.length 算行尾会得到 0。等草稿就位（value 非空）再落光标
      const title = editing?.initialText ?? rows.find((r) => r.topic.id === editingId)?.topic.title ?? ''
      if (el.value !== title) return
    } else if (!switched || document.activeElement === el) {
      return
    }
    const caret = want === 'start' ? 0 : el.value.length
    // 顺序不能反：程序化 focus 会触发输入框的 onFocus → onSelect，而 reducer 的 select 会清掉 editing。
    // 先挂免选标记，让这次 focus 引发的 onSelect 变成 no-op，编辑态才留得下来
    suppressSelectRef.current = editingId
    el.focus()
    el.setSelectionRange(caret, caret)
    // 输入框刚从 readOnly 切成可编辑：浏览器聚焦时会把光标放到末尾，且发生在本次提交之后——rAF 再校正两次
    const settle = (): void => {
      if (document.activeElement === el && !el.readOnly) el.setSelectionRange(caret, caret)
    }
    requestAnimationFrame(settle)
    requestAnimationFrame(() => requestAnimationFrame(settle))
    pendingCaretRef.current = null
  }, [editingId, editing?.initialText, draft, rows])

  const renderRow = (row: Row): ReactElement => {
    const { topic, level } = row
    const folded = isFolded(topic)
    const children = attachedOf(topic)
    const isEditing = editing?.id === topic.id
    const isSelected = selectedSet.has(topic.id)
    const isSummaryRow = row.isSummary
    // 目录外的编号走通用兜底照显示（标记不能整枚消失）
    const markerGroups = (topic.markers ?? []).map((m) => markerRenderDef(m.markerId))
    return (
      <div key={topic.id}>
        <div className={`xm-outliner-item${isSelected ? ' is-selected' : ''}${isSummaryRow ? ' is-summary' : ''}`} style={{ paddingLeft: 8 + level * 26 }}>
          {children.length > 0 || folded ? (
            <button
              type="button"
              className={`xm-outliner-bullet${folded ? ' is-folded' : ''}`}
              onClick={() => props.onToggleFold(topic.id)}
              title={folded ? t('outExpand') : t('outCollapse')}
            >
              {folded ? '▸' : '▾'}
            </button>
          ) : (
            <span className="xm-outliner-bullet" />
          )}
          {/* 复选框呈现态与画布同口径（TodoBadge）：自身启用，或下属有待办时出现汇总框 */}
          <TodoBadge topic={topic} root={root} onToggle={props.onToggleTodo} className="xm-outliner-todo" />
          {isSummaryRow ? <span className="xm-outliner-kind">{t('mSummary')}</span> : null}
          {markerGroups.length > 0 ? (
            <span className="xm-outliner-markers" aria-label={t('outMark')}>
              {markerGroups.map((m) => (
                <i key={m.id} className="xm-outliner-marker" style={{ background: m.bg, color: m.fg }} title={markerLabel(m.id)}>
                  {m.glyph}
                </i>
              ))}
            </span>
          ) : null}
          <input
            ref={(el) => {
              if (el) inputRefs.current.set(topic.id, el)
              else inputRefs.current.delete(topic.id)
            }}
            className={row.isRoot ? 'xm-outliner-root-input' : 'xm-outliner-input'}
            value={isEditing ? draft : topic.title}
            readOnly={!isEditing}
            onFocus={() => {
              if (suppressSelectRef.current === topic.id) {
                suppressSelectRef.current = null
                return
              }
              props.onSelect(topic.id, false)
            }}
            onClick={() => {
              if (!isEditing) props.onStartEdit(topic.id)
            }}
            onChange={(e) => {
              if (isEditing) setDraft(e.target.value)
            }}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
              e.stopPropagation()
              // 输入法合成中的 Enter / Tab / Escape 是给输入法的（确认拼音、翻页…），不是编辑命令——
              // 真机实测合成中按 Enter 收到 key='Enter' 且 isComposing=true，不拦的话中文每确认一个词编辑就结束
              if (e.nativeEvent.isComposing) return
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                // 未编辑（只读）时方向键一律换行：只读输入框的光标总是停在文字末尾，按「光标在行首」判定永远不成立。
                // 编辑态才看光标位置（首行位置 ↑ / 末位置 ↓），否则在文字中间按方向键会莫名其妙跳行
                const atStart = e.currentTarget.selectionStart === 0
                const atEnd = e.currentTarget.selectionStart === e.currentTarget.value.length
                const go = !isEditing || (e.key === 'ArrowUp' ? atStart : atEnd)
                if (go) {
                  e.preventDefault()
                  moveFocus(topic, e.key === 'ArrowUp' ? -1 : 1)
                }
                return
              }
              if (!isEditing) return
              if (e.key === 'Enter') {
                e.preventDefault()
                commit(topic)
                // 概要实体没有「同级」可建（它括的是所属主题的同级区间）：回车只提交
                if (!isSummaryRow) props.onAddSibling(topic.id)
              } else if (e.key === 'Tab') {
                e.preventDefault()
                commit(topic)
                // 概要实体不参与缩进 / 升级（挪动它会让 summaries[] 里的引用悬空）；它的子主题照常
                if (!isSummaryRow) {
                  if (e.shiftKey) props.onOutdent(topic.id)
                  else props.onIndent(topic.id)
                }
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
      </div>
    )
  }

  // 主树与自由主题分区各画各的：自由主题分区前加一条分隔标题
  const mainRows = rows.filter((r) => !r.floating)
  const floatingRows = rows.filter((r) => r.floating)

  return (
    <div className="xm-outliner-stage">
      <div className="xm-outliner-paper">
        {mainRows.map(renderRow)}
        {floatingRows.length > 0 ? (
          <div className="xm-outliner-floating">
            <div className="xm-outliner-floating-head">{t('mDetached')}</div>
            {floatingRows.map(renderRow)}
          </div>
        ) : null}
        <div className="xm-outliner-foot">
          <button type="button" className="xm-outliner-fold-btn" onClick={props.onCreateDetached}>
            + {t('tbFree')}
          </button>
          <div className="xm-outliner-hint">{t('outlinerHint')}</div>
        </div>
      </div>
    </div>
  )
}
