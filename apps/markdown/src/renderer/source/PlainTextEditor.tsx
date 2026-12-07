import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
  highlightSpecialChars,
  highlightActiveLineGutter,
} from '@codemirror/view'
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands'
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { json } from '@codemirror/lang-json'
import { tags } from '@lezer/highlight'
import type { FindTarget } from '@chaoffice/ui'
import type { TextMode } from '../../shared/text-mode'
import { formatJsonSource } from './format'
import { buildFindTarget, findHighlight } from './plain-find'

/** Marks the load dispatch so replacing the buffer is not read back as a user edit */
const Loaded = Annotation.define<boolean>()

export interface PlainTextEditorHandle {
  /** replace the buffer without marking the document dirty (the initial file load) */
  setDoc(text: string): void
  focus(): void
  undo(): boolean
  redo(): boolean
  canUndo(): boolean
  canRedo(): boolean
  findTarget(): FindTarget | null
  /** pretty-print the JSON buffer; non-JSON modes report not-applicable */
  format(): { ok: boolean; unchanged?: boolean; error?: string }
}

interface Props {
  initialText: string
  mode: Extract<TextMode, 'plain' | 'json'>
  onChange: (text: string) => void
  className?: string
  spellcheck: boolean
}

/** Colors come from the app's own tokens so the source view follows the light/dark theme */
const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--accent)' },
  { tag: tags.string, color: 'var(--success)' },
  { tag: tags.number, color: 'var(--danger)' },
  { tag: tags.bool, color: 'var(--danger)' },
  { tag: tags.null, color: 'var(--text-muted)' },
  { tag: tags.bracket, color: 'var(--text-muted)' },
  { tag: tags.punctuation, color: 'var(--text-muted)' },
  { tag: tags.invalid, color: 'var(--danger)' },
])

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-scroller': {
    fontFamily: "'SF Mono', Menlo, Consolas, monospace",
    fontSize: '13px',
    lineHeight: '1.6',
  },
  '.cm-content': { caretColor: 'var(--text)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--text)' },
  // the app's text-selection tint (accent mix), not --accent-soft: that hover
  // tint sits ~1.1:1 against the surface in light mode — a selection painted
  // with it is physically invisible
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
    { backgroundColor: 'var(--md-text-selection)' },
  // The active-line band must stay transparent: the selection layer renders at
  // z-index -2, UNDER the line elements, and an opaque band on the caret's line
  // hides the selection painted there (a partial drag always sits on the caret
  // line — VSCode-style, the active-line gutter flag carries the indicator)
  '.cm-activeLine': { backgroundColor: 'transparent' },
  '.cm-gutters': {
    backgroundColor: 'var(--surface)',
    color: 'var(--text-muted)',
    borderRight: '1px solid var(--border)',
  },
  '.cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
})

/**
 * Above this size the JSON grammar is dropped: a full Lezer parse of a
 * multi-MB document parks the open on CPU for seconds, and syntax coloring a
 * 170k-line data file is cosmetic. The editor itself stays incremental either
 * way — virtualized rendering is what makes the pane usable at this scale.
 */
const GIANT_JSON_HIGHLIGHT_LIMIT = 2_000_000

function extensionsFor(mode: Props['mode'], docLength: number) {
  return [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    syntaxHighlighting(highlight),
    bracketMatching(),
    closeBrackets(),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
    // JSON gets its own grammar; plain text gets none, so there is nothing to
    // mistake ordinary prose for code
    ...(mode === 'json' && docLength <= GIANT_JSON_HIGHLIGHT_LIMIT ? [json()] : []),
    findHighlight,
    theme,
    EditorView.lineWrapping,
  ]
}

export const PlainTextEditor = forwardRef<PlainTextEditorHandle, Props>(function PlainTextEditor(
  { initialText, mode, onChange, className, spellcheck },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  // the handle reads the live mode: format() only applies to the json grammar
  const modeRef = useRef(mode)
  modeRef.current = mode
  const spellRef = useRef<Compartment | null>(null)
  const findTargetRef = useRef<FindTarget | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  // read at effect time, not render time: an external value that lands between
  // the render that mounts this editor and its seeding effect must not be lost
  // (the caller pairs such replacements with setDoc, which no-ops pre-mount)
  const initialRef = useRef(initialText)
  initialRef.current = initialText

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const listeners = new Set<() => void>()
    // spellcheck is a live preference, so it lives in a compartment rather
    // than in the extension set that identifies this editor
    const spellCompartment = new Compartment()
    const doc = initialRef.current
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc,
        extensions: [
          ...extensionsFor(mode, doc.length),
          spellCompartment.of(EditorView.contentAttributes.of({ spellcheck: String(spellcheck) })),
          EditorView.updateListener.of((update) => {
            // the load dispatch must not read back as a user edit
            if (update.transactions.some((tr) => tr.annotation(Loaded))) return
            if (!update.docChanged) return
            onChangeRef.current(view.state.doc.toString())
            for (const listener of listeners) listener()
          }),
        ],
      }),
    })
    viewRef.current = view
    spellRef.current = spellCompartment
    findTargetRef.current = buildFindTarget(view, (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    })
    return () => {
      view.destroy()
      viewRef.current = null
      spellRef.current = null
      findTargetRef.current = null
    }
    // the buffer is seeded once (through initialRef, so a value that arrived
    // during mount is not lost); later external replacements go through setDoc
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  useEffect(() => {
    const view = viewRef.current
    const compartment = spellRef.current
    if (!view || !compartment) return
    view.dispatch({
      effects: compartment.reconfigure(
        EditorView.contentAttributes.of({ spellcheck: String(spellcheck) }),
      ),
    })
  }, [spellcheck])

  useImperativeHandle(ref, () => ({
    setDoc(text) {
      const view = viewRef.current
      if (!view || view.state.doc.toString() === text) return
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        // not reported as an edit, and not undoable: a disk reload must not
        // leave Cmd+Z a path back to the pre-reload bytes (a save after that
        // would resurrect them)
        annotations: [Loaded.of(true), Transaction.addToHistory.of(false)],
      })
    },
    focus: () => viewRef.current?.focus(),
    undo: () => (viewRef.current ? undo(viewRef.current) : false),
    redo: () => (viewRef.current ? redo(viewRef.current) : false),
    canUndo: () => (viewRef.current ? undoDepth(viewRef.current.state) > 0 : false),
    canRedo: () => (viewRef.current ? redoDepth(viewRef.current.state) > 0 : false),
    findTarget: () => findTargetRef.current,
    format: () => {
      // only the json grammar has a formatting semantics; plain text is the
      // user's bytes and stays untouched
      const view = viewRef.current
      if (!view || modeRef.current !== 'json') return { ok: false, error: 'not-json' }
      const result = formatJsonSource(view.state.doc.toString())
      if (!result.ok) return { ok: false, error: result.error }
      if (!result.unchanged) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: result.text },
          // a format is a user edit: undoable and dirty like typed text
          userEvent: 'input.format',
        })
      }
      return { ok: true, unchanged: result.unchanged }
    },
  }))

  return <div ref={hostRef} className={className} />
})
