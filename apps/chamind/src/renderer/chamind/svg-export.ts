// src/renderer/chamind/svg-export.ts
// 纯净矢量 SVG 序列化器：消费 computeSheetLayout（9 结构引擎）——
// 原生 path/rect/text/circle，零 <foreignObject>，嵌入 docs/PDF 字体不丢。

import {
  computeSheetLayout,
  getRelControls,
  relGeometry,
  relMidpoint,
  resolveEdgeEndpoints,
  pointOnRel,
  type RelGeometry,
  type SheetLayoutResult,
  type PositionedTopic,
} from './chamind-layout'
import {
  computeNumberingMap,
  computeTopicContentLayout,
  computeTopicMetrics,
  findStickerDef,
  formulaOf,
  FONT_FAMILY,
  getSheetConfig,
  getTopicExtras,
  middleLineBaselineOffset,
  resolveImageSource,
  resolveTodoView,
  resolveTopicVisual,
  markerRenderDef,
  resolveBranchLineStyle,
  resolveCalloutVisual,
  standardThemeOf,
} from './theme'
import { resolveStandardDecoration, resolveStandardRelationship, type StandardRelStyle } from '@chaoffice/chamind-core'
import {
  BOUNDARY_RING_DASH,
  BOUNDARY_RING_WIDTH,
  BRACE_LINE_WIDTH,
  DECO_COLOR,
  REL_COLOR,
  REL_LABEL_BG,
  boundaryPillRect,
  type RelCurveInput,
  buildBoundaryOutlinePath,
  buildShapePath,
  buildTopicEdgePath,
  pieSectorPath,
  relArrowHeadPath,
  relArrowIsFilled,
  relCurvePath,
  relLabelBox,
  IMAGE_FRAME,
} from './chamind-elements'
import type { XMindSheet } from '@chaoffice/chamind-core'

/** 标准主题联系线标签的淡底：主题色 10% 叠白（画布侧 hexWithAlpha 同观感） */
function mixHexSvg(color: string): string {
  const c = color.replace('#', '')
  if (c.length !== 6) return color
  const ch = (i: number): number => parseInt(c.slice(i, i + 2), 16)
  const mix = (v: number): string => Math.round(v * 0.1 + 255 * 0.9).toString(16).padStart(2, '0').toUpperCase()
  return `#${mix(ch(0))}${mix(ch(2))}${mix(ch(4))}`
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const r = (n: number): number => Math.round(n * 100) / 100

/** 与画布测量同一套字体栈（属性值里双引号换成单引号）。
 *  1205/2.md：此前写死 PingFang——数字 / 字母比测量用的系统字体宽，「2026 年度 OKR」这类标题在导出和缩略图里溢出节点框 */
const SVG_FONT = FONT_FAMILY.replace(/"/g, "'")

export interface LayoutSvgOptions {
  /** 紧边距（缩略图用）：节点外留白 4px、总内边距 6px；默认导出留白 30~40px / 32px */
  tight?: boolean
}

export function fullLayoutToSvg(sheet: XMindSheet, opts: LayoutSvgOptions = {}): string {
  const cfg = getSheetConfig(sheet)
  // 编号表整图算一次（原先在 measure 回调里每个节点重算一遍，O(n²)）
  const numbering = computeNumberingMap(sheet.rootTopic)
  const layout = computeSheetLayout(sheet, (topic, level) => {
    const m = computeTopicMetrics(topic, level, sheet, numbering)
    return { w: m.w, h: m.h }
  })
  const title = sheet.title
  return layoutToSvg(layout, sheet, cfg, title, opts)
}

function layoutToSvg(
  layout: SheetLayoutResult,
  sheet: XMindSheet,
  cfg: ReturnType<typeof getSheetConfig>,
  title: string,
  opts: LayoutSvgOptions = {},
): string {
  const bg = cfg.canvasBg
  const numbering = computeNumberingMap(sheet.rootTopic)
  // 标准主题：外框 / 概要括号 / 联系线取 theme 块角色样式（与画布 buildGraphData 同一套解算）
  const stdDecor = (() => {
    const std = standardThemeOf(sheet)
    return std
      ? {
          boundary: resolveStandardDecoration(std, 'boundary'),
          summary: resolveStandardDecoration(std, 'summary'),
        }
      : null
  })()
  const parts: string[] = []
  const mSide = opts.tight ? 4 : 30
  const mTop = opts.tight ? 4 : 40
  const mDeco = opts.tight ? 2 : 8

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const take = (x: number, y: number): void => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const n of layout.nodes.values()) {
    take(n.x - n.w / 2 - mSide, n.y - n.h / 2 - mTop)
    take(n.x + n.w / 2 + mSide, n.y + n.h / 2 + mSide)
  }
  for (const d of layout.decorations) {
    take(d.x - d.w / 2 - mDeco, d.y - d.h / 2 - mDeco)
    take(d.x + d.w / 2 + mDeco, d.y + d.h / 2 + mDeco)
  }
  // 联系线：端点 / 控制点与画布同源（chamind-layout.relGeometry）。画布画、导出不画 = 导出丢元素
  // （1205/4-6.md #14 第一遍审查补：此前导出 / 缩略图 / 演说里联系线整条不见）
  const rels = (sheet.relationships ?? [])
    .map((rel) => {
      const a = layout.nodes.get(rel.end1Id)
      const b = layout.nodes.get(rel.end2Id)
      if (!a || !b) return null
      // 控制点：正版 controlPoints + 用户拖过的手柄（getRelControls 合并，与画布同源）
      const geo = relGeometry(a, b, getRelControls(sheet)[rel.id])
      const [mx, my] = relMidpoint(geo)
      // 标准文件：色 / 线宽 / 虚线 / 两端箭头取 theme.relationship 角色 + 该联系线自己的样式；自有主题沿用琥珀虚线 + 开口箭头
      const std = standardThemeOf(sheet)
      const style = std ? resolveStandardRelationship(sheet, std, rel) : null
      return { id: rel.id, geo, mx, my, title: rel.title ?? '', style }
    })
    .filter((x): x is { id: string; geo: RelGeometry; mx: number; my: number; title: string; style: StandardRelStyle | null } => x !== null)
  for (const rel of rels) {
    // 曲线朝侧面弯出去，包围盒要按曲线本体采样，控制点外凸得多
    for (let i = 0; i <= 16; i++) {
      const [px, py] = pointOnRel(rel.geo, i / 16)
      take(px - mDeco, py - mDeco)
      take(px + mDeco, py + mDeco)
    }
    if (rel.title) {
      const box = relLabelBox(rel.mx, rel.my, rel.title)
      take(box.x - mDeco, box.y - mDeco)
      take(box.x + box.w + mDeco, box.y + box.h + mDeco)
    }
  }
  if (!Number.isFinite(minX)) {
    minX = -200; minY = -150; maxX = 200; maxY = 150
  }
  const pad = opts.tight ? 6 : 32
  const w = Math.ceil(maxX - minX + pad * 2)
  const h = Math.ceil(maxY - minY + pad * 2)
  const ox = -minX + pad
  const oy = -minY + pad

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`)
  parts.push(`<title>${esc(title)}</title>`)
  parts.push(`<rect width="${w}" height="${h}" fill="${esc(bg)}"/>`)
  parts.push(`<g transform="translate(${r(ox)} ${r(oy)})">`)

  // decorations（底层）——色 / 线宽 / 虚线 / 药丸几何全部取画布同一组常量：
  // 此前导出自己写了一套（外框 #94A3B8 + 分支色药丸 + 文字基线落在药丸中线，鱼骨 #334155、时间轴 #94A3B8），
  // 与画布（统一 #64748B）逐项对不上
  for (const d of layout.decorations) {
    if (d.kind === 'boundary-box') {
      // 与画布 DecorationNode 同构：6 形态外框轮廓（收割 7.md）
      const shape = cfg.boundaryShape ?? 'roundedRect'
      const ringColor = stdDecor?.boundary.color ?? DECO_COLOR
      const ringWidth = stdDecor?.boundary.width ?? BOUNDARY_RING_WIDTH
      const ringDash = stdDecor ? (stdDecor.boundary.dash ? BOUNDARY_RING_DASH : []) : BOUNDARY_RING_DASH
      const ring = `fill="${ringColor}" fill-opacity="0.063" stroke="${ringColor}" stroke-width="${ringWidth}" stroke-dasharray="${ringDash.join(' ')}"`
      if (shape !== 'roundedRect') {
        parts.push(`<path d="${esc(buildBoundaryOutlinePath(shape, d.w, d.h))}" transform="translate(${r(d.x)} ${r(d.y)})" ${ring}/>`)
      } else {
        parts.push(`<rect x="${r(d.x - d.w / 2)}" y="${r(d.y - d.h / 2)}" width="${r(d.w)}" height="${r(d.h)}" rx="10" ${ring}/>`)
      }
      const pill = boundaryPillRect(d.w, d.h, d.title)
      if (pill) {
        const px = d.x + pill.x
        const py = d.y + pill.y
        parts.push(`<rect x="${r(px)}" y="${r(py)}" width="${r(pill.w)}" height="${pill.h}" rx="5" fill="${ringColor}"/>`)
        parts.push(`<text x="${r(px + pill.w / 2)}" y="${r(py + pill.h / 2)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="600" font-family="${SVG_FONT}" fill="#FFFFFF">${esc(d.title ?? '')}</text>`)
      }
    } else if (d.kind === 'callout-bubble') {
      // 气泡标注：形状（带尾巴）与配色和画布 DecorationNode 同源——此前导出画成圆角矩形，且配色写死黄色便签
      const cv = resolveCalloutVisual(sheet, layout.nodes.get(d.ownerId ?? '')?.level ?? 1, d.branchIndex)
      parts.push(`<path d="${esc(buildShapePath('callout', d.w, d.h, 6))}" transform="translate(${r(d.x)} ${r(d.y)})" fill="${cv.fill}" stroke="${cv.stroke ?? cv.fill}" stroke-width="1.4"/>`)
      if (d.title) {
        parts.push(`<text x="${r(d.x)}" y="${r(d.y - 4)}" text-anchor="middle" dominant-baseline="central" font-size="${r(cv.fontSize)}" font-weight="${cv.fontWeight}" font-family="${SVG_FONT}" fill="${cv.textColor}">${esc(d.title.replace(/\s*\n\s*/g, ' '))}</text>`)
      }
    } else if (d.kind === 'fish-spine') {
      const dir = d.side ?? 1
      const endX = d.x + dir * d.w
      parts.push(`<path d="M ${r(d.x)} ${r(d.y)} L ${r(endX)} ${r(d.y)} M ${r(endX)} ${r(d.y)} L ${r(endX + dir * 14)} ${r(d.y - 11)} L ${r(endX + dir * 9)} ${r(d.y)} L ${r(endX + dir * 14)} ${r(d.y + 11)} Z" fill="${DECO_COLOR}" stroke="${DECO_COLOR}" stroke-width="2.6" stroke-linecap="round"/>`)
    } else if (d.kind === 'timeline-spine') {
      parts.push(`<rect x="${r(d.x)}" y="${r(d.y)}" width="${r(d.w)}" height="${r(d.h)}" rx="2" fill="${DECO_COLOR}"/>`)
    } else if (d.pathD) {
      // 收割 12/13.md：pathD 已是 deco 局部坐标，导出需平移到 deco 原点
      const braceDec = stdDecor?.summary
      parts.push(`<path d="${esc(d.pathD)}" transform="translate(${r(d.x)} ${r(d.y)})" fill="none" stroke="${braceDec ? braceDec.color : DECO_COLOR}" stroke-width="${braceDec ? braceDec.width : BRACE_LINE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`)
    }
  }

  // 边：端点解算 + 路径 d 串与画布同源（chamind-layout.resolveEdgeEndpoints / chamind-elements.buildTopicEdgePath）
  for (const e of layout.edges) {
    const p = layout.nodes.get(e.sourceId)
    const c = layout.nodes.get(e.targetId)
    if (!p || !c) continue
    const cv = resolveTopicVisual(c.topic, c.level, c.branchIndex, sheet, c.isDetached ?? false, c.isSummary ?? false)
    // 颜色 / 线宽 / 线型与画布同源（resolveBranchLineStyle：子 > 父 > 层级默认）
    const branchLine = resolveBranchLineStyle(p.topic, c.topic, c.level, c.branchIndex, sheet, c.isDetached ?? false, c.isSummary ?? false)
    const color = branchLine.color
    const tapered = p.level === 0 && e.kind === 'mindmap' && cfg.lineTapering
    const d = buildTopicEdgePath({
      ...resolveEdgeEndpoints(e, p, c, cv.shape),
      lineStyle: branchLine.lineStyle,
      edgeKind: e.kind,
      ribX: e.ribAnchor?.x,
      ribY: e.ribAnchor?.y,
      tapered,
    })
    // 线宽梯度与画布同构：主题覆盖 > L1 粗 > 深层细
    const width = branchLine.width
    if (tapered) {
      parts.push(`<path d="${esc(d)}" fill="${color}" stroke="${color}" stroke-width="0.6"/>`)
    } else {
      parts.push(`<path d="${esc(d)}" fill="none" stroke="${color}" stroke-width="${r(width)}" stroke-linecap="round" stroke-linejoin="round"/>`)
    }
    // 时间轴刻度点（与画布 tl-dot 同构）
    if (e.kind === 'timeline' && e.ribAnchor) {
      parts.push(`<circle cx="${r(e.ribAnchor.x)}" cy="${r(e.ribAnchor.y)}" r="4.5" fill="#FFFFFF" stroke="${color}" stroke-width="2.2"/>`)
    }
  }

  // 联系线（画布 chamind-rel 边同观感：虚线曲线 + 终点箭头 + 中点标签药丸；画在节点之下，与画布图层一致）
  for (const rel of rels) {
    const g = rel.geo
    const curve: RelCurveInput = { sx: g.p1.x, sy: g.p1.y, c1x: g.c1.x, c1y: g.c1.y, c2x: g.c2.x, c2y: g.c2.y, tx: g.p2.x, ty: g.p2.y }
    const relColor = rel.style?.color ?? REL_COLOR
    const relWidth = rel.style?.width ?? 1.8
    const relDash = (rel.style?.dash ?? true) ? 'stroke-dasharray="5 4"' : ''
    parts.push(`<path d="${esc(relCurvePath(curve))}" fill="none" stroke="${relColor}" stroke-width="${r(relWidth)}" ${relDash}/>`)
    // 两端箭头（官方 arrow-begin-class / arrow-end-class）：开口 V 描边、其余实心——与画布 RelationshipEdge 同一路径函数
    const arrow = (kind: StandardRelStyle['endArrow'], tipX: number, tipY: number, fromX: number, fromY: number): void => {
      const d = relArrowHeadPath(kind, tipX, tipY, fromX, fromY)
      if (d === '') return
      const filled = relArrowIsFilled(kind)
      // 属性顺序沿用旧写法（描边色紧跟线宽收尾）：回归套件按 `stroke="#F59E0B" stroke-width="2"/>` 认箭头
      parts.push(`<path d="${esc(d)}" fill="${filled ? relColor : 'none'}" stroke-linejoin="round" stroke="${filled ? 'none' : relColor}" stroke-width="2"/>`)
    }
    arrow(rel.style?.endArrow ?? 'openArrow', g.p2.x, g.p2.y, g.c2.x, g.c2.y)
    arrow(rel.style?.beginArrow ?? 'none', g.p1.x, g.p1.y, g.c1.x, g.c1.y)
    if (rel.title) {
      const box = relLabelBox(rel.mx, rel.my, rel.title)
      const lblBg = rel.style ? mixHexSvg(relColor) : REL_LABEL_BG
      parts.push(`<rect x="${r(box.x)}" y="${r(box.y)}" width="${r(box.w)}" height="${box.h}" rx="10" fill="${lblBg}" stroke="${relColor}" stroke-width="1.2"/>`)
      parts.push(`<text x="${r(rel.mx)}" y="${r(rel.my)}" text-anchor="middle" dominant-baseline="central" font-size="${r(rel.style?.fontSize ?? 11)}" font-weight="600" font-family="${SVG_FONT}" fill="${relColor}">${esc(rel.title)}</text>`)
    }
  }

  // 节点
  for (const n of layout.nodes.values()) {
    parts.push(...nodeToSvg(n, sheet, numbering))
  }

  parts.push('</g>')
  parts.push('</svg>')
  return parts.join('\n')
}

function nodeToSvg(n: PositionedTopic, sheet: XMindSheet, numbering: Map<string, string>): string[] {
  const out: string[] = []
  const m = computeTopicMetrics(n.topic, n.level, sheet, numbering)
  const v = resolveTopicVisual(n.topic, n.level, n.branchIndex, sheet, n.isDetached ?? false, n.isSummary ?? false)
  const extras = getTopicExtras(n.topic)
  const x = n.x - n.w / 2
  const y = n.y - n.h / 2
  const hw = n.w / 2
  // 字体族与测量同源（computeTopicMetrics 量的是 vis.fontFamily）
  const font = (v.fontFamily ?? FONT_FAMILY).replace(/"/g, "'")
  const dash = v.borderStyle === 'dashed' ? ' stroke-dasharray="5 3"' : v.borderStyle === 'dotted' ? ' stroke-dasharray="2 2.5"' : ''
  const bw = v.borderStyle === 'none' ? 0 : v.borderWidth
  const fill = v.fill === 'transparent' ? 'none' : v.fill

  if (v.shape === 'underline') {
    out.push(`<line x1="${r(x)}" y1="${r(y + n.h)}" x2="${r(x + n.w)}" y2="${r(y + n.h)}" stroke="${v.branchColor}" stroke-width="2"/>`)
  } else if (v.shape !== 'none') {
    // 形状路径与画布同源（chamind-elements.buildShapePath，G6 局部坐标 = 以节点中心为原点）——
    // 导出须自己平移到节点位置，否则所有形状叠画在画布原点（R48t 缩略图实测：二级白底块压在根节点上）
    out.push(`<path d="${esc(buildShapePath(v.shape, n.w, n.h, v.radius))}" transform="translate(${r(n.x)} ${r(n.y)})" fill="${fill}" stroke="${bw > 0 ? v.borderColor : 'none'}" stroke-width="${bw}"${dash}/>`)
  }

  // 内容槽位与画布 TopicNode 同一份几何（theme.computeTopicContentLayout）：1205/4-6.md 之前
  // 导出侧自己抄了一份游标公式，加待办进度框 / 图片真实宽高必与画布漂移
  const todoView = resolveTodoView(n.topic)
  const L = computeTopicContentLayout({
    w: n.w,
    h: n.h,
    shape: v.shape,
    isRoot: n.level === 0,
    imageW: m.imageW,
    imageH: m.imageH,
    labelPillH: m.labelPillH,
    hasSticker: Boolean(findStickerDef(extras.stickerId)),
    todo: todoView,
    markers: n.topic.markers?.map((mk) => mk.markerId) ?? [],
    hasHref: Boolean(n.topic.href),
    hasNotes: Boolean(n.topic.notes?.plain?.content),
    hasFormula: Boolean(formulaOf(n.topic)),
    // 盒子的内容内边距（标准文件按角色标定；与画布绘制同源）
    padX: m.padX,
    padY: m.padY,
  })
  const rowCy = n.y + L.rowCy

  // 图片（标准 image.src → dataURL）
  const imageSource = resolveImageSource(n.topic.image?.src)
  const imageDataUrl = imageSource?.dataUrl ?? extras.imageDataUrl
  if (L.image && imageDataUrl) {
    // 与画布同观感：白色相框（图片本体矩形——与画布一致，也不用 clipPath 这类嵌入渲染器支持参差的特性）
    out.push(`<rect x="${r(L.image.x + n.x - IMAGE_FRAME)}" y="${r(L.image.y + n.y - IMAGE_FRAME)}" width="${r(L.image.w + IMAGE_FRAME * 2)}" height="${r(L.image.h + IMAGE_FRAME * 2)}" rx="3" fill="#FFFFFF" stroke="rgba(0,0,0,0.08)" stroke-width="1"/>`)
    out.push(`<image x="${r(L.image.x + n.x)}" y="${r(L.image.y + n.y)}" width="${r(L.image.w)}" height="${r(L.image.h)}" href="${esc(imageDataUrl)}"/>`)
  }

  // 右侧小徽标：链接 / 备注 / 公式——占位与画布一致，标题文字槽位才对得上
  if (L.href) {
    out.push(`<text x="${r(L.href.x + 8 + n.x)}" y="${r(rowCy)}" text-anchor="middle" dominant-baseline="central" font-size="11">🔗</text>`)
  }
  if (L.note) {
    out.push(`<rect x="${r(L.note.x + n.x)}" y="${r(L.note.y + n.y)}" width="12" height="13" rx="2" fill="${v.textColor}" fill-opacity="0.13" stroke="${v.textColor}" stroke-width="1.1"/>`)
  }
  if (L.formula) {
    out.push(`<rect x="${r(L.formula.x + n.x)}" y="${r(L.formula.y + n.y)}" width="20" height="14" rx="4" fill="#7C3AED" fill-opacity="0.1" stroke="#7C3AED" stroke-width="1.1"/>`)
    out.push(`<text x="${r(L.formula.x + 10 + n.x)}" y="${r(rowCy)}" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="#7C3AED">ƒx</text>`)
  }

  // 贴纸（矢量优先，emoji 兜底）
  const sticker = findStickerDef(extras.stickerId)
  if (sticker && L.sticker) {
    const sx = L.sticker.x + n.x
    const sy = L.sticker.y + n.y
    out.push(`<rect x="${r(sx)}" y="${r(sy)}" width="24" height="24" rx="6" fill="${sticker.bg}"/>`)
    if (sticker.svgPath) {
      out.push(`<path d="${esc(sticker.svgPath)}" transform="translate(${r(sx)} ${r(sy)})" fill="none" stroke="${sticker.accent ?? '#4E5969'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`)
    } else {
      out.push(`<text x="${r(sx + 12)}" y="${r(rowCy)}" text-anchor="middle" dominant-baseline="central" font-size="15">${sticker.glyph}</text>`)
    }
  }

  // 待办复选框：未完成 / 已完成 / 部分完成（框内扇形）
  if (L.todo) {
    const tx = L.todo.x + n.x
    const ty = L.todo.y + n.y
    const finished = todoView.state === 'checked'
    out.push(`<rect x="${r(tx)}" y="${r(ty)}" width="15" height="15" rx="3.5" fill="${finished ? '#18B663' : '#FFFFFF'}" stroke="${finished ? '#18B663' : '#86909C'}" stroke-width="1.5"/>`)
    if (finished) {
      out.push(`<path d="M ${r(tx + 3.5)} ${r(ty + 7.5)} L ${r(tx + 6.5)} ${r(ty + 10.5)} L ${r(tx + 11.8)} ${r(ty + 4.5)}" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>`)
    } else if (todoView.state === 'partial') {
      out.push(`<path d="${pieSectorPath(tx + 7.5, ty + 7.5, 5.4, todoView.ratio)}" fill="#18B663"/>`)
    }
  }

  // 标记章（矢量优先，glyph 兜底）
  L.markerCircles.forEach((slot) => {
    // 目录外的编号走通用兜底照画（标记不能整枚消失）
    const def = markerRenderDef(slot.id)
    out.push(`<circle cx="${r(slot.cx + n.x)}" cy="${r(rowCy)}" r="8" fill="${def.bg}"/>`)
    if (def.svgPath) {
      const closed = /z\s*$/i.test(def.svgPath)
      out.push(`<path d="${esc(def.svgPath)}" transform="translate(${r(slot.cx - 8 + n.x)} ${r(rowCy - 8)})" fill="${closed ? def.fg : 'none'}" stroke="${def.fg}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`)
    } else {
      out.push(`<text x="${r(slot.cx + n.x)}" y="${r(rowCy)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="${def.fg}">${esc(def.glyph)}</text>`)
    }
  })

  // 多行标题：槽位 = 左右游标之间，逐行垂直居中（画布 textBaseline='middle'）
  const textAlign = v.textAlign
  const anchor = textAlign === 'center' ? 'middle' : textAlign === 'right' ? 'end' : 'start'
  const slotLeft = L.slotLeft + n.x
  const slotRight = L.slotRight + n.x
  const slotCenterX = (slotLeft + slotRight) / 2
  const anchorX = textAlign === 'center' ? slotCenterX : textAlign === 'right' ? slotRight : slotLeft
  const totalTextH = m.lines.length * m.lineHeight
  const baselineMid = middleLineBaselineOffset(v.fontSize, v.fontFamily)
  m.lines.forEach((line, li) => {
    const ly = rowCy - totalTextH / 2 + (li + 0.5) * m.lineHeight + baselineMid
    // 完成态 / 手动删除线 + 手动下划线可同时成立（SVG text-decoration 支持两者叠加）
    const decorations: string[] = []
    if (v.strikethrough) decorations.push('line-through')
    if (v.underlineText) decorations.push('underline')
    const deco = decorations.length > 0 ? ` text-decoration="${decorations.join(' ')}"` : ''
    out.push(`<text x="${r(anchorX)}" y="${r(ly)}" text-anchor="${anchor}" font-size="${v.fontSize}" font-weight="${v.fontWeight}" font-family="${font}" fill="${v.textColor}"${deco}${v.italic ? ' font-style="italic"' : ''}>${esc(line)}</text>`)
  })

  // 底部标签胶囊
  const labels = (n.topic.labels ?? []).join(' · ')
  if (labels && m.labelPillH > 0) {
    const pillW = Math.min(n.w - 16, labels.length * 8 + 18)
    // 标注形（callout）的标签胶囊随内容整体上移 4px——与画布 TopicNode 一致（此前导出漏了这一偏移）
    out.push(`<rect x="${r(n.x - pillW / 2)}" y="${r(y + n.h - m.labelPillH + 2 + L.calloutShiftY)}" width="${pillW}" height="16" rx="8" fill="${v.branchColor}20"/>`)
    out.push(`<text x="${r(n.x)}" y="${r(y + n.h - m.labelPillH + 10 + L.calloutShiftY)}" text-anchor="middle" font-size="10" font-weight="500" font-family="${font}" fill="${v.branchColor}">${esc(labels)}</text>`)
  }

  // 折叠徽章
  if (n.isFolded && (n.hiddenCount ?? 0) > 0) {
    const dir = n.side === -1 ? -1 : 1
    const cx = n.x + dir * (hw + 12)
    out.push(`<circle cx="${r(cx)}" cy="${r(n.y)}" r="9" fill="#FFFFFF" stroke="${v.branchColor}" stroke-width="1.5"/>`)
    out.push(`<text x="${r(cx)}" y="${r(n.y)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="${v.branchColor}">${n.hiddenCount}</text>`)
  }

  return out
}
