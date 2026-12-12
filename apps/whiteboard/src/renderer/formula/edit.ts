// LOCAL(R51): 公式编辑的纯逻辑——符号/模板插入与槽位跳转（MathType 式：选中 x 再点
// 上标得到 x^{}，光标落进空槽位；Tab 跳到下一个空槽位），以及公式对象的自然尺寸
// 与编辑器落位。全部不碰 DOM，便于单测。
import type { CSSProperties } from 'react'
import type { FormulaBox } from './mathjax'

/** em size of a formula at 100% zoom (px) */
export const FORMULA_FONT = 22
/** breathing room around the glyphs inside the formula's box */
export const FORMULA_PADDING = 8
/** ink of a fresh formula; rendered theme-aware (see --whiteboard-ink) */
export const DEFAULT_FORMULA_INK = '#253247'

export interface Caret {
  start: number
  end: number
}

/** index of the `{` of the first empty slot at or after `from`; -1 when none */
export function findSlot(text: string, from: number): number {
  return text.indexOf('{}', Math.max(0, from))
}

/**
 * Put a snippet at the caret. With a selection the selected run goes into the
 * snippet's first empty slot and the caret lands after it — except for scripts
 * (`^{}`, `_{}`): those attach to the selection, which stays as the base.
 * Without a selection the caret moves into that slot. A snippet without a slot
 * is plain text at the caret.
 */
export function insertSnippet(
  text: string,
  caret: Caret,
  snippet: string,
): { latex: string; caret: Caret } {
  const low = Math.min(Math.max(0, caret.start), text.length)
  const high = Math.min(Math.max(low, caret.end), text.length)
  const selected = text.slice(low, high)
  const slot = snippet.indexOf('{}')
  // "x" selected + superscript → x^{}: the base stays, the script follows it
  if (selected && /^[_^]/.test(snippet)) {
    const at = high + slot + 1
    return {
      latex: text.slice(0, high) + snippet + text.slice(high),
      caret: {
        start: slot >= 0 ? at : high + snippet.length,
        end: slot >= 0 ? at : high + snippet.length,
      },
    }
  }
  let inserted = snippet
  let at: number
  if (selected && slot >= 0) {
    inserted = `${snippet.slice(0, slot)}{${selected}}${snippet.slice(slot + 2)}`
    at = low + inserted.length
  } else at = slot >= 0 ? low + slot + 1 : low + inserted.length
  return {
    latex: text.slice(0, low) + inserted + text.slice(high),
    caret: { start: at, end: at },
  }
}

/** box a formula occupies on the board when its LaTeX is applied unchanged */
export function naturalSize(viewBox: FormulaBox): { width: number; height: number } {
  return {
    width: Math.max(40, Math.round((viewBox.width / 1000) * FORMULA_FONT) + FORMULA_PADDING * 2),
    height: Math.max(28, Math.round((viewBox.height / 1000) * FORMULA_FONT) + FORMULA_PADDING * 2),
  }
}

export const FORMULA_EDITOR_SIZE = { width: 424, height: 500 }
/**
 * The least the editor may be squeezed to and still be whole: everything except
 * the palette plus the palette's own minimum (formula.css). Where that much
 * room exists the editor opens right under or above its formula.
 */
export const FORMULA_EDITOR_MIN = 376

/**
 * Where the formula editor opens, the formula itself staying in view: under it,
 * above it, or beside it — at full height where that fits; squeezed (the
 * palette gives way, never below FORMULA_EDITOR_MIN) where only a strip is
 * free; pinned inside the canvas as the last resort.
 */
export function formulaEditorStyle(
  anchor: { x: number; y: number; width: number; height: number } | null,
  area: { width: number; height: number },
  topInset = 8,
): CSSProperties {
  const width = Math.min(FORMULA_EDITOR_SIZE.width, area.width - 16)
  const height = Math.min(FORMULA_EDITOR_SIZE.height, area.height - 16)
  const floor = area.height - 8
  const edge = area.width - 8
  const clamp = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), Math.max(low, high))
  const at = (left: number, top: number, maxHeight = floor - top): CSSProperties => ({
    left: clamp(left, 8, edge - width),
    top,
    width,
    maxHeight,
  })
  if (anchor) {
    const below = anchor.y + anchor.height + 12
    const belowRoom = floor - below
    const aboveRoom = anchor.y - 12 - topInset
    const after = anchor.x + anchor.width + 12
    const before = anchor.x - 12 - width
    if (belowRoom >= height) return at(anchor.x, below)
    if (aboveRoom >= height) return at(anchor.x, anchor.y - 12 - height)
    // neither side of it has the height: beside it, still at full height
    if (after + width <= edge || before >= 8)
      return at(after + width <= edge ? after : before, clamp(anchor.y, topInset, floor - height))
    if (belowRoom >= FORMULA_EDITOR_MIN) return at(anchor.x, below)
    if (aboveRoom >= FORMULA_EDITOR_MIN) return at(anchor.x, topInset, aboveRoom)
  }
  // nowhere clear of the formula: pinned inside the canvas
  const top = clamp(anchor ? anchor.y : (area.height - height) / 2, topInset, floor - height)
  return {
    left: anchor ? clamp(anchor.x, 8, edge - width) : (area.width - width) / 2,
    top,
    width,
    maxHeight: Math.max(120, floor - top),
  }
}
