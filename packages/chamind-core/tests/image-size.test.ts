import { describe, expect, it } from 'vitest'
import { imageBytesToDataUrl, probeImageSize } from '../src/image/size'

const fromBase64 = (b64: string): Uint8Array => {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/** 1×1 透明 PNG */
const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/** 32×20 JPEG：SOI + APP0(JFIF) + DQT + SOF0 + EOI（最小可解析头，无扫描数据） */
function jpegHeader(width: number, height: number): Uint8Array {
  const bytes = [0xff, 0xd8]
  // APP0 JFIF：长度 16
  bytes.push(0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00)
  // SOF0：长度 17，精度 8，高，宽，3 分量
  bytes.push(0xff, 0xc0, 0x00, 0x11, 0x08, (height >> 8) & 0xff, height & 0xff, (width >> 8) & 0xff, width & 0xff, 0x03)
  for (let i = 0; i < 9; i++) bytes.push(0x00)
  bytes.push(0xff, 0xd9)
  return Uint8Array.from(bytes)
}

describe('probeImageSize', () => {
  it('reads PNG IHDR', () => {
    expect(probeImageSize(fromBase64(PNG_1X1))).toEqual({ width: 1, height: 1, mime: 'image/png' })
  })

  it('scans JPEG segments to SOF (height first, width second)', () => {
    expect(probeImageSize(jpegHeader(320, 200))).toEqual({ width: 320, height: 200, mime: 'image/jpeg' })
    expect(probeImageSize(jpegHeader(4096, 2160))).toEqual({ width: 4096, height: 2160, mime: 'image/jpeg' })
  })

  it('reads GIF / BMP headers', () => {
    const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x2c, 0x01, 0x10, 0x00])
    expect(probeImageSize(gif)).toEqual({ width: 300, height: 16, mime: 'image/gif' })
    // INFOHEADER 40 字节：宽 −4（负数取绝对值）、高 7
    const bmp = new Uint8Array(26)
    bmp.set([0x42, 0x4d], 0)
    new DataView(bmp.buffer).setUint32(14, 40, true)
    new DataView(bmp.buffer).setInt32(18, -4, true)
    new DataView(bmp.buffer).setInt32(22, 7, true)
    expect(probeImageSize(bmp)).toEqual({ width: 4, height: 7, mime: 'image/bmp' })
  })

  it('reads the three WebP flavours', () => {
    const riff = (chunk: string, body: number[]): Uint8Array => {
      const codes = (text: string): number[] => text.split('').map((c) => c.charCodeAt(0))
      return Uint8Array.from([...codes('RIFF'), 0, 0, 0, 0, ...codes('WEBP'), ...codes(chunk), ...body])
    }
    // VP8 有损：块长 4 + 帧标签 3 + 起始码 3 + 14 位宽、14 位高
    const vp8 = riff('VP8 ', [0, 0, 0, 0, 0x00, 0x00, 0x00, 0x9d, 0x01, 0x2a, 0x40, 0x01, 0xf0, 0x00])
    expect(probeImageSize(vp8)).toEqual({ width: 320, height: 240, mime: 'image/webp' })
    // VP8L：块长 4 + 签名 1 + (宽−1) 14 位 + (高−1) 14 位
    const bits = 319 | (239 << 14)
    const vp8l = riff('VP8L', [0, 0, 0, 0, 0x2f, bits & 0xff, (bits >>> 8) & 0xff, (bits >>> 16) & 0xff, (bits >>> 24) & 0xff])
    expect(probeImageSize(vp8l)).toEqual({ width: 320, height: 240, mime: 'image/webp' })
    // VP8X：块长 4 + 标志 4 + 24 位宽−1 + 24 位高−1
    const vp8x = riff('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0x3f, 0x01, 0x00, 0xef, 0x00, 0x00])
    expect(probeImageSize(vp8x)).toEqual({ width: 320, height: 240, mime: 'image/webp' })
  })

  it('reads SVG width/height and falls back to viewBox', () => {
    const svg = (open: string): Uint8Array => new TextEncoder().encode(`<?xml version="1.0"?>\n${open}<rect/></svg>`)
    expect(probeImageSize(svg('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80">'))).toEqual({ width: 120, height: 80, mime: 'image/svg+xml' })
    expect(probeImageSize(svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48.5">'))).toEqual({ width: 64, height: 49, mime: 'image/svg+xml' })
  })

  it('returns null for unknown / truncated data', () => {
    expect(probeImageSize(new Uint8Array([1, 2, 3]))).toBeNull()
    expect(probeImageSize(new Uint8Array(0))).toBeNull()
    expect(probeImageSize(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBeNull()
    // JPEG 但没有 SOF
    expect(probeImageSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))).toBeNull()
  })
})

describe('imageBytesToDataUrl', () => {
  it('encodes bytes with the mime type', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255])
    // 00 01 02 | fa fb fc | fd fe ff → AAEC | +vv8 | /f7/（核心包不带 node 类型，期望值写字面量）
    expect(imageBytesToDataUrl(bytes, 'image/png')).toBe('data:image/png;base64,AAEC+vv8/f7/')
  })

  it('handles payloads larger than one chunk', () => {
    const bytes = new Uint8Array(0x9000).fill(65)
    const url = imageBytesToDataUrl(bytes, 'image/gif')
    expect(url.startsWith('data:image/gif;base64,')).toBe(true)
    expect(atob(url.slice('data:image/gif;base64,'.length)).length).toBe(bytes.length)
  })
})
