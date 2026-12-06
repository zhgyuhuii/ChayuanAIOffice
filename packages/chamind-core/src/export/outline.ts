/** chaMind · outline text export (markdown nested list) */

import { parseRange, type XMindSheet, type XMindTopic } from '../types'
import { coreDefaultTitle } from '../core-defaults'

type OutlineTopic = XMindTopic & {
  todo?: { enabled?: boolean; checked?: boolean }
  href?: string
  notes?: { plain?: { content?: string } }
}

/** 标题里的换行压成空格——Markdown 列表项不能跨行 */
const inline = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim()

/**
 * 一个主题的列表行：`- [x] 标题 [↗](链接)`。
 * 1205/4-6.md：导出此前只有裸标题——待办完成态、超链接、笔记全部丢失
 */
function topicLine(topic: OutlineTopic, depth: number): string {
  const box = topic.todo?.enabled ? (topic.todo.checked ? '[x] ' : '[ ] ') : ''
  const title = inline(topic.title ?? '')
  const href = topic.href ? ` [↗](${topic.href.replace(/\s+/g, '%20')})` : ''
  return `${'  '.repeat(depth)}- ${box}${title}${href}`
}

function noteLines(topic: OutlineTopic, depth: number): string[] {
  const note = topic.notes?.plain?.content?.trim()
  if (!note) return []
  // 笔记作为子级引用块跟在标题后
  return note.split(/\r?\n/).map((l) => `${'  '.repeat(depth + 1)}> ${l}`)
}

/**
 * 概要主题行：`- 〔概要〕标题`，排在被它括住的最后一个同级之后（对应画布上括号的位置）。
 * 1205 第一遍审查：此前导出只走 attached / detached，概要主题整棵不出现在 Markdown 里
 */
function summaryLine(topic: OutlineTopic, depth: number): string {
  return `${'  '.repeat(depth)}- ${coreDefaultTitle('summaryMarkdownPrefix')}${inline(topic.title ?? '')}`
}

export function sheetToOutline(sheet: XMindSheet): string {
  const lines: string[] = [`# ${sheet.title}`, '']
  const walk = (t: XMindTopic, depth: number): void => {
    const kids = t.children?.attached ?? []
    const summaries = t.children?.summary ?? []
    const emitted = new Set<string>()
    const afterChild = (idx: number): XMindTopic[] =>
      summaries.filter((s) => {
        if (emitted.has(s.id)) return false
        const ref = t.summaries?.find((r) => r.topicId === s.id)
        // 引用缺失或区间越界的概要：排在最后一个子级之后
        const last = kids.length - 1
        const end = ref ? parseRange(ref.range)[1] : -1
        return end === idx || ((end < 0 || end > last) && idx === last)
      })
    const emitSummary = (s: OutlineTopic): void => {
      emitted.add(s.id)
      lines.push(summaryLine(s, depth))
      lines.push(...noteLines(s, depth))
      walk(s, depth + 1)
    }
    kids.forEach((c, idx) => {
      lines.push(topicLine(c, depth))
      lines.push(...noteLines(c, depth))
      walk(c, depth + 1)
      for (const s of afterChild(idx)) emitSummary(s)
    })
    // 所属主题一个子级都没有却挂着概要（数据异常）：照样导出，不丢内容
    for (const s of summaries) if (!emitted.has(s.id)) emitSummary(s)
  }
  walk(sheet.rootTopic, 0)
  // 自由主题：挂在主树之后的顶层列表项
  const detached = sheet.rootTopic.children?.detached ?? []
  if (detached.length > 0) {
    lines.push('')
    for (const d of detached) {
      lines.push(topicLine(d, 0))
      lines.push(...noteLines(d, 0))
      walk(d, 1)
    }
  }
  return lines.join('\n')
}

export function workbookToOutline(sheets: XMindSheet[]): string {
  return sheets.map(sheetToOutline).join('\n\n')
}
