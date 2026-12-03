// src/renderer/chamind/chamind-elements.ts
// Native @antv/g vector primitives — XMind outer focus halo, 7 shapes, markers/todo/badges,
// tapered edges, transparent FrameNode fill. No <foreignObject> anywhere (工程红线 #1).
//
// G6 v5 typing notes (verified against @antv/g6@5.1.1 d.ts):
// - BaseNode<S extends BaseNodeStyleProps>, implement abstract drawKeyShape
// - BaseEdge is NOT generic; custom attrs ride the style bag, getKeyPath returns PathArray

import { BaseEdge, BaseNode, ExtensionCategory, register } from '@antv/g6'
import type { BaseNodeStyleProps } from '@antv/g6'
import type { Group } from '@antv/g'
import { Line, Path, Rect, Text, type DisplayObject } from '@antv/g'
import type { PathArray } from '@antv/util'
import { findMarkerDef, FONT_FAMILY } from './theme'

// ---- topic node ----------------------------------------------------------

export interface TopicNodeAttrs extends BaseNodeStyleProps {
  topicW: number
  topicH: number
  shapeKind: 'roundedRect' | 'capsule' | 'rect' | 'underline' | 'diamond' | 'parallelogram' | 'ellipse'
  fillColor: string
  textColor: string
  borderColor: string
  borderStyle: 'solid' | 'dashed' | 'none'
  borderWidth: number
  branchColor: string
  fontSize: number
  fontWeight: number
  fontFamily: string
  italic?: boolean
  strikethrough?: boolean
  radius: number
  labelText: string
  numberingPrefix?: string
  labelsText?: string
  markerIds?: string[]
  todoEnabled?: boolean
  todoChecked?: boolean
  hasNotes?: boolean
  hasHref?: boolean
  selected?: boolean
  hovered?: boolean
  hasChildren?: boolean
  folded?: boolean
  hiddenCount?: number
  side?: number
  isRoot?: boolean
}

const HALO_PAD = 3
const HOVER_PAD = 4

export class TopicNode extends BaseNode<TopicNodeAttrs> {
  static style = {
    fill: 'transparent',
    label: false,
    icon: false,
    badge: false,
    port: false,
    halo: false,
  }

  protected drawKeyShape(attributes: Required<TopicNodeAttrs>, container: Group): DisplayObject | undefined {
    const w = attributes.topicW
    const h = attributes.topicH
    const hw = w / 2
    const hh = h / 2
    const x = -hw
    const y = -hh
    const shape = attributes.shapeKind
    const dash = attributes.borderStyle === 'dashed' ? [5, 3] : undefined
    const bw = attributes.borderStyle === 'none' ? 0 : attributes.borderWidth

    // 1. key hit-box (stable bounds for click/brush/select)
    this.upsert(
      'key',
      Rect,
      {
        x,
        y,
        width: w,
        height: h,
        radius: shape === 'capsule' ? hh : attributes.radius,
        fill: shape === 'underline' ? 'rgba(0,0,0,0.001)' : 'transparent',
        stroke: 'transparent',
        lineWidth: 0,
      },
      container,
    )

    // 2. visible body per shape
    if (shape === 'diamond') {
      this.upsert('body-rect', Rect, false, container)
      this.upsert(
        'body-path',
        Path,
        {
          d: `M 0 ${-hh} L ${hw} 0 L 0 ${hh} L ${-hw} 0 Z`,
          fill: attributes.fillColor,
          stroke: bw > 0 ? attributes.borderColor : 'transparent',
          lineWidth: bw,
          lineDash: dash,
        },
        container,
      )
    } else if (shape === 'parallelogram') {
      const sk = Math.min(12, hw * 0.25)
      this.upsert('body-rect', Rect, false, container)
      this.upsert(
        'body-path',
        Path,
        {
          d: `M ${-hw + sk} ${-hh} L ${hw + sk} ${-hh} L ${hw - sk} ${hh} L ${-hw - sk} ${hh} Z`,
          fill: attributes.fillColor,
          stroke: bw > 0 ? attributes.borderColor : 'transparent',
          lineWidth: bw,
          lineDash: dash,
        },
        container,
      )
    } else if (shape === 'ellipse') {
      this.upsert('body-rect', Rect, false, container)
      this.upsert(
        'body-path',
        Path,
        {
          d: `M ${-hw} 0 A ${hw} ${hh} 0 1 0 ${hw} 0 A ${hw} ${hh} 0 1 0 ${-hw} 0 Z`,
          fill: attributes.fillColor,
          stroke: bw > 0 ? attributes.borderColor : 'transparent',
          lineWidth: bw,
          lineDash: dash,
        },
        container,
      )
    } else {
      // roundedRect / capsule / rect / underline draw as rect body; underline
      // keeps transparent fill — its visual IS the branch underline drawn by
      // the continuous TopicEdge path (no isolated line here)
      this.upsert('body-path', Path, false, container)
      this.upsert(
        'body-rect',
        Rect,
        {
          x,
          y,
          width: w,
          height: h,
          radius: shape === 'capsule' ? hh : shape === 'rect' ? 2 : shape === 'underline' ? 4 : attributes.radius,
          fill: attributes.fillColor,
          stroke: shape === 'underline' ? 'transparent' : bw > 0 ? attributes.borderColor : 'transparent',
          lineWidth: shape === 'underline' ? 0 : bw,
          lineDash: shape === 'underline' ? undefined : dash,
        },
        container,
      )
    }

    // 3. hover halo (only when not selected)
    if (attributes.hovered && !attributes.selected) {
      this.upsert(
        'hover-halo',
        Rect,
        {
          x: x - HOVER_PAD,
          y: y - HOVER_PAD,
          width: w + HOVER_PAD * 2,
          height: h + HOVER_PAD * 2,
          radius: (shape === 'capsule' ? hh : attributes.radius) + HOVER_PAD,
          fill: 'transparent',
          stroke: '#99C8FF',
          lineWidth: 1.5,
        },
        container,
      )
    } else {
      this.upsert('hover-halo', Rect, false, container)
    }

    // 4. XMind outer focus ring — never mutate the node border itself
    if (attributes.selected) {
      this.upsert(
        'focus-halo',
        Rect,
        {
          x: x - HALO_PAD,
          y: y - HALO_PAD,
          width: w + HALO_PAD * 2,
          height: h + HALO_PAD * 2,
          radius: (shape === 'capsule' ? hh : shape === 'underline' ? 4 : attributes.radius) + HALO_PAD,
          fill: 'transparent',
          stroke: '#389BFF',
          lineWidth: 2,
        },
        container,
      )
    } else {
      this.upsert('focus-halo', Rect, false, container)
    }

    // 5. left extras: todo checkbox + marker chips
    let cursorX = x
    if (attributes.todoEnabled) {
      const cy = y + h / 2 - 9
      this.upsert(
        'todo-box',
        Rect,
        {
          x: cursorX + 4,
          y: cy,
          width: 13,
          height: 13,
          radius: 3,
          fill: attributes.todoChecked ? '#389BFF' : '#FFFFFF',
          stroke: attributes.todoChecked ? '#389BFF' : '#C9CDD4',
          lineWidth: 1.2,
        },
        container,
      )
      if (attributes.todoChecked) {
        this.upsert(
          'todo-check',
          Path,
          {
            d: `M ${cursorX + 7} ${cy + 6.5} L ${cursorX + 9.6} ${cy + 9.4} L ${cursorX + 14} ${cy + 3.6}`,
            stroke: '#FFFFFF',
            lineWidth: 1.6,
            lineCap: 'round',
            lineJoin: 'round',
          },
          container,
        )
      } else {
        this.upsert('todo-check', Path, false, container)
      }
      cursorX += 20
    } else {
      this.upsert('todo-box', Rect, false, container)
      this.upsert('todo-check', Path, false, container)
    }
    const markers = attributes.markerIds ?? []
    markers.forEach((mid, mi) => {
      const def = findMarkerDef(mid)
      if (!def) return
      const mx = cursorX + mi * 20 + 4
      const my = y + h / 2 - 9
      this.upsert(
        `marker-bg-${mi}`,
        Rect,
        { x: mx, y: my, width: 15, height: 15, radius: 4, fill: def.bg, stroke: 'transparent', lineWidth: 0 },
        container,
      )
      this.upsert(
        `marker-glyph-${mi}`,
        Text,
        {
          x: mx + 7.5,
          y: my + 11,
          text: def.glyph,
          fontSize: 10,
          fontWeight: 700 as 400,
          fontFamily: FONT_FAMILY,
          fill: def.fg,
          textAlign: 'center',
        },
        container,
      )
    })
    for (let mi = markers.length; mi < 8; mi++) {
      this.upsert(`marker-bg-${mi}`, Rect, false, container)
      this.upsert(`marker-glyph-${mi}`, Text, false, container)
    }
    const leftExtrasW = (attributes.todoEnabled ? 20 : 0) + markers.length * 20

    // 6. label (+ numbering prefix), left-aligned after extras
    const baseline = y + h / 2 + attributes.fontSize * 0.35
    const textAnchorX = leftExtrasW > 0 ? -hw + leftExtrasW : 0
    this.upsert(
      'label',
      Text,
      {
        x: textAnchorX,
        y: baseline,
        text: `${attributes.numberingPrefix ?? ''}${attributes.labelText}`,
        fontSize: attributes.fontSize,
        fontWeight: attributes.fontWeight as 400,
        fontFamily: attributes.fontFamily,
        fill: attributes.textColor,
        textAlign: leftExtrasW > 0 ? 'left' : 'center',
        fontStyle: attributes.italic ? 'italic' : 'normal',
      },
      container,
    )

    // 7. right badges: notes / hyperlink
    const badgeY = y + h / 2 - 8
    if (attributes.hasNotes) {
      this.upsert(
        'notes-badge',
        Text,
        { x: x + w - 32, y: badgeY + 8, text: '📝', fontSize: 11, fontFamily: FONT_FAMILY, fill: '#86909C', textAlign: 'center' },
        container,
      )
    } else {
      this.upsert('notes-badge', Text, false, container)
    }
    if (attributes.hasHref) {
      this.upsert(
        'href-badge',
        Text,
        { x: x + w - 16, y: badgeY + 8, text: '🔗', fontSize: 11, fontFamily: FONT_FAMILY, fill: '#389BFF', textAlign: 'center' },
        container,
      )
    } else {
      this.upsert('href-badge', Text, false, container)
    }

    // 8. labels capsule (below node)
    if (attributes.labelsText) {
      const ly = y + h + 11
      this.upsert(
        'labels-bg',
        Rect,
        { x: x + 2, y: ly - 9, width: Math.max(24, w - 4), height: 16, radius: 8, fill: 'rgba(56,155,255,0.10)', stroke: 'transparent', lineWidth: 0 },
        container,
      )
      this.upsert(
        'labels-text',
        Text,
        { x: 0, y: ly + 2, text: attributes.labelsText, fontSize: 10, fontWeight: 500 as 400, fontFamily: FONT_FAMILY, fill: '#389BFF', textAlign: 'center' },
        container,
      )
    } else {
      this.upsert('labels-bg', Rect, false, container)
      this.upsert('labels-text', Text, false, container)
    }

    // 9. fold badge
    if (attributes.folded && (attributes.hiddenCount ?? 0) > 0) {
      const cx = (attributes.side === -1 ? -1 : 1) * (hw + 13)
      this.upsert(
        'fold-bg',
        Rect,
        { x: cx - 10, y: -10, width: 20, height: 20, radius: 10, fill: '#FFFFFF', stroke: attributes.branchColor, lineWidth: 1.2 },
        container,
      )
      this.upsert(
        'fold-text',
        Text,
        {
          x: cx,
          y: 3.5,
          text: String(attributes.hiddenCount),
          fontSize: 10,
          fontWeight: 600 as 400,
          fontFamily: FONT_FAMILY,
          fill: attributes.branchColor,
          textAlign: 'center',
        },
        container,
      )
    } else {
      this.upsert('fold-bg', Rect, false, container)
      this.upsert('fold-text', Text, false, container)
    }

    return undefined
  }
}

// ---- boundary box ---------------------------------------------------------

export interface BoundaryNodeAttrs extends BaseNodeStyleProps {
  boxW: number
  boxH: number
  color: string
  title?: string
}

export class BoundaryNode extends BaseNode<BoundaryNodeAttrs> {
  static style = { label: false, icon: false, badge: false, port: false, halo: false }

  protected drawKeyShape(attributes: Required<BoundaryNodeAttrs>, container: Group): DisplayObject | undefined {
    const w = attributes.boxW
    const h = attributes.boxH
    this.upsert(
      'body',
      Rect,
      {
        x: -w / 2,
        y: -h / 2,
        width: w,
        height: h,
        radius: 10,
        // 8% tinted fill per XMind spec; canvas zIndex layering keeps clicks on topics
        fill: hexWithAlpha(attributes.color, '14'),
        stroke: attributes.color,
        lineWidth: 1.2,
        lineDash: [6, 4],
      },
      container,
    )
    if (attributes.title) {
      this.upsert(
        'label',
        Text,
        { x: -w / 2 + 10, y: -h / 2 + 14, text: attributes.title, fontSize: 11, fontFamily: FONT_FAMILY, fill: attributes.color },
        container,
      )
    } else {
      this.upsert('label', Text, false, container)
    }
    return undefined
  }
}

// ---- structural frame (fishbone spine / timeline axis / summary brace) ----

export interface FrameNodeAttrs extends BaseNodeStyleProps {
  framePath: PathArray
  color: string
  width: number
}

export class FrameNode extends BaseNode<FrameNodeAttrs> {
  static style = { label: false, icon: false, badge: false, port: false, halo: false }

  protected drawKeyShape(attributes: Required<FrameNodeAttrs>, container: Group): DisplayObject | undefined {
    this.upsert(
      'body',
      Path,
      {
        d: attributes.framePath,
        // explicit none: @antv/g Path defaults would fan-fill open curves
        fill: 'none',
        stroke: attributes.color,
        lineWidth: attributes.width,
        lineCap: 'round',
        lineJoin: 'round',
      },
      container,
    )
    return undefined
  }
}

// ---- edges ----------------------------------------------------------------

/** parent→child structural edge; optional tapered trunk (filled closed path) */
export class TopicEdge extends BaseEdge {
  static style = { label: false, halo: false, startArrow: false, endArrow: false }

  protected getKeyPath(attributes: Record<string, unknown>): PathArray {
    return ((attributes as { edgePath?: PathArray }).edgePath ?? []) as PathArray
  }

   
  render(attributes: any, container?: Group): void {
    container = container as Group
    const a = attributes as unknown as {
      edgePath?: PathArray
      stroke?: string
      lineWidth?: number
      lineDash?: number[]
      taperPath?: PathArray
    }
    this.upsert(
      'key',
      Path,
      {
        d: (a.edgePath ?? []) as PathArray,
        stroke: a.stroke,
        lineWidth: a.lineWidth,
        lineDash: a.lineDash,
        lineCap: 'round',
        lineJoin: 'round',
      },
      container,
    )
    if (a.taperPath) {
      this.upsert(
        'taper',
        Path,
        { d: a.taperPath, fill: a.stroke, stroke: 'transparent', lineWidth: 0 },
        container,
      )
    } else {
      this.upsert('taper', Path, false, container)
    }
  }
}

/** cross-branch relationship: dashed curve + arrow + label via standard attrs */
export class RelEdge extends BaseEdge {
  static style = { halo: false }

  protected getKeyPath(attributes: Record<string, unknown>): PathArray {
    return ((attributes as { edgePath?: PathArray }).edgePath ?? []) as PathArray
  }
}

function hexWithAlpha(hex: string, alphaHex: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return `${hex}${alphaHex}`
  return hex
}

// ---- registration ----------------------------------------------------------

let registered = false
export function registerChamindElements(): void {
  if (registered) return
  registered = true
  register(ExtensionCategory.NODE, 'topic', TopicNode)
  register(ExtensionCategory.NODE, 'boundary', BoundaryNode)
  register(ExtensionCategory.NODE, 'frame', FrameNode)
  register(ExtensionCategory.EDGE, 'topic-edge', TopicEdge)
  register(ExtensionCategory.EDGE, 'rel-edge', RelEdge)
}

// keep Line import referenced for future elbow decorations
void Line
