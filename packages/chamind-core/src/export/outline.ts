/** chaMind · outline text export (markdown nested list) */

import type { XMindSheet } from '../types'

export function sheetToOutline(sheet: XMindSheet): string {
  const lines: string[] = [`# ${sheet.title}`, '']
  const walk = (t: { title: string; children?: { attached?: Array<{ title: string; children?: unknown }> } }, depth: number): void => {
    for (const c of t.children?.attached ?? []) {
      lines.push(`${'  '.repeat(depth)}- ${c.title}`)
      walk(c as never, depth + 1)
    }
  }
  walk(sheet.rootTopic as never, 0)
  return lines.join('\n')
}

export function workbookToOutline(sheets: XMindSheet[]): string {
  return sheets.map(sheetToOutline).join('\n\n')
}
