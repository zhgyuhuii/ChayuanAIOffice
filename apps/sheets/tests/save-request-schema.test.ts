/**
 * The main process parses every save through workbookSaveRequestSchema, so its
 * "at least one edit" refine must exempt explicit Save As — a clean workbook
 * saved to a new path is a valid request with nothing to apply.
 */
import { describe, expect, it } from 'vitest'
import { workbookSaveRequestSchema } from '../src/shared/desktop-api'
import { MAX_SAVE_STRUCTURAL_OPS } from '../src/shared/ipc-channels'

function emptyRequest(mode: 'save' | 'save-as') {
  return {
    sessionId: '5d4f6f7a-1c2b-4e3d-9a8f-0b1c2d3e4f5a',
    mode,
    edits: [],
    structuralOps: [],
    chartEdits: [],
    visualEdits: [],
    visualAdditions: [],
    tableAdditions: [],
    pivotAdditions: [],
    sheetOps: [],
    sheetOrder: [],
    filterStates: [],
    hyperlinkEdits: [],
    cfStates: [],
    dvStates: [],
    pageSetupStates: [],
    noteStates: [],
    formulaValues: [],
    pivotCacheRefreshPaths: [],
    pivotRefreshUpdates: [],
    sheetProtections: [],
    sparklineAdditions: [],
    definedNamesState: null,
  }
}

describe('workbookSaveRequestSchema', () => {
  it('accepts an empty save-as request', () => {
    expect(() => workbookSaveRequestSchema.parse(emptyRequest('save-as'))).not.toThrow()
  })

  it('still rejects an empty ordinary save', () => {
    expect(() => workbookSaveRequestSchema.parse(emptyRequest('save'))).toThrow(/at least one edit/)
  })

  it('accepts a save that only clears pictures in cells, however many', () => {
    const cellImageRemovals = Array.from({ length: 2_000 }, (_, index) => ({
      sheetId: `sheet-${Math.floor(index / 500)}`,
      row: index % 500,
      column: 0,
    }))
    expect(() =>
      workbookSaveRequestSchema.parse({ ...emptyRequest('save'), cellImageRemovals }),
    ).not.toThrow()
  })

  it('accepts a save whose edits arrive via a chunked transfer', () => {
    const request = {
      ...emptyRequest('save'),
      editsTransferId: '0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f',
    }
    expect(() => workbookSaveRequestSchema.parse(request)).not.toThrow()
  })

  it('accepts large structural batches beyond the old 1,000-op ceiling', () => {
    const structuralOps = Array.from({ length: 1_100 }, () => ({
      sheetId: 's1',
      kind: 'insert-rows' as const,
      index: 0,
      count: 1,
    }))
    expect(() =>
      workbookSaveRequestSchema.parse({ ...emptyRequest('save'), structuralOps }),
    ).not.toThrow()
  })

  it('caps visual additions at 50, matching the preload validator', () => {
    // the preload hand-rolled cap mirrors this number exactly (r50 review):
    // a looser preload gate would let 51-100 through and fail in the main
    // process with a second, differently-worded error
    const anchor = {
      fromRow: 0,
      fromColumn: 0,
      fromRowOffset: 0,
      fromColumnOffset: 0,
      toRow: 1,
      toColumn: 1,
      toRowOffset: 0,
      toColumnOffset: 0,
    }
    const addition = {
      sheetId: 's1',
      anchor,
      chart: {
        chartType: 'column' as const,
        title: 't',
        series: [{ name: 's', categories: ['a'], values: [1] }],
      },
    }
    expect(() =>
      workbookSaveRequestSchema.parse({
        ...emptyRequest('save'),
        visualAdditions: Array.from({ length: 50 }, () => addition),
      }),
    ).not.toThrow()
    expect(() =>
      workbookSaveRequestSchema.parse({
        ...emptyRequest('save'),
        visualAdditions: Array.from({ length: 51 }, () => addition),
      }),
    ).toThrow()
  })

  it('still caps structural batches at MAX_SAVE_STRUCTURAL_OPS', () => {
    const structuralOps = Array.from({ length: MAX_SAVE_STRUCTURAL_OPS + 1 }, () => ({
      sheetId: 's1',
      kind: 'insert-rows' as const,
      index: 0,
      count: 1,
    }))
    expect(() =>
      workbookSaveRequestSchema.parse({ ...emptyRequest('save'), structuralOps }),
    ).toThrow()
  })
})
