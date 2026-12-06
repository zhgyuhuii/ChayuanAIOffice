// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStandardSheet } from '../src/renderer/chamind/theme'
import { THUMBNAIL_MAX_SIDE, THUMBNAIL_MEMBER, renderSheetThumbnail, thumbnailSize } from '../src/renderer/chamind/thumbnail'

/** 保存时生成缩略图（1205/7.md 归档层条目）。jsdom 没有光栅化能力：这里把 <img> / canvas 换成桩，验证的是管线与尺寸口径；真出图在真机上验 */
const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13])

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('thumbnailSize', () => {
  it('不放大、等比、长边封顶', () => {
    expect(thumbnailSize(800, 400)).toEqual({ w: 800, h: 400 })
    expect(thumbnailSize(4000, 2000)).toEqual({ w: THUMBNAIL_MAX_SIDE, h: 640 })
    expect(thumbnailSize(900, 2700)).toEqual({ w: 427, h: THUMBNAIL_MAX_SIDE })
    expect(thumbnailSize(3000, 3000, 600)).toEqual({ w: 600, h: 600 })
  })
  it('非法尺寸不出图', () => {
    expect(thumbnailSize(0, 100)).toBeNull()
    expect(thumbnailSize(100, Number.NaN)).toBeNull()
    expect(thumbnailSize(Number.POSITIVE_INFINITY, 10)).toBeNull()
  })
})

/** 光栅化桩：<img> 异步 onload；canvas 记下尺寸并交出 PNG 字节。loadFails=true 模拟图出不来 */
function stubRasterizer(loadFails = false): { canvases: Array<{ w: number; h: number }>; drawn: unknown[][] } {
  const canvases: Array<{ w: number; h: number }> = []
  const drawn: unknown[][] = []
  class FakeImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    private srcValue = ''
    set src(v: string) {
      this.srcValue = v
      setTimeout(() => (loadFails ? this.onerror?.() : this.onload?.()), 0)
    }
    get src(): string {
      return this.srcValue
    }
  }
  vi.stubGlobal('Image', FakeImage)
  vi.stubGlobal('URL', Object.assign(class {}, { createObjectURL: vi.fn(() => 'blob:thumb'), revokeObjectURL: vi.fn() }))
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>
  // 同一个 getContext 也服务 theme.ts 的文字测量（font / measureText）：给个够用的假上下文，免得测量抛错把出图带倒
  proto.getContext = function (this: HTMLCanvasElement) {
    return {
      font: '',
      measureText: (t: string) => ({ width: t.length * 9, fontBoundingBoxAscent: 10, fontBoundingBoxDescent: 3 }),
      drawImage: (...args: unknown[]) => { drawn.push(args) },
    }
  }
  proto.toBlob = function (this: HTMLCanvasElement, cb: (b: Blob | null) => void) {
    canvases.push({ w: this.width, h: this.height })
    cb(new Blob([PNG_BYTES]))
  }
  return { canvases, drawn }
}

describe('renderSheetThumbnail', () => {
  it('按 SVG 导出的固有尺寸等比光栅化，交回 PNG 字节，并释放临时 URL', async () => {
    const { canvases, drawn } = stubRasterizer()
    const png = await renderSheetThumbnail(createStandardSheet())
    expect(png).toEqual(PNG_BYTES)
    expect(canvases).toHaveLength(1)
    expect(canvases[0]!.w).toBeGreaterThan(100)
    expect(canvases[0]!.h).toBeGreaterThan(60)
    expect(drawn[0]![0]).toBeInstanceOf(Image)
    expect(drawn[0]!.slice(1)).toEqual([0, 0, canvases[0]!.w, canvases[0]!.h])
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:thumb')
  })

  it('长边超过上限时等比缩小到上限', async () => {
    const { canvases } = stubRasterizer()
    await renderSheetThumbnail(createStandardSheet(), 300)
    expect(Math.max(canvases[0]!.w, canvases[0]!.h)).toBe(300)
  })

  it('图出不来 / 环境没有相关能力：返回 null，不抛', async () => {
    stubRasterizer(true)
    expect(await renderSheetThumbnail(createStandardSheet())).toBeNull()
    vi.unstubAllGlobals()
    vi.stubGlobal('URL', Object.assign(class {}, { createObjectURL: undefined, revokeObjectURL: undefined }))
    expect(await renderSheetThumbnail(createStandardSheet())).toBeNull()
  })

  it('成员名与正版归档一致', () => {
    expect(THUMBNAIL_MEMBER).toBe('Thumbnails/thumbnail.png')
  })
})
