// src/renderer/chamind/TodoBadge.tsx
// 大纲 / 树表 / 矩阵里的待办框（1205/4-6.md）。
// 呈现态与画布同口径（theme.resolveTodoView）：自身启用，或下属有待办时出现汇总框；
// partial（完成一部分）画成饼。点击 = 翻转完成态（走与画布同一条 setTodo 事务）。

import type { ReactElement } from 'react'
import type { XMindTopic } from '@chaoffice/chamind-core'
import { computeTodoProgressMap, resolveTodoView, type TodoView } from './theme'
import { pieSectorPath } from './chamind-elements'
import { useT } from '../i18n/locale'

export function TodoBadge({
  topic,
  root,
  onToggle,
  className = 'xm-todo-badge',
}: {
  topic: XMindTopic
  /** 所在表的根（汇总进度按整表算一次，逐行查表） */
  root: XMindTopic
  onToggle?: (id: string) => void
  className?: string
}): ReactElement | null {
  const t = useT()
  const view: TodoView = resolveTodoView(topic, computeTodoProgressMap(root).get(topic.id))
  if (view.state === 'none') return null
  const done = view.state === 'checked'
  const partial = view.state === 'partial'
  const partialLabel = t('todoPartial', { done: view.done, total: view.total })
  return (
    <button
      type="button"
      className={`${className}${done ? ' is-checked' : ''}${partial ? ' is-partial' : ''}`}
      role="checkbox"
      aria-checked={done}
      aria-label={done ? t('todoMarkUndone') : partial ? partialLabel : t('todoMarkDone')}
      title={done ? t('todoMarkUndone') : partial ? t('todoPartialTip', { done: view.done, total: view.total }) : t('todoMarkDone')}
      disabled={!onToggle}
      onClick={(e) => {
        e.stopPropagation()
        onToggle?.(topic.id)
      }}
    >
      {partial ? (
        <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden>
          <circle cx="5.5" cy="5.5" r="5" fill="#ffffff" stroke="#18b663" strokeWidth="1.4" />
          <path d={pieSectorPath(5.5, 5.5, 3.6, view.ratio)} fill="#18b663" />
        </svg>
      ) : done ? (
        '✓'
      ) : (
        ''
      )}
    </button>
  )
}
