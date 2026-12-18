import { describe, expect, it } from 'vitest'
// type-only import：不触发模块求值，平台钉定（见下）仍然生效
import type { RibbonCommandContext } from '../src/renderer/ribbon-actions'

// adapted：平台钉定——Node 24 的全局 navigator.platform 在 mac 上是 MacIntel，
// zoom-range 的 SHEET_ZOOM_BASE（#3071：mac 100% 画在 0.75）会在模块加载时读它，
// 把 fit 百分比从 200 抬到 267；上游 CI 在 Linux 无此问题。先钉平台再动态加载，
// 断言的是几何与「先缩放后滚动」的时序本身
Object.defineProperty(Navigator.prototype, 'platform', { value: 'Win32', configurable: true })

const { handleRibbonCommand } = await import('../src/renderer/ribbon-actions')

function makeHarness() {
  const calls: string[] = []
  const selection = { startRow: 0, endRow: 9, startColumn: 0, endColumn: 4 }
  const worksheet = { getSheetId: () => 's1' }
  const workbook = {
    getId: () => 'wb',
    getActiveSheet: () => worksheet,
    getActiveRange: () => ({ getRange: () => selection }),
  }
  const skeleton = {
    rowHeightAccumulation: Array.from({ length: 100 }, (_, index) => (index + 1) * 20),
    columnWidthAccumulation: Array.from({ length: 20 }, (_, index) => (index + 1) * 80),
    rowHeaderWidthAndMarginLeft: 46,
    columnHeaderHeightAndMarginTop: 24,
  }
  const render = {
    engine: { width: 846, height: 424 },
    with: () => ({ getCurrentSkeleton: () => skeleton }),
  }
  const univerAPI = {
    getActiveWorkbook: () => workbook,
    executeCommand: async (id: string) => {
      calls.push(id)
      return true
    },
  }
  const ctx = {
    univerRef: {
      current: {
        univerAPI,
        univer: { __getInjector: () => ({ get: () => ({ getRenderById: () => render }) }) },
      },
    },
    setMessage: () => {},
    applyZoom: async (percent: number) => {
      calls.push(`zoom ${percent}`)
    },
  } as unknown as RibbonCommandContext
  return { ctx, calls }
}

describe('zoom-to-selection ordering', () => {
  it('scrolls only after the zoom has landed', async () => {
    const { ctx, calls } = makeHarness()
    handleRibbonCommand(ctx, 'zoom-to-selection')
    // Synchronously only the zoom is dispatched; scrolling at the old ratio
    // clamps short near the grid edge.
    expect(calls).toEqual(['zoom 200'])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls).toEqual(['zoom 200', 'sheet.command.scroll-to-cell'])
  })
})
