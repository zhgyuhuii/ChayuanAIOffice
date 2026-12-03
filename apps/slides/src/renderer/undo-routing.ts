type UndoTarget = {
  tagName?: string
  isContentEditable?: boolean
  getAttribute?: (name: string) => string | null
} | null

// a radio or a checkbox keeps focus after a click and has no text history of its own
const CHOICE_INPUTS = new Set(['radio', 'checkbox'])

export function isTextUndoTarget(target: UndoTarget): boolean {
  return (
    !!target &&
    ((target.tagName === 'INPUT' && !CHOICE_INPUTS.has(target.getAttribute?.('type') ?? '')) ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable === true)
  )
}

/**
 * The empty AI composer yields undo to the deck after a run. Once the user types again, native
 * input undo wins even if they later delete their draft back to an empty string.
 */
export function shouldRouteUndoToDeck(target: UndoTarget): boolean {
  return (
    !!target &&
    target.getAttribute?.('data-slides-ai-input') === 'true' &&
    target.getAttribute('data-deck-undo-ready') === 'true'
  )
}
