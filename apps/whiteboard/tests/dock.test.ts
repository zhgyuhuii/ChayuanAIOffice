import { describe, expect, it } from 'vitest'
import {
  BAR_IDS,
  BAR_MARGIN,
  DEFAULT_BARS,
  TITLE_ROW,
  type BarId,
  type BarPlacement,
  clampFloat,
  edgeAt,
  freeArea,
  isVertical,
  laneOffset,
  laneOrder,
  parseBars,
  serializeBars,
  type BarPlacements,
} from '../src/renderer/dock/bars'
import { POPUP_WIDTH, popupStyle } from '../src/renderer/dock/popup'
import { BAR_FLOOR, fitLane } from '../src/renderer/dock/fit'
import { layoutLane } from '../src/renderer/dock/layout'

const area = { width: 1200, height: 800 }

const withBars = (patch: Partial<Record<BarId, Partial<BarPlacement>>>): BarPlacements =>
  Object.fromEntries(
    BAR_IDS.map((id) => [id, { ...DEFAULT_BARS[id], ...patch[id] }]),
  ) as BarPlacements

describe('toolbar docking layout', () => {
  it('starts every toolbar in its upstream place and recovers from missing or broken storage', () => {
    expect(Object.fromEntries(BAR_IDS.map((id) => [id, DEFAULT_BARS[id].position]))).toEqual({
      tools: 'left',
      history: 'left',
      navigation: 'top',
      zoom: 'bottom',
    })
    expect(parseBars(null)).toEqual(DEFAULT_BARS)
    expect(parseBars('{not json')).toEqual(DEFAULT_BARS)
    // one bad entry must not take the other bars down with it
    const parsed = parseBars(
      JSON.stringify({
        tools: { position: 'middle', offset: -40 },
        zoom: { position: 'float', offset: 'end', x: 12.4 },
      }),
    )
    expect(parsed.tools).toEqual(DEFAULT_BARS.tools)
    expect(parsed.zoom).toMatchObject({ position: 'float', offset: 'end', x: 12 })
    expect(parsed.navigation).toEqual(DEFAULT_BARS.navigation)
  })

  it('round-trips a layout through storage', () => {
    const bars = withBars({
      tools: { position: 'bottom', offset: 137 },
      history: { position: 'float', x: 90, y: 120, vertical: false },
    })
    expect(parseBars(serializeBars(bars))).toEqual(bars)
  })

  it('stacks a lane by offset, keeps end-pinned bars last, and always drops the carried bar from its own lane', () => {
    const bars = withBars({ zoom: { position: 'left', offset: 'end' } })
    // default order then the end-pinned bar
    expect(laneOrder(bars, 'left')).toEqual(['tools', 'history', 'zoom'])
    // a carried bar sorts in by its projected offset
    expect(laneOrder(bars, 'left', { id: 'navigation', offset: 0 })).toEqual([
      'navigation',
      'tools',
      'history',
      'zoom',
    ])
    // the bar being carried leaves its lane even when it is not entering another one
    expect(laneOrder(bars, 'left', { id: 'history', offset: -1 })).toEqual(['tools', 'zoom'])
    expect(laneOrder(bars, 'right')).toEqual([])
  })

  it('arms the nearest edge inside the hot zone and nothing in the middle', () => {
    expect(edgeAt({ x: 600, y: 400 }, area)).toBeNull()
    expect(edgeAt({ x: 600, y: 790 }, area)).toBe('bottom')
    expect(edgeAt({ x: 1190, y: 400 }, area)).toBe('right')
    // a corner resolves to the closer edge
    expect(edgeAt({ x: 4, y: 30 }, area)).toBe('left')
    // the zone edge itself is outside; a pointer pushed past the edge still arms it
    expect(edgeAt({ x: 56, y: 400 }, area)).toBeNull()
    expect(edgeAt({ x: -12, y: 400 }, area)).toBe('left')
  })

  it('keeps the grabbed spot of a bar under the pointer and never a negative offset', () => {
    // grabbed a third along a 300px bar, pointer 200px into the lane
    expect(laneOffset(200, 0, 1 / 3, 300)).toBe(100)
    // lane content starts after the title row
    expect(laneOffset(300, TITLE_ROW, 0.1, 400)).toBe(196)
    expect(laneOffset(10, 0, 0.5, 400)).toBe(0)
  })

  it('keeps a floating toolbar whole inside the canvas and below the title row', () => {
    expect(clampFloat(300, 200, 44, 300, area)).toEqual({ x: 300, y: 200 })
    expect(clampFloat(5000, 5000, 44, 300, area, TITLE_ROW)).toEqual({
      x: 1200 - 44 - BAR_MARGIN,
      y: 800 - 300 - BAR_MARGIN,
    })
    expect(clampFloat(-50, -50, 44, 300, area, TITLE_ROW)).toEqual({ x: BAR_MARGIN, y: TITLE_ROW })
    // a canvas smaller than the bar still leaves the bar reachable at the margin
    expect(clampFloat(40, 40, 300, 200, { width: 120, height: 90 })).toEqual({
      x: BAR_MARGIN,
      y: BAR_MARGIN,
    })
  })

  it('lays a bar along its lane and keeps a floating one on its own axis', () => {
    expect(isVertical(DEFAULT_BARS.tools)).toBe(true)
    expect(isVertical(DEFAULT_BARS.navigation)).toBe(false)
    const floating = { ...DEFAULT_BARS.tools, position: 'float' as const, vertical: false }
    expect(isVertical(floating)).toBe(false)
    // the same bar carried into a lane takes the lane's axis
    expect(isVertical(floating, 'left')).toBe(true)
    expect(isVertical(floating, 'bottom')).toBe(false)
  })

  it('finds the largest stretch of canvas a floating AI panel leaves free', () => {
    const canvas = { x: 0, y: 0, width: 1200, height: 800 }
    expect(freeArea(canvas, null)).toBe(canvas)
    // panel parked on the right: everything to its left is free
    expect(freeArea(canvas, { x: 700, y: 120, width: 480, height: 560 })).toEqual({
      x: 0,
      y: 0,
      width: 700,
      height: 800,
    })
    // panel across the middle: the band below it is the largest side region
    expect(freeArea(canvas, { x: 200, y: 60, width: 800, height: 520 })).toEqual({
      x: 0,
      y: 580,
      width: 1200,
      height: 220,
    })
    // a panel that leaves no usable side does not shrink the target area
    const huge = { x: 100, y: 100, width: 1000, height: 620 }
    expect(freeArea(canvas, huge)).toBe(canvas)
  })
})

describe('lane fitting', () => {
  it('leaves every bar at its natural length while the lane has room', () => {
    expect(fitLane([630, 134], 915)).toEqual([null, null])
    // exact fit counts: 630 + 8 + 134 = 772
    expect(fitLane([630, 134], 772)).toEqual([null, null])
  })

  it('shrinks only the longest bar when the lane is overfull', () => {
    // canvas 300px shorter: the long bar gives all of it, the short one keeps its length
    expect(fitLane([630, 134], 472)).toEqual([330, null])
    // whichever bar is longest gives way, by position or not
    expect(fitLane([134, 630], 472)).toEqual([null, 330])
  })

  it('spills to the next bar once the longest is at the floor', () => {
    const [tools, history] = fitLane([630, 134], 150)
    expect(tools).toBe(BAR_FLOOR)
    // 48 + 8 + history = 150
    expect(history).toBe(94)
    // nothing left to give: both rest at the floor
    expect(fitLane([630, 134], 40)).toEqual([BAR_FLOOR, BAR_FLOOR])
  })

  it('keeps a single short bar whole even in a tiny lane', () => {
    expect(fitLane([80], 120)).toEqual([null])
    expect(fitLane([320], 120)).toEqual([120])
  })
})

describe('lane layout', () => {
  // [start, cap]: where each bar lands and whether it had to give way
  const place = (
    items: Array<{ offset: number | 'end'; length: number }>,
    room: number,
    cap = true,
  ) => layoutLane(items, room, { cap }).map((slot) => [slot.start, slot.cap])

  it('keeps offsets where they are and pins end-aligned bars to the far end', () => {
    expect(
      place(
        [
          { offset: 0, length: 630 },
          { offset: 0, length: 134 },
        ],
        915,
      ),
    ).toEqual([
      [0, null],
      [638, null],
    ])
    expect(
      place(
        [
          { offset: 439, length: 212 },
          { offset: 'end', length: 340 },
        ],
        1143,
      ),
    ).toEqual([
      [439, null],
      [803, null],
    ])
    // the default zoom bar sits flush with the canvas edge whatever its stored x/y
    expect(place([{ offset: 'end', length: 212 }], 1640)).toEqual([[1428, null]])
  })

  it('closes the free gaps between bars before shrinking anything', () => {
    // zoom at 357 and a bar dropped at 455 overlap: the second is pushed on, and
    // both slide left just enough to fit the 812px row
    expect(
      place(
        [
          { offset: 357, length: 212 },
          { offset: 455, length: 340 },
        ],
        812,
      ),
    ).toEqual([
      [252, null],
      [472, null],
    ])
  })

  it('shrinks only the longest bar once the bars are packed tight', () => {
    // 630 + 8 + 134 = 772 into 523: packed (no slack), the long bar gives 249
    expect(
      place(
        [
          { offset: 0, length: 630 },
          { offset: 0, length: 134 },
        ],
        523,
      ),
    ).toEqual([
      [0, 381],
      [389, null],
    ])
  })

  it('lets an end-pinned bar keep its corner when a neighbour crowds it', () => {
    // a bar dropped late in the row pushes against the end-pinned zoom bar: the
    // newcomer slides back, the zoom bar stays flush right
    expect(
      place(
        [
          { offset: 1300, length: 300 },
          { offset: 'end', length: 212 },
        ],
        1640,
      ),
    ).toEqual([
      [1428 - 300 - 8, null],
      [1428, null],
    ])
  })

  it('reports bars that overflow instead of capping them when asked', () => {
    const slots = layoutLane(
      [
        { offset: 439, length: 212 },
        { offset: 'end', length: 340 },
      ],
      315,
      { cap: false },
    )
    // the title row: the short bar is pulled in, the long one cannot fit
    expect(slots.map((slot) => slot.fits)).toEqual([true, false])
    expect(slots[0].cap).toBeNull()
    expect(slots[0].start + 212).toBeLessThanOrEqual(315)
  })

  it('returns nothing for an empty lane', () => {
    expect(layoutLane([], 500)).toEqual([])
  })
})

describe('popup placement', () => {
  // a popup's box, recomputed from whichever pair of edges the style pins
  const inside = (
    style: Record<string, number | undefined>,
    area: { width: number; height: number },
  ) => {
    const width = Math.min(POPUP_WIDTH, area.width - 16)
    const maxHeight = Number(style.maxHeight)
    const left = style.left !== undefined ? style.left : area.width - Number(style.right) - width
    const top = style.top !== undefined ? style.top : area.height - Number(style.bottom) - maxHeight
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left + width).toBeLessThanOrEqual(area.width)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(top + maxHeight).toBeLessThanOrEqual(area.height)
  }

  it('falls back to the top-right corner when nothing anchors the popup', () => {
    expect(popupStyle(null, area)).toEqual({ top: 64, right: 8 })
  })

  it('opens a stacked bar sideways, beside its free side', () => {
    // the tools bar on the left edge
    const left = popupStyle({ left: 8, top: 64, right: 52, bottom: 700 }, area)
    expect(left).toMatchObject({ left: 52 + 8, top: 64 })
    // a tall bar on the right edge opens to its left
    const right = popupStyle({ left: 1156, top: 64, right: 1192, bottom: 300 }, area)
    expect(right).toMatchObject({ right: area.width - 1156 + 8, top: 64 })
    inside(left, area)
    inside(right, area)
  })

  it('opens a horizontal bar below, or flips above when the floor is too close', () => {
    // navigation bar in the title row, right side: hangs off its right edge
    const below = popupStyle({ left: 860, top: 8, right: 1192, bottom: 56 }, area)
    expect(below).toMatchObject({ top: 56 + 8, right: area.width - 1192 })
    // zoom bar on the bottom edge
    const above = popupStyle({ left: 960, top: 760, right: 1192, bottom: 800 }, area)
    expect(above).toMatchObject({ bottom: area.height - 760 + 8, right: area.width - 1192 })
    inside(below, area)
    inside(above, area)
  })

  it('never lets a popup leave a small canvas', () => {
    const small = { width: 520, height: 260 }
    for (const anchor of [
      { left: 8, top: 8, right: 52, bottom: 200 },
      { left: 300, top: 200, right: 512, bottom: 244 },
      { left: 20, top: 210, right: 352, bottom: 252 },
    ]) {
      const style = popupStyle(anchor, small)
      inside(style, small)
      expect(style.maxHeight).toBeGreaterThan(0)
    }
  })
})
