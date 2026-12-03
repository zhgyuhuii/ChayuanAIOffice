// src/renderer/chamind/TreeTableView.tsx
// 树型表格 / 二维矩阵双模视图（收割 P2 架构定案）：拓扑图引擎硬拼合并单元格
// 必然边框错位，这里整图分流为 React 表格投影——叶子数=rowSpan、树深差=colSpan，
// 单元格双击直接回写底层树 AST（表格即树的投影，无第二数据源）。

import { useCallback, useState, type ReactElement } from 'react'
import { attachedOf, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import { getSmartTheme, getSheetConfig } from './theme'

function leafCount(topic: XMindTopic): number {
  const children = attachedOf(topic)
  if (children.length === 0) return 1
  return children.reduce((acc, c) => acc + leafCount(c), 0)
}

function treeDepth(topic: XMindTopic, depth: number): number {
  const children = attachedOf(topic)
  if (children.length === 0) return depth
  return Math.max(...children.map((c) => treeDepth(c, depth + 1)))
}

export interface TreeTableViewProps {
  sheet: XMindSheet
  selectedIds: string[]
  onSelect: (id: string | null, additive: boolean) => void
  onStartEdit?: (id: string) => void
  onCommitTitle: (id: string, title: string) => void
}

export function TreeTableView({ sheet, selectedIds, onSelect, onCommitTitle }: TreeTableViewProps): ReactElement {
  const root = sheet.rootTopic
  const cfg = getSheetConfig(sheet)
  const theme = getSmartTheme(cfg.themeId)
  const selectedSet = new Set(selectedIds)
  const totalDepth = Math.max(1, treeDepth(root, 1))
  const [editId, setEditId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const startInline = useCallback(
    (topic: XMindTopic) => {
      setEditId(topic.id)
      setDraft(topic.title)
    },
    [],
  )

  const commitInline = useCallback(
    (topic: XMindTopic) => {
      const text = draft.trim()
      // TreeTableView is a projection; edits flow through the same op path the
      // canvas uses (wired via onStartEdit in canvas mode, but the table hosts
      // its own inline editor, so mutate through the shared title op)
      if (text && text !== topic.title) onCommitTitle(topic.id, text)
      setEditId(null)
    },
    [draft, onCommitTitle],
  )

  const renderCell = (topic: XMindTopic, depth: number): ReactElement[] => {
    const children = attachedOf(topic)
    const spans: ReactElement[] = []
    const rowSpan = leafCount(topic)
    const colSpan = Math.max(1, totalDepth - depth - (children.length > 0 ? 0 : 0))
    const isSel = selectedSet.has(topic.id)
    spans.push(
      <td
        key={topic.id}
        rowSpan={rowSpan}
        colSpan={children.length === 0 ? colSpan : 1}
        className={isSel ? 'is-selected' : undefined}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(topic.id, e.shiftKey)
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          startInline(topic)
        }}
      >
        {editId === topic.id ? (
          <input
            className="xm-tt-inline-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commitInline(topic)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitInline(topic)
              if (e.key === 'Escape') setEditId(null)
              e.stopPropagation()
            }}
          />
        ) : (
          topic.title || ' '
        )}
      </td>,
    )
    if (children.length > 0) {
      for (const child of children) {
        spans.push(...renderCell(child, depth + 1))
      }
    }
    return spans
  }

  const rows = expandRows(root)

  return (
    <div className="xm-table-stage" style={{ background: cfg.canvasBg }}>
      <div className="xm-treetable-card">
        <div
          className={`xm-treetable-header${selectedSet.has(root.id) ? ' is-selected' : ''}`}
          onClick={(e) => onSelect(root.id, e.shiftKey)}
          onDoubleClick={() => startInline(root)}
          style={{ background: theme.rootFill, color: theme.rootText }}
        >
          {editId === root.id ? (
            <input
              className="xm-tt-inline-input"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => commitInline(root)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitInline(root)
                if (e.key === 'Escape') setEditId(null)
                e.stopPropagation()
              }}
            />
          ) : (
            root.title
          )}
        </div>
        <table className="xm-treetable">
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>{renderCell(row.first, 1)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** one table row per leaf; each row renders the ancestor spine via rowSpan */
function expandRows(root: XMindTopic): Array<{ key: string; first: XMindTopic }> {
  const out: Array<{ key: string; first: XMindTopic }> = []
  const walk = (topic: XMindTopic, path: XMindTopic[]): void => {
    const children = attachedOf(topic)
    if (children.length === 0) {
      out.push({ key: path.map((t) => t.id).join('/'), first: path[0]! })
      return
    }
    for (const child of children) walk(child, [child, ...path])
  }
  for (const child of attachedOf(root)) walk(child, [child])
  if (out.length === 0) out.push({ key: root.id, first: root })
  return out
}
