// src/renderer/chamind/TreeTableView.tsx
// 树型表格 / 二维矩阵视图（画布上是 DOM 表格）。
// 1205/2.md 用户实测「表格类的模板不能新增列，如二维矩阵图应该可以新增列、改列名称」——
// 矩阵补齐：列的增 / 改名 / 左右移 / 删，行的增删，单元格多条目；
// 树表补齐：层级标题行（可改名）与「+ 层级列」，单元格上一键加子主题（表随深度自动加宽）。
// 全部编辑经 mutateSheet 直写主题树与 chamindConfig（passthrough 保真、可撤销）。

import React, { useEffect, useRef, useState } from 'react'
import type { XMindSheet, XMindTopic } from '@chaoffice/chamind-core'
import {
  computeTodoProgressMap,
  markerRenderDef,
  getSheetConfig,
  getTopicExtras,
  makeUid,
  resolveSmartScheme,
  resolveTodoView,
  type ChamindSheetConfig,
} from './theme'
import { TodoBadge } from './TodoBadge'
import { t, useT } from '../i18n/locale'
import { markerLabel } from '../i18n/catalog'

interface Props {
  sheet: XMindSheet
  selectedIds: string[]
  onSelect: (id: string | null, additive: boolean) => void
  onCommitTitle: (id: string, title: string) => void
  /** 表格结构编辑（列 / 行 / 单元格 / 层级标题） */
  mutateSheet: (recipe: (draft: XMindSheet) => void) => void
  /** 点单元格上的待办框：翻转完成态（与画布同一条 setTodo 事务；不传则只显示不可点） */
  onToggleTodo?: (id: string) => void
}

/** 单元格内容前缀：待办框 + 标记徽标（树表 / 矩阵共用，1205/4-6.md） */
function CellBadges({
  topic,
  root,
  onToggleTodo,
}: {
  topic: XMindTopic
  root: XMindTopic
  onToggleTodo?: (id: string) => void
}): React.ReactElement | null {
  const markers = (topic.markers ?? []).map((m) => markerRenderDef(m.markerId))
  const hasTodo = resolveTodoView(topic, computeTodoProgressMap(root).get(topic.id)).state !== 'none'
  if (!hasTodo && markers.length === 0) return null
  return (
    <span className="xm-tt-badges">
      <TodoBadge topic={topic} root={root} onToggle={onToggleTodo} className="xm-tt-todo" />
      {markers.map((m) => (
        <i key={m.id} className="xm-tt-marker" style={{ background: m.bg, color: m.fg }} title={markerLabel(m.id)}>
          {m.glyph}
        </i>
      ))}
    </span>
  )
}

/** 缺省矩阵列名（走词典；函数形态因为 t 随语言变化） */
const defaultCols = (): string[] => [t('ttColDim1'), t('ttColDim2'), t('ttColDim3')]

/** 行内编辑目标：主题标题 / 矩阵列名 / 树表层级名 */
type EditTarget = { kind: 'topic'; id: string; value: string } | { kind: 'col'; index: number; value: string } | { kind: 'level'; index: number; value: string }

function topicOf(root: XMindTopic, id: string): XMindTopic | null {
  if (root.id === id) return root
  for (const c of root.children?.attached ?? []) {
    const hit = topicOf(c, id)
    if (hit) return hit
  }
  return null
}

function maxTreeDepth(t: XMindTopic): number {
  const ch = t.children?.attached ?? []
  return ch.length === 0 ? 0 : 1 + Math.max(...ch.map(maxTreeDepth))
}

function leafSpanCount(t: XMindTopic): number {
  const ch = t.children?.attached ?? []
  return ch.length === 0 ? 1 : ch.reduce((s, c) => s + leafSpanCount(c), 0)
}

type SheetDraft = XMindSheet & { chamindConfig?: Partial<ChamindSheetConfig> }

/**
 * 取 draft 上的 chamindConfig（没有就补一个空对象），返回的数组字段调用方必须整体替换、不要原地 push。
 * 不拿 getSheetConfig 的默认值铺底：那会把 themeId 之类的推导值写进表里，标准文件（自带 theme 块）从此被改判成
 * 自有主题协议——列头 / 列宽这类结构设置不该动外观（1205/7.md 复审抓到的自伤）
 */
function configOf(draft: XMindSheet): Partial<ChamindSheetConfig> {
  const d = draft as SheetDraft
  if (!d.chamindConfig) d.chamindConfig = {}
  return d.chamindConfig
}

/**
 * 旧矩阵数据没有 matrixCoord（视图按 idx % 列数落格）。做列操作前先按同一规则补齐坐标，
 * 否则「删第 2 列」无从判断哪些单元格属于第 2 列。
 */
function normalizeCoords(draft: XMindSheet, colCount: number): void {
  ;(draft.rootTopic.children?.attached ?? []).forEach((row, r) => {
    ;(row.children?.attached ?? []).forEach((cell, i) => {
      const ext = getTopicExtras(cell)
      if (!ext.matrixCoord) ext.matrixCoord = { row: r, col: i % Math.max(1, colCount) }
      else ext.matrixCoord.row = r
    })
  })
}

const newTopic = (title: string, matrixCoord?: { row: number; col: number }, id: string = makeUid('t')): XMindTopic =>
  (matrixCoord ? { id, class: 'topic', title, matrixCoord } : { id, class: 'topic', title }) as XMindTopic

export const TreeTableView: React.FC<Props> = ({ sheet, selectedIds: selection, onSelect: dispatchSelect, onCommitTitle, mutateSheet, onToggleTodo }) => {
  const t = useT()
  const cfg = getSheetConfig(sheet)
  const scheme = resolveSmartScheme(cfg.themeId, cfg.variation, cfg.customPalette)
  const [edit, setEdit] = useState<EditTarget | null>(null)
  // 选中的矩阵列（列工具常显；Delete 删列；Esc 取消）
  const [colSel, setColSel] = useState<number | null>(null)
  const isMatrix = (sheet.rootTopic.structureClass ?? '').includes('spreadsheet')
  /** 矩阵同格回车刚追加、还没输入内容的条目 { id, rowId }：提交 / 取消时若仍是空的就撤掉，不留一串「未命名」 */
  const freshCellRef = useRef<{ id: string; rowId: string } | null>(null)

  /** 把层级标题行落实成完整数组（缺位按「层级 N」补齐）。改名 / 加列都先走它——
   *  直接对可能还不存在的数组做替换，等于什么都没写（真机复现） */
  const materializeLevels = (draft: XMindSheet): string[] => {
    const stored = configOf(draft).treeTableHeaders ?? []
    const count = Math.max(maxTreeDepth(draft.rootTopic), stored.length, 2)
    return Array.from({ length: count }, (_, k) => stored[k] ?? t('ttLevelDefault', { n: k + 1 }))
  }

  /** 撤掉同格回车新建、却没输入内容的条目（提交与取消共用） */
  const settleFreshCell = (id: string, value: string): boolean => {
    const fresh = freshCellRef.current
    if (!fresh || fresh.id !== id) return false
    freshCellRef.current = null
    if (value) return false
    mutateSheet((draft) => {
      const row = topicOf(draft.rootTopic, fresh.rowId)
      if (row) row.children = { ...row.children, attached: (row.children?.attached ?? []).filter((c) => c.id !== id) }
    })
    return true
  }

  const commitEdit = (): void => {
    if (!edit) return
    const value = edit.value.trim()
    setEdit(null)
    if (edit.kind === 'topic') {
      if (settleFreshCell(edit.id, value)) return
      onCommitTitle(edit.id, value || t('ttUntitled'))
      return
    }
    if (!value) return
    mutateSheet((draft) => {
      const c = configOf(draft)
      if (edit.kind === 'col') c.matrixCols = (c.matrixCols ?? defaultCols()).map((n, k) => (k === edit.index ? value : n))
      else c.treeTableHeaders = materializeLevels(draft).map((n, k) => (k === edit.index ? value : n))
    })
  }

  const editProps = (value: string) => ({
    autoFocus: true,
    className: 'xm-tt-inline-input',
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEdit((cur) => (cur ? { ...cur, value: e.target.value } : cur)),
    onBlur: () => commitEdit(),
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      e.stopPropagation()
      // 输入法合成中的 Enter / Escape 是确认 / 取消拼音，不是提交编辑
      if (e.nativeEvent.isComposing) return
      if (e.key === 'Enter') commitEdit()
      else if (e.key === 'Escape') {
        if (edit?.kind === 'topic') settleFreshCell(edit.id, '')
        setEdit(null)
      }
    },
  })

  /** 矩阵同格回车：提交当前条目，在同一格追加一条并接着输入（列坐标随当前格继承，不会错列） */
  const enterSameCell = (rowId: string, col: number): void => {
    const id = addCell(rowId, col)
    freshCellRef.current = { id, rowId }
    setEdit({ kind: 'topic', id, value: '' })
  }

  // ---- 矩阵：列 / 行 / 单元格 ----
  const colCount = cfg.matrixCols?.length ?? defaultCols().length
  const addColumn = (): void =>
    mutateSheet((draft) => {
      const c = configOf(draft)
      normalizeCoords(draft, c.matrixCols?.length ?? defaultCols().length)
      c.matrixCols = [...(c.matrixCols ?? defaultCols()), t('ttColDefault', { n: (c.matrixCols?.length ?? defaultCols().length) + 1 })]
    })
  const moveColumn = (i: number, dir: -1 | 1): void =>
    mutateSheet((draft) => {
      const c = configOf(draft)
      const cols = [...(c.matrixCols ?? defaultCols())]
      const j = i + dir
      if (j < 0 || j >= cols.length) return
      normalizeCoords(draft, cols.length)
      ;[cols[i], cols[j]] = [cols[j]!, cols[i]!]
      c.matrixCols = cols
      ;(draft.rootTopic.children?.attached ?? []).forEach((row) => {
        ;(row.children?.attached ?? []).forEach((cell) => {
          const co = getTopicExtras(cell).matrixCoord
          if (!co) return
          if (co.col === i) co.col = j
          else if (co.col === j) co.col = i
        })
      })
    })
  const deleteColumn = (i: number): void =>
    mutateSheet((draft) => {
      const c = configOf(draft)
      const cols = c.matrixCols ?? defaultCols()
      if (cols.length <= 1) return
      normalizeCoords(draft, cols.length)
      c.matrixCols = cols.filter((_, k) => k !== i)
      ;(draft.rootTopic.children?.attached ?? []).forEach((row) => {
        const kept = (row.children?.attached ?? []).filter((cell) => getTopicExtras(cell).matrixCoord?.col !== i)
        kept.forEach((cell) => {
          const co = getTopicExtras(cell).matrixCoord
          if (co && co.col > i) co.col -= 1
        })
        row.children = { ...row.children, attached: kept }
      })
    })
  const addRow = (): void =>
    mutateSheet((draft) => {
      normalizeCoords(draft, colCount)
      const rows = draft.rootTopic.children?.attached ?? []
      const r = rows.length
      draft.rootTopic.children = {
        ...draft.rootTopic.children,
        attached: [...rows, { ...newTopic(t('ttRowDefault', { n: r + 1 })), children: { attached: [newTopic(t('ttCellDefault'), { row: r, col: 0 })] } }],
      }
    })
  const deleteRow = (rowId: string): void =>
    mutateSheet((draft) => {
      draft.rootTopic.children = { ...draft.rootTopic.children, attached: (draft.rootTopic.children?.attached ?? []).filter((r) => r.id !== rowId) }
    })
  /** 往某行某列追加一个条目，返回新条目 id（同格回车连续录入要拿它接着进编辑态） */
  const addCell = (rowId: string, col: number): string => {
    const id = makeUid('t')
    mutateSheet((draft) => {
      normalizeCoords(draft, colCount)
      const row = topicOf(draft.rootTopic, rowId)
      if (!row) return
      const r = (draft.rootTopic.children?.attached ?? []).findIndex((x) => x.id === rowId)
      row.children = { ...row.children, attached: [...(row.children?.attached ?? []), newTopic(t('ttCellDefault'), { row: Math.max(0, r), col }, id)] }
    })
    return id
  }
  const deleteCell = (rowId: string, cellId: string): void =>
    mutateSheet((draft) => {
      const row = topicOf(draft.rootTopic, rowId)
      if (!row) return
      row.children = { ...row.children, attached: (row.children?.attached ?? []).filter((c) => c.id !== cellId) }
    })
  const addChild = (parentId: string): void =>
    mutateSheet((draft) => {
      const parent = topicOf(draft.rootTopic, parentId)
      if (!parent) return
      parent.children = { ...parent.children, attached: [...(parent.children?.attached ?? []), newTopic(t('ttChildDefault'))] }
    })
  const addLevel = (): void =>
    mutateSheet((draft) => {
      const c = configOf(draft)
      const names = materializeLevels(draft)
      c.treeTableHeaders = [...names, t('ttLevelDefault', { n: names.length + 1 })]
    })

  // 选中的矩阵列：Delete / Backspace 删列，Esc 取消
  useEffect(() => {
    if (!isMatrix) return
    const onKey = (e: KeyboardEvent): void => {
      if (colSel === null || edit) return
      if (e.key === 'Escape') {
        setColSel(null)
        return
      }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      e.preventDefault()
      e.stopPropagation()
      deleteColumn(colSel)
      setColSel(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colSel, isMatrix, edit, mutateSheet])

  // 1. 二维矩阵：行 × 列，单元格里是条目
  if (isMatrix) {
    const cols = cfg.matrixCols ?? defaultCols()
    const rows = sheet.rootTopic.children?.attached ?? []
    return (
      <div className="xm-table-stage" style={{ background: cfg.canvasBg }}>
        <div className="xm-treetable-card">
          <div
            className={`xm-treetable-header ${selection.includes(sheet.rootTopic.id) ? 'is-selected' : ''}`}
            style={{ background: scheme.rootFill, color: scheme.rootText }}
            onClick={() => {
              setColSel(null)
              dispatchSelect(sheet.rootTopic.id, false)
            }}
            onDoubleClick={() => setEdit({ kind: 'topic', id: sheet.rootTopic.id, value: sheet.rootTopic.title })}
          >
            {edit?.kind === 'topic' && edit.id === sheet.rootTopic.id ? (
              <input {...editProps(edit.value)} />
            ) : (
              <span>{sheet.rootTopic.title}</span>
            )}
            <span className="xm-tt-header-tools" onClick={(e) => e.stopPropagation()}>
              <span className="xm-tt-header-hint">{t('ttMatrixHint')}</span>
              <button type="button" className="xm-tt-add-btn xm-tt-add-head" onClick={addColumn}>
                + {t('ttAddColumn')}
              </button>
            </span>
          </div>

          <table className="xm-treetable xm-tt-matrix">
            <thead>
              <tr>
                <th className="xm-tt-corner">{t('ttRowColCorner')}</th>
                {cols.map((colName, cIdx) => (
                  <th
                    key={cIdx}
                    className={`xm-tt-col${colSel === cIdx ? ' is-selected' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setColSel(cIdx)
                      dispatchSelect(null, false)
                    }}
                    onDoubleClick={() => setEdit({ kind: 'col', index: cIdx, value: colName })}
                    title={t('ttColTip')}
                  >
                    {edit?.kind === 'col' && edit.index === cIdx ? (
                      <input {...editProps(edit.value)} />
                    ) : (
                      <span className="xm-tt-col-name">{colName}</span>
                    )}
                    <span className="xm-tt-col-tools" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="xm-tt-tool" title={t('ttMoveLeft')} disabled={cIdx === 0} onClick={() => moveColumn(cIdx, -1)}>
                        ‹
                      </button>
                      <button
                        type="button"
                        className="xm-tt-tool"
                        title={t('ttMoveRight')}
                        disabled={cIdx === cols.length - 1}
                        onClick={() => moveColumn(cIdx, 1)}
                      >
                        ›
                      </button>
                      <button type="button" className="xm-tt-tool is-danger" title={t('ttDeleteColumn')} disabled={cols.length <= 1} onClick={() => deleteColumn(cIdx)}>
                        ✕
                      </button>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((rowTopic, rIdx) => {
                const accent = scheme.branches[rIdx % scheme.branches.length]!
                const allCells = rowTopic.children?.attached ?? []
                return (
                  <tr key={rowTopic.id}>
                    <td
                      className={`xm-tt-rowhead${selection.includes(rowTopic.id) ? ' is-selected' : ''}`}
                      style={{ borderLeft: `4px solid ${accent}` }}
                      onClick={() => dispatchSelect(rowTopic.id, false)}
                      onDoubleClick={() => setEdit({ kind: 'topic', id: rowTopic.id, value: rowTopic.title })}
                    >
                      {edit?.kind === 'topic' && edit.id === rowTopic.id ? (
                        <input {...editProps(edit.value)} />
                      ) : (
                        <>
                          <CellBadges topic={rowTopic} root={sheet.rootTopic} onToggleTodo={onToggleTodo} />
                          <span className="xm-tt-row-title">{rowTopic.title}</span>
                          <button
                            type="button"
                            className="xm-tt-tool is-danger xm-tt-row-del"
                            title={t('ttDeleteRow')}
                            onClick={(e) => {
                              e.stopPropagation()
                              deleteRow(rowTopic.id)
                            }}
                          >
                            ✕
                          </button>
                        </>
                      )}
                    </td>
                    {cols.map((_, cIdx) => {
                      const cellItems = allCells.filter((item, idx) => (getTopicExtras(item).matrixCoord?.col ?? idx % cols.length) === cIdx)
                      return (
                        <td key={cIdx} className="xm-tt-cell">
                          {cellItems.map((cell) => (
                            <div
                              key={cell.id}
                              className={`xm-tt-chip${selection.includes(cell.id) ? ' is-selected' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                dispatchSelect(cell.id, false)
                              }}
                              onDoubleClick={(e) => {
                                e.stopPropagation()
                                setEdit({ kind: 'topic', id: cell.id, value: cell.title })
                              }}
                            >
                              {edit?.kind === 'topic' && edit.id === cell.id ? (
                                <input
                                  {...editProps(edit.value)}
                                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                    e.stopPropagation()
                                    // 输入法合成中的 Enter 是确认拼音，不是提交编辑
                                    if (e.nativeEvent.isComposing) return
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      commitEdit()
                                      enterSameCell(rowTopic.id, cIdx)
                                    } else if (e.key === 'Escape') {
                                      settleFreshCell(cell.id, '')
                                      setEdit(null)
                                    }
                                  }}
                                />
                              ) : (
                                <>
                                  <CellBadges topic={cell} root={sheet.rootTopic} onToggleTodo={onToggleTodo} />
                                  <span className="xm-tt-chip-text">{cell.title}</span>
                                  <button
                                    type="button"
                                    className="xm-tt-tool is-danger xm-tt-chip-del"
                                    title={t('ttDeleteCell')}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      deleteCell(rowTopic.id, cell.id)
                                    }}
                                  >
                                    ✕
                                  </button>
                                </>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            className="xm-tt-tool xm-tt-cell-add"
                            title={t('ttAddCell')}
                            onClick={(e) => {
                              e.stopPropagation()
                              addCell(rowTopic.id, cIdx)
                            }}
                          >
                            +
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={cols.length + 1} className="xm-tt-add-row">
                  <button type="button" className="xm-tt-add-btn" onClick={addRow}>
                    + {t('ttAddRow')}
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    )
  }

  // 2. 树型表格：列 = 主题层级；叶子单元格横跨剩余列
  const depth = Math.max(1, maxTreeDepth(sheet.rootTopic))
  const storedLevels = cfg.treeTableHeaders ?? []
  const levelCount = Math.max(depth, storedLevels.length, 2)
  const levelName = (i: number): string => storedLevels[i] ?? t('ttLevelDefault', { n: i + 1 })
  const leafRows: Array<Array<{ topic: XMindTopic; rowSpan: number; colSpan: number; branchIdx: number }>> = []

  const buildRows = (
    node: XMindTopic,
    col: number,
    bIdx: number,
    pendingCells: Array<{ topic: XMindTopic; rowSpan: number; colSpan: number; branchIdx: number }>,
  ): void => {
    const ch = node.children?.attached ?? []
    if (ch.length === 0) {
      leafRows.push([...pendingCells, { topic: node, rowSpan: 1, colSpan: levelCount - col + 1, branchIdx: bIdx }])
      return
    }
    const span = leafSpanCount(node)
    ch.forEach((c, i) => {
      buildRows(c, col + 1, bIdx, i === 0 ? [...pendingCells, { topic: node, rowSpan: span, colSpan: 1, branchIdx: bIdx }] : [])
    })
  }
  ;(sheet.rootTopic.children?.attached ?? []).forEach((main, idx) => buildRows(main, 1, idx, []))

  return (
    <div className="xm-table-stage" style={{ background: cfg.canvasBg }}>
      <div className="xm-treetable-card">
        <div
          className={`xm-treetable-header ${selection.includes(sheet.rootTopic.id) ? 'is-selected' : ''}`}
          style={{ background: scheme.rootFill, color: scheme.rootText }}
          onClick={() => dispatchSelect(sheet.rootTopic.id, false)}
          onDoubleClick={() => setEdit({ kind: 'topic', id: sheet.rootTopic.id, value: sheet.rootTopic.title })}
        >
          {edit?.kind === 'topic' && edit.id === sheet.rootTopic.id ? <input {...editProps(edit.value)} /> : <span>{sheet.rootTopic.title}</span>}
          <span className="xm-tt-header-tools" onClick={(e) => e.stopPropagation()}>
            <span className="xm-tt-header-hint">{t('ttTreeHint')}</span>
            <button type="button" className="xm-tt-add-btn xm-tt-add-head" onClick={addLevel}>
              + {t('ttAddLevel')}
            </button>
          </span>
        </div>
        <table className="xm-treetable xm-tt-tree">
          <thead>
            <tr>
              {Array.from({ length: levelCount }, (_, i) => (
                <th
                  key={i}
                  className="xm-tt-col"
                  onDoubleClick={() => {
                    const names = Array.from({ length: levelCount }, (_, k) => levelName(k))
                    setEdit({ kind: 'level', index: i, value: names[i]! })
                  }}
                  title={t('ttLevelTip')}
                  onClick={(e) => e.stopPropagation()}
                >
                  {edit?.kind === 'level' && edit.index === i ? <input {...editProps(edit.value)} /> : <span className="xm-tt-col-name">{levelName(i)}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leafRows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell) => {
                  const accent = scheme.branches[cell.branchIdx % scheme.branches.length]!
                  return (
                    <td
                      key={cell.topic.id}
                      rowSpan={cell.rowSpan}
                      colSpan={cell.colSpan}
                      className={selection.includes(cell.topic.id) ? 'is-selected' : undefined}
                      style={cell.rowSpan > 1 ? { fontWeight: 600, background: `${accent}14` } : undefined}
                      onClick={() => dispatchSelect(cell.topic.id, false)}
                      onDoubleClick={() => setEdit({ kind: 'topic', id: cell.topic.id, value: cell.topic.title })}
                    >
                      <div className="xm-tt-tree-cell">
                        {edit?.kind === 'topic' && edit.id === cell.topic.id ? (
                          <input {...editProps(edit.value)} />
                        ) : (
                          <>
                            <CellBadges topic={cell.topic} root={sheet.rootTopic} onToggleTodo={onToggleTodo} />
                            <span className="xm-tt-chip-text">{cell.topic.title}</span>
                            <button
                              type="button"
                              className="xm-tt-tool xm-tt-cell-add"
                              title={t('ttAddChild')}
                              onClick={(e) => {
                                e.stopPropagation()
                                addChild(cell.topic.id)
                              }}
                            >
                              +
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
