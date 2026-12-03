/**
 * chaMind · pure vector SVG export
 *
 * Renders the layout result into a standalone SVG with native primitives only
 * (no <foreignObject>) so it can embed into docs/PDF with fonts intact.
 */

import type { LaidNode, LayoutResult } from '../layout/engine'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function polylineToPath(points: Array<{ x: number; y: number }>, smooth = false): string {
  if (points.length < 2) return ''
  if (!smooth) return `M ${points.map((p) => `${r(p.x)} ${r(p.y)}`).join(' L ')}`
  // smooth cubic through the point list (cubic bezier per segment, simple tangents)
  let d = `M ${r(points[0]!.x)} ${r(points[0]!.y)}`
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1]!
    const p1 = points[i]!
    const mx = (p0.x + p1.x) / 2
    d += ` C ${r(mx)} ${r(p0.y)}, ${r(mx)} ${r(p1.y)}, ${r(p1.x)} ${r(p1.y)}`
  }
  return d
}

const r = (n: number): number => Math.round(n * 100) / 100

function nodeFontSize(node: LaidNode): number {
  if (node.isRoot) return 18
  if (node.level === 1) return 14
  return 13
}

function nodeFontWeight(node: LaidNode): number {
  if (node.isRoot) return 600
  if (node.level === 1) return 500
  return 400
}

export function layoutToSvg(result: LayoutResult, title = ''): string {
  const { extent } = result
  const pad = 24
  const w = extent.maxX - extent.minX + pad * 2
  const h = extent.maxY - extent.minY + pad * 2
  const ox = -extent.minX + pad
  const oy = -extent.minY + pad
  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r(w)}" height="${r(h)}" viewBox="0 0 ${r(w)} ${r(h)}">`,
  )
  parts.push(`<title>${esc(title)}</title>`)
  parts.push(`<g transform="translate(${r(ox)} ${r(oy)})">`)

  // boundaries first (below everything)
  for (const b of result.boundaries) {
    parts.push(
      `<rect x="${r(b.x)}" y="${r(b.y)}" width="${r(b.w)}" height="${r(b.h)}" rx="10" fill="none" stroke="${b.color}" stroke-width="1.2" stroke-dasharray="5 4"/>`,
    )
    if (b.title) {
      parts.push(
        `<text x="${r(b.x + 10)}" y="${r(b.y + 14)}" font-size="11" fill="${b.color}">${esc(b.title)}</text>`,
      )
    }
  }

  // summary braces
  for (const s of result.summaries) {
    const pts = s.bracePoints
    if (pts.length >= 5) {
      const [p0, p1, pm, p3, p4] = pts
      parts.push(
        `<path d="M ${r(p0!.x)} ${r(p0!.y)} Q ${r(p1!.x)} ${r(p1!.y)} ${r((p1!.x + pm!.x) / 2)} ${r((p1!.y + pm!.y) / 2)} Q ${r(p1!.x)} ${r(pm!.y)} ${r(pm!.x)} ${r(pm!.y)} Q ${r(p3!.x)} ${r(pm!.y)} ${r((p3!.x + pm!.x) / 2)} ${r((p3!.y + pm!.y) / 2)} Q ${r(p3!.x)} ${r(p3!.y)} ${r(p4!.x)} ${r(p4!.y)}" fill="none" stroke="${s.color}" stroke-width="1.6"/>`,
      )
    }
  }

  // frames (fishbone spine / timeline axis)
  for (const f of result.frames) {
    const d = polylineToPath(f.points)
    parts.push(`<path d="${d}" fill="none" stroke="${f.color}" stroke-width="2.5"/>`)
  }

  // edges
  for (const e of result.edges) {
    const d = e.kind === 'curve' ? polylineToPath(e.points, true) : polylineToPath(e.points)
    parts.push(`<path d="${d}" fill="none" stroke="${e.color}" stroke-width="${e.width}"/>`)
  }

  // nodes
  for (const n of result.nodes) {
    const x = n.x - n.w / 2
    const y = n.y - n.h / 2
    const fs = nodeFontSize(n)
    const fw = nodeFontWeight(n)
    const baseline = y + n.h / 2 + fs * 0.35
    if (n.isRoot || n.level === 1 || n.isSummary) {
      parts.push(
        `<rect x="${r(x)}" y="${r(y)}" width="${r(n.w)}" height="${r(n.h)}" rx="${n.isRoot ? 10 : 7}" fill="${n.color}"/>`,
      )
      parts.push(
        `<text x="${r(n.x)}" y="${r(baseline)}" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="${fs}" font-weight="${fw}" fill="#FFFFFF">${esc(n.topic.title)}</text>`,
      )
    } else {
      // underline style for deeper topics
      parts.push(
        `<text x="${r(n.x)}" y="${r(baseline)}" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="${fs}" font-weight="${fw}" fill="#333A47">${esc(n.topic.title)}</text>`,
      )
      parts.push(
        `<line x1="${r(x)}" y1="${r(y + n.h - 2)}" x2="${r(x + n.w)}" y2="${r(y + n.h - 2)}" stroke="${n.color}" stroke-width="2"/>`,
      )
    }
    if (n.folded && n.hiddenCount > 0) {
      const cx = n.x + (n.side === -1 ? -n.w / 2 : n.w / 2)
      parts.push(
        `<circle cx="${r(cx)}" cy="${r(n.y)}" r="9" fill="#FFFFFF" stroke="${n.color}" stroke-width="1.2"/>`,
      )
      parts.push(
        `<text x="${r(cx)}" y="${r(n.y + 3.5)}" text-anchor="middle" font-size="10" fill="${n.color}">${n.hiddenCount}</text>`,
      )
    }
  }

  parts.push('</g>')
  parts.push('</svg>')
  return parts.join('\n')
}
