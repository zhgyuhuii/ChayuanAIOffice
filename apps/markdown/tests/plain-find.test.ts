import { describe, expect, it, vi } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { collectMatches, findHighlight } from '../src/renderer/source/plain-find'
import { buildFindTarget } from '../src/renderer/source/plain-find'

const opts = { matchCase: false, wholeWord: false }

describe('collectMatches', () => {
  it('honors matchCase and wholeWord', () => {
    const doc = EditorState.create({ doc: 'Cat cats CAT' }).doc
    expect(collectMatches(doc, 'cat', opts)).toHaveLength(3)
    expect(collectMatches(doc, 'cat', { matchCase: false, wholeWord: true })).toHaveLength(2)
    expect(collectMatches(doc, 'CAT', { matchCase: true, wholeWord: false })).toHaveLength(1)
    expect(collectMatches(doc, '', opts)).toEqual([])
  })
})

describe('buildFindTarget', () => {
  function setup(text: string) {
    const changed = new Set<() => void>()
    const onChange = vi.fn()
    const view = new EditorView({
      state: EditorState.create({ doc: text, extensions: [findHighlight] }),
      parent: document.body,
      dispatchTransactions: (trs, v) => {
        v.update(trs)
        if (trs.some((tr) => tr.docChanged)) {
          onChange(v.state.doc.toString())
          for (const l of changed) l()
        }
      },
    })
    const target = buildFindTarget(view, (l) => {
      changed.add(l)
      return () => changed.delete(l)
    })
    return { view, target, onChange }
  }

  it('paints hits, replaces one, then all, through regular transactions', () => {
    const { view, target, onChange } = setup('alpha bravo charlie\nbravo delta\nbravo echo')
    expect(target.search('bravo', opts, 0)).toBe(3)
    let hits = 0
    view.state.field(findHighlight).between(0, view.state.doc.length, () => {
      hits++
    })
    expect(hits).toBe(3)

    target.activate(1)
    target.replaceOne(1, 'BRAVO')
    // index 1 is the second hit: the line-2 bravo — line 1 stays untouched
    expect(view.state.doc.toString()).toBe('alpha bravo charlie\nBRAVO delta\nbravo echo')
    expect(onChange).toHaveBeenCalledTimes(1)

    // case-insensitive: the fresh BRAVO also matches 'bravo'
    expect(target.search('bravo', opts, 0)).toBe(3)
    target.replaceAll('x')
    expect(view.state.doc.toString()).toBe('alpha x charlie\nx delta\nx echo')
    expect(target.search('bravo', opts, 0)).toBe(0)
    view.destroy()
  })

  it('replaces after an external edit moved the matches (rescan before indexing)', () => {
    const { view, target } = setup('one two\nthree two\ntwo four')
    expect(target.search('two', opts, 0)).toBe(3)
    target.activate(2)
    target.replaceOne(2, 'TWO')
    expect(view.state.doc.toString()).toBe('one two\nthree two\nTWO four')
    view.destroy()
  })

  it('clear drops every highlight', () => {
    const { view, target } = setup('pick pick')
    target.search('pick', opts, 0)
    target.clear()
    let hits = 0
    view.state.field(findHighlight).between(0, view.state.doc.length, () => {
      hits++
    })
    expect(hits).toBe(0)
    view.destroy()
  })

  it('notifies doc changes once per edit and stops after unsubscribe', () => {
    const { view, target } = setup('abc')
    const listener = vi.fn()
    const off = target.onDocChanged(listener)
    target.search('abc', opts, 0)
    target.activate(0)
    expect(listener).not.toHaveBeenCalled()
    view.dispatch({ changes: { from: 0, insert: 'z' } })
    expect(listener).toHaveBeenCalledTimes(1)
    off()
    view.dispatch({ changes: { from: 0, insert: 'z' } })
    expect(listener).toHaveBeenCalledTimes(1)
    view.destroy()
  })
})
