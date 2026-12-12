// LOCAL(R51): 车道布局的实测与应用。每次提交后量一遍：各条工具条的自然长度（条身的
// scrollHeight/scrollWidth，被限长时也量得到原长）与各车道的可用长度，交给 layoutLane
// 得到每条的落点与限长，以内联 top/left + max-height/max-width 落到槽位上。标题行
// 不压缩：放不下的条落到其下方的第二行（通栏车道），空隙重新宽出来后再回去。
// 全部在 layout effect 里完成，不会闪一帧错位。
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BAR_MARGIN, type BarId, type BarPlacements } from './bars'
import { layoutLane, type LaneSlotLayout } from './layout'

/** the title row hands overflow down to `top2`, the full-width row under the title pills */
export type LaneName = 'left' | 'right' | 'top' | 'top2' | 'bottom'
/** the grip strip sits outside .bar-body */
const GRIP = 14
/** the title row must be this much wider than the bar before it takes the bar back */
const HYSTERESIS = 8

export interface LaneLayout {
  /** per placed slot, keyed `lane:bar` */
  slots: Record<string, LaneSlotLayout | undefined>
  /** top bars currently resting on the row below the title pills */
  secondRow: ReadonlySet<BarId>
}

export const laneKey = (lane: LaneName, id: BarId) => `${lane}:${id}`

const EMPTY: LaneLayout = { slots: {}, secondRow: new Set<BarId>() }

const laneElement = (lane: LaneName) =>
  document.querySelector<HTMLElement>(`.bar-lane.lane-${lane}`)

export function useLaneLayout(
  orders: Record<'left' | 'right' | 'top' | 'bottom', readonly BarId[]>,
  bars: BarPlacements,
): LaneLayout {
  const [layout, setLayout] = useState<LaneLayout>(EMPTY)
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const ordersRef = useRef(orders)
  ordersRef.current = orders
  const barsRef = useRef(bars)
  barsRef.current = bars

  const measure = useCallback(() => {
    const { top, bottom } = ordersRef.current
    const place = barsRef.current
    const previous = layoutRef.current
    // natural length of a bar along its lane, wherever it is rendered right now
    const lengthOf = (id: BarId, vertical: boolean) => {
      for (const lane of ['left', 'right', 'top', 'top2', 'bottom'] as const) {
        const body = laneElement(lane)?.querySelector<HTMLElement>(
          `[data-bar-slot="${id}"] .bar-body`,
        )
        if (body) return (vertical ? body.scrollHeight : body.scrollWidth) + GRIP
      }
      return undefined
    }
    const fit = (ids: readonly BarId[], available: number, vertical: boolean, cap = true) =>
      layoutLane(
        ids.flatMap((id) => {
          const length = lengthOf(id, vertical)
          return length === undefined ? [] : [{ offset: place[id].offset, length }]
        }),
        available,
        { cap },
      )
    const items = (ids: readonly BarId[]) =>
      ids.flatMap((id) => {
        for (const lane of ['left', 'right', 'top', 'top2', 'bottom'] as const)
          if (laneElement(lane)?.querySelector(`[data-bar-slot="${id}"]`)) return [id]
        return []
      })

    const slots: LaneLayout['slots'] = {}
    // side lanes: the lane's height is the room
    for (const lane of ['left', 'right'] as const) {
      const element = laneElement(lane)
      if (!element) continue
      const ids = items(orders[lane])
      fit(ids, element.clientHeight, true).forEach((slot, index) => {
        slots[laneKey(lane, ids[index])] = slot
      })
    }
    // bottom lane leads with the hint chip
    const bottomLane = laneElement('bottom')
    if (bottomLane) {
      const hint = bottomLane.querySelector<HTMLElement>('.tool-hint')
      // offsets are measured past the chip (same origin the drag projects against);
      // the slot's `left` is lane-relative, so the chip's room goes back in
      const reserved = hint ? hint.getBoundingClientRect().width + BAR_MARGIN : 0
      const ids = items(bottom)
      fit(ids, bottomLane.clientWidth - reserved, false).forEach((slot, index) => {
        slots[laneKey('bottom', ids[index])] = { ...slot, start: slot.start + reserved }
      })
    }
    // title row: no capping — a bar that does not fit drops to the row below
    const titleLane = laneElement('top')
    const secondRow = new Set<BarId>()
    if (titleLane) {
      const width = titleLane.clientWidth
      const topIds = items(top)
      const placed = layoutLane(
        topIds.flatMap((id) => {
          const length = lengthOf(id, false)
          // a bar on the second row only comes back when the row is clearly wide enough
          return length === undefined
            ? []
            : [
                {
                  offset: place[id].offset,
                  length: length + (previous.secondRow.has(id) ? HYSTERESIS : 0),
                },
              ]
        }),
        width,
        { cap: false },
      )
      const kept: BarId[] = []
      placed.forEach((slot, index) => {
        if (slot.fits) kept.push(topIds[index])
        else secondRow.add(topIds[index])
      })
      fit(kept, width, false, false).forEach((slot, index) => {
        slots[laneKey('top', kept[index])] = slot
      })
    }
    const belowLane = laneElement('top2')
    if (belowLane) {
      const below = top.filter((id) => secondRow.has(id))
      fit(below, belowLane.clientWidth, false).forEach((slot, index) => {
        slots[laneKey('top2', below[index])] = slot
      })
    }

    const same =
      previous.secondRow.size === secondRow.size &&
      [...secondRow].every((id) => previous.secondRow.has(id)) &&
      Object.keys(slots).length === Object.keys(previous.slots).length &&
      Object.entries(slots).every(([key, value]) => {
        const old = previous.slots[key]
        return (
          value !== undefined &&
          old !== undefined &&
          old.start === value.start &&
          old.cap === value.cap
        )
      })
    if (!same) setLayout({ slots, secondRow })
  }, [])

  useLayoutEffect(measure)
  useEffect(() => {
    const observer = new ResizeObserver(measure)
    document.querySelectorAll('.bar-lane').forEach((lane) => observer.observe(lane))
    return () => observer.disconnect()
  }, [measure])
  return layout
}
