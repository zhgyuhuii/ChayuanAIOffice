/**
 * chaMind · image byte probe
 *
 * 读图片头拿原始像素尺寸与 MIME（PNG / JPEG / GIF / BMP / WebP / SVG）。
 * 不依赖 DOM：节点度量、缩略图、导出都可能在画布解码之前就要知道宽高。
 */

export interface ImageProbe {
  width: number
  height: number
  mime: string
}

export function probeImageSize(bytes: Uint8Array): ImageProbe | null {
  if (bytes.length < 8) return null
  const u8 = bytes
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  const ascii = (at: number, len: number): string => {
    let out = ''
    for (let i = at; i < at + len && i < u8.length; i++) out += String.fromCharCode(u8[i]!)
    return out
  }

  // PNG：8 字节签名 + IHDR（长度 4 + 类型 4 + 宽 4 + 高 4）
  if (u8[0] === 0x89 && ascii(1, 3) === 'PNG') {
    if (u8.length < 24) return null
    return { width: dv.getUint32(16), height: dv.getUint32(20), mime: 'image/png' }
  }

  // GIF87a / GIF89a：逻辑屏幕描述符里的 16 位小端宽高
  if (ascii(0, 3) === 'GIF') {
    if (u8.length < 10) return null
    return { width: dv.getUint16(6, true), height: dv.getUint16(8, true), mime: 'image/gif' }
  }

  // BMP：INFOHEADER（≥40 字节）宽高是 32 位有符号（高度可为负 = 自下而上）；COREHEADER 是 16 位
  if (u8[0] === 0x42 && u8[1] === 0x4d) {
    if (u8.length < 26) return null
    if (dv.getUint32(14, true) >= 40) {
      return { width: Math.abs(dv.getInt32(18, true)), height: Math.abs(dv.getInt32(22, true)), mime: 'image/bmp' }
    }
    if (u8.length >= 22) return { width: dv.getUint16(18, true), height: dv.getUint16(20, true), mime: 'image/bmp' }
    return null
  }

  // WebP：RIFF....WEBP + 子块（VP8 有损 / VP8L 无损 / VP8X 扩展）
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    if (u8.length < 12) return null
    const chunk = ascii(12, 4)
    // 无损帧：3 字节帧标签 + 3 字节起始码，然后是 14 位宽、14 位高
    if (chunk === 'VP8 ') {
      if (u8.length < 30) return null
      return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff, mime: 'image/webp' }
    }
    // VP8L：签名 1 字节，然后 14 位「宽 − 1」、14 位「高 − 1」
    if (chunk === 'VP8L') {
      if (u8.length < 25) return null
      const bits = dv.getUint32(21, true)
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, mime: 'image/webp' }
    }
    // VP8X：标志 4 字节，然后 24 位「画布宽 − 1」、24 位「画布高 − 1」
    if (chunk === 'VP8X') {
      if (u8.length < 30) return null
      const width = 1 + (u8[24]! | (u8[25]! << 8) | (u8[26]! << 16))
      const height = 1 + (u8[27]! | (u8[28]! << 8) | (u8[29]! << 16))
      return { width, height, mime: 'image/webp' }
    }
    return null
  }

  // JPEG：扫段标记找 SOF（高度在前、宽度在后）
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    let i = 2
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) {
        i += 1
        continue
      }
      const marker = u8[i + 1]!
      // 填充字节 / 不带长度段的独立标记（TEM、RSTn）
      if (marker === 0xff || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2
        continue
      }
      if (i + 3 >= u8.length) break
      const size = dv.getUint16(i + 2)
      // SOF0–SOF15，除掉 DHT(C4) / JPG(C8) / DAC(CC)
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7), mime: 'image/jpeg' }
      }
      i += 2 + size
    }
    return null
  }

  // SVG：取 <svg> 起始标签上的 width / height，缺一边用 viewBox 补
  const head = ascii(0, Math.min(u8.length, 4096)).trimStart()
  if (head.startsWith('<') && /<svg[\s>]/i.test(head)) {
    // 起始标签从 <svg 起（前面可能有 <?xml …?> 声明，第一个 > 不是它的）
    const at = head.search(/<svg[\s>]/i)
    const open = head.slice(at, head.indexOf('>', at) + 1)
    const num = (attr: string): number | null => {
      const m = new RegExp(`\\s${attr}\\s*=\\s*["']\\s*([\\d.]+)`, 'i').exec(open)
      return m ? Number.parseFloat(m[1]!) : null
    }
    let width = num('width')
    let height = num('height')
    const vb = /viewBox\s*=\s*["']\s*[\d.-]+[,\s]+[\d.-]+[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(open)
    if (vb) {
      if (width === null) width = Number.parseFloat(vb[1]!)
      if (height === null) height = Number.parseFloat(vb[2]!)
    }
    if (width !== null && height !== null && width > 0 && height > 0) {
      return { width: Math.round(width), height: Math.round(height), mime: 'image/svg+xml' }
    }
    return null
  }
  return null
}

/** 图片字节 → data URL（节点图片在画布 / 导出里统一走 data URL） */
export function imageBytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return `data:${mime};base64,${btoa(binary)}`
}
