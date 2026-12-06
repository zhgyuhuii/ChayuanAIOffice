/** chaMind · topic tree walk helpers (pure, no mutation) */

import type { XMindSheet, XMindTopic } from '../types'

export function attachedOf(topic: XMindTopic): XMindTopic[] {
  return topic.children?.attached ?? []
}

export function childIds(topic: XMindTopic): string[] {
  return attachedOf(topic).map((c) => c.id)
}

export function isFolded(topic: XMindTopic): boolean {
  return topic.branch === 'folded'
}

export function findTopic(root: XMindTopic, id: string): XMindTopic | null {
  if (root.id === id) return root
  for (const child of attachedOf(root)) {
    const hit = findTopic(child, id)
    if (hit) return hit
  }
  // detached siblings under the root also live in the searchable space
  for (const child of root.children?.detached ?? []) {
    const hit = findTopic(child, id)
    if (hit) return hit
  }
  // summary entities too (editable titles)
  for (const child of root.children?.summary ?? []) {
    const hit = findTopic(child, id)
    if (hit) return hit
  }
  return null
}

export function findTopicInSheet(sheet: XMindSheet, id: string): XMindTopic | null {
  return findTopic(sheet.rootTopic, id)
}

/** parent of a topic by id; also returns which list holds it + the index */
export interface ParentRef {
  parent: XMindTopic
  list: 'attached' | 'detached' | 'summary'
  index: number
}

export function findParentOf(root: XMindTopic, id: string): ParentRef | null {
  const search = (parent: XMindTopic): ParentRef | null => {
    const lists: Array<['attached' | 'detached' | 'summary', XMindTopic[]]> = [
      ['attached', attachedOf(parent)],
      ['detached', parent.children?.detached ?? []],
      ['summary', parent.children?.summary ?? []],
    ]
    for (const [list, arr] of lists) {
      const idx = arr.findIndex((c) => c.id === id)
      if (idx >= 0) return { parent, list, index: idx }
    }
    for (const child of attachedOf(parent)) {
      const hit = search(child)
      if (hit) return hit
    }
    for (const child of parent.children?.detached ?? []) {
      const hit = search(child)
      if (hit) return hit
    }
    // 概要主题的子树：它的子主题同样有父级（与 findTopic / reducer 的遍历同口径）
    for (const child of parent.children?.summary ?? []) {
      const hit = search(child)
      if (hit) return hit
    }
    return null
  }
  return search(root)
}

export function descendantIds(topic: XMindTopic): string[] {
  const out: string[] = []
  const walk = (t: XMindTopic): void => {
    for (const c of attachedOf(t)) {
      out.push(c.id)
      walk(c)
    }
    for (const c of t.children?.detached ?? []) {
      out.push(c.id)
      walk(c)
    }
  }
  walk(topic)
  return out
}

/** number of direct children (for the fold badge) */
export function childCount(topic: XMindTopic): number {
  return attachedOf(topic).length
}

/** count of all descendants (hidden when folded) */
export function descendantCount(topic: XMindTopic): number {
  return descendantIds(topic).length
}

export function newId(prefix = 'topic'): string {
  const rnd = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${rnd}`
}
