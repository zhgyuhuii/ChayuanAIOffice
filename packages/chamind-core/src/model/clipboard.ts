/**
 * chaMind · system-clipboard interchange
 *
 * 导图软件之间通用的剪贴板纯文本形态是「制表符缩进大纲」（每行一个主题，缩进 = 层级）。
 * 复制时写这个形态（粘到任何文本编辑器都可读），粘贴时既能读回自己写的，
 * 也能读其它导图软件 / Markdown 列表 / 缩进文本复制出来的内容。
 */

import type { XMindTopic } from '../types'
import { attachedOf, newId } from './topic'

/** 子树列表 → 制表符缩进大纲 */
export function topicsToOutlineClipboard(topics: XMindTopic[]): string {
  const lines: string[] = []
  const walk = (t: XMindTopic, depth: number): void => {
    const title = (t.title ?? '').replace(/\s*\n\s*/g, ' ').trim()
    const box = t.todo?.enabled ? (t.todo.checked ? '[x] ' : '[ ] ') : ''
    lines.push(`${'\t'.repeat(depth)}${box}${title}`)
    for (const c of attachedOf(t)) walk(c, depth + 1)
  }
  for (const t of topics) walk(t, 0)
  return lines.join('\n')
}

interface Row {
  depth: number
  topic: XMindTopic
}

/**
 * 缩进大纲 / Markdown 列表 → 主题树（只认 attached 层级）。
 *
 * - 缩进单位：有制表符按制表符计；否则取全文最小非零空格数为一层（2 / 4 空格都认）。
 * - 行首的 `-` `*` `+` `•` `1.` 列表符会被剥掉；`[ ]` / `[x]` 任务框解析成 todo。
 * - Markdown 标题：整段都是 `#` 标题行时（`#` ~ `######`），标题级别即层级（`#` 为顶层）；
 *   与列表行混排时 `#` 行按普通文字保留——只有「整段都是标题」才敢断定它是 Markdown（1205/7.md G13）。
 * - 空行跳过；首行就有缩进时，更浅的行（含 0 缩进）照常成为顶层。
 */
export function parseOutlineClipboard(text: string): XMindTopic[] {
  const rawLines = text.replace(/\r\n?/g, '\n').split('\n')
  // 整段都是 ATX 标题行才算 Markdown 标题大纲（`#` 后必须跟空格，`#tag` 这类标签行不算）
  const contentLines = rawLines.filter((l) => l.trim() !== '')
  const allHeadings =
    contentLines.length > 0 && contentLines.every((l) => /^ {0,3}#{1,6}(\s+|$)/.test(l))
  const parsed: Array<{ tabs: number; spaces: number; body: string }> = []
  let spaceUnit = 0
  let sawTab = false
  for (const raw of rawLines) {
    if (raw.trim() === '') continue
    let tabs = 0
    let spaces = 0
    let i = 0
    while (i < raw.length) {
      const ch = raw[i]
      if (ch === '\t') {
        tabs += 1
        sawTab = true
      } else if (ch === ' ') {
        spaces += 1
      } else break
      i += 1
    }
    if (tabs === 0 && spaces > 0 && (spaceUnit === 0 || spaces < spaceUnit)) spaceUnit = spaces
    parsed.push({ tabs, spaces, body: raw.slice(i).trimEnd() })
  }

  const rows: Row[] = []
  for (const line of parsed) {
    const depth = sawTab ? line.tabs : spaceUnit > 0 ? Math.floor(line.spaces / spaceUnit) : 0
    let body = line.body
    let headingDepth = 0
    if (allHeadings) {
      const h = /^(#{1,6})(?:\s+|$)(.*)$/.exec(body)
      if (h) {
        headingDepth = h[1]!.length - 1
        body = h[2]!
      }
    }
    // 列表符可能嵌套在任务框外面（`- [x] 标题`）或里面（`[x] - 标题`），两道都剥
    body = body.replace(/^(?:[-*+•]|\d+[.)])\s+/, '')
    let checked: boolean | null = null
    body = body.replace(/^\[( |x|X)]\s+/, (_m, mark: string) => {
      checked = mark.toLowerCase() === 'x'
      return ''
    })
    body = body.replace(/^(?:[-*+•]|\d+[.)])\s+/, '')
    if (body === '') continue
    const topic: XMindTopic = { id: newId('t'), class: 'topic', title: body }
    if (checked !== null) topic.todo = { enabled: true, checked }
    rows.push({ depth: depth + headingDepth, topic })
  }

  const roots: XMindTopic[] = []
  const stack: Row[] = []
  for (const row of rows) {
    while (stack.length > 0 && stack[stack.length - 1]!.depth >= row.depth) stack.pop()
    const parent = stack[stack.length - 1]
    if (parent) {
      parent.topic.children ??= {}
      ;(parent.topic.children.attached ??= []).push(row.topic)
    } else {
      roots.push(row.topic)
    }
    stack.push(row)
  }
  return roots
}
