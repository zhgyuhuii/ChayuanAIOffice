import type { XMindSheet } from '@chaoffice/chamind-core'
import { fullLayoutToSvg } from './svg-export'

/** 正版归档里的缩略图成员（访达预览 / 正版的最近文件列表读它） */
export const THUMBNAIL_MEMBER = 'Thumbnails/thumbnail.png'
/** 长边上限：正版按导图实际尺寸出图（实测 2095×1300）；预览用不着更大，封顶免得大图拖慢保存 */
export const THUMBNAIL_MAX_SIDE = 1280
/** 光栅化等待上限：缩略图是附属品，不能让保存卡在一张出不来的图上 */
const RASTER_TIMEOUT_MS = 5000

/** 缩略图像素尺寸：等比、长边不超过 maxSide、不放大 */
export function thumbnailSize(width: number, height: number, maxSide = THUMBNAIL_MAX_SIDE): { w: number; h: number } | null {
  if (!(width > 0) || !(height > 0) || !Number.isFinite(width) || !Number.isFinite(height)) return null
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) }
}

/** 从导出的 SVG 头上取 intrinsic 尺寸（layoutToSvg 写的是 width / height / viewBox 三件套） */
function svgIntrinsicSize(svg: string): { width: number; height: number } | null {
  const head = /<svg\b[^>]*>/.exec(svg)?.[0]
  if (!head) return null
  const num = (key: string): number => Number(new RegExp(`\\s${key}="([\\d.]+)"`).exec(head)?.[1])
  return { width: num('width'), height: num('height') }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const timer = setTimeout(() => { img.src = ''; reject(new Error('thumbnail raster timeout')) }, RASTER_TIMEOUT_MS)
    img.onload = () => { clearTimeout(timer); resolve(img) }
    img.onerror = () => { clearTimeout(timer); reject(new Error('thumbnail raster failed')) }
    img.src = url
  })
}

/**
 * 把一张表渲染成 PNG 缩略图（1205/7.md 归档层条目：保存时生成 Thumbnails/thumbnail.png）。
 * 取图与 SVG 导出同源（fullLayoutToSvg：纯 path / text，无 foreignObject、无外部资源），经 <img> 光栅化到 canvas。
 * 任何一步失败都返回 null——调用方照常保存，只是沿用归档里原有的缩略图。
 */
export async function renderSheetThumbnail(sheet: XMindSheet, maxSide = THUMBNAIL_MAX_SIDE): Promise<Uint8Array | null> {
  try {
    if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') return null
    const svg = fullLayoutToSvg(sheet)
    const intrinsic = svgIntrinsicSize(svg)
    if (!intrinsic) return null
    const size = thumbnailSize(intrinsic.width, intrinsic.height, maxSide)
    if (!size) return null
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    try {
      const img = await loadImage(url)
      const canvas = document.createElement('canvas')
      canvas.width = size.w
      canvas.height = size.h
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      ctx.drawImage(img, 0, 0, size.w, size.h)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      return blob ? new Uint8Array(await blob.arrayBuffer()) : null
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    return null
  }
}
