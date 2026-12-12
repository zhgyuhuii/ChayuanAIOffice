// LOCAL(R51): 工具条拖拽手势——按住工具条的抓手把它带离原位：靠近画布四边时该边
// 车道高亮并给出落位预览，松手即停靠；在画布中间松手则悬浮。交互照 DockShell：
// 4px 起拖阈值、56px 边缘热区、Esc 取消。指针事件挂在 window 上，捕获落在画布
// 容器上（工具条在「车道槽位」与「幽灵」之间换父节点，抓在自己身上会丢捕获）。
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import {
  BAR_IDS,
  BAR_MARGIN,
  BAR_STORAGE_KEY,
  DRAG_THRESHOLD,
  clampFloat,
  edgeAt,
  isVertical,
  laneOffset,
  laneOrder,
  parseBars,
  serializeBars,
  type BarDrag,
  type BarEdge,
  type BarId,
  type BarPlacements,
} from './bars'

interface Session {
  id: BarId
  pointerId: number
  startX: number
  startY: number
  /** pointer offset from the bar's top-left corner at press time */
  grabDX: number
  grabDY: number
  /** where along the bar it was grabbed (0 = leading end) */
  fraction: number
  /** main-axis / cross-axis size at press time */
  length: number
  thickness: number
  vertical: boolean
  active: boolean
}

/** leading edge (workspace coordinates) of a lane's stacking area */
function laneStart(edge: BarEdge, area: DOMRect): number {
  // the placeholder already sits in the lane the bar will land in (the top lane
  // may have handed it down to the row below the title pills)
  const lane =
    document.querySelector<HTMLElement>('.bar-slot.is-placeholder')?.parentElement ??
    document.querySelector<HTMLElement>(`.bar-lane.lane-${edge}`)
  if (!lane) return 0
  const rect = lane.getBoundingClientRect()
  const along = edge === 'left' || edge === 'right' ? rect.top - area.top : rect.left - area.left
  // the bottom lane leads with the hint chip: bars stack behind it
  if (edge === 'bottom') {
    const hint = lane.querySelector<HTMLElement>('.tool-hint')
    if (hint) return along + hint.getBoundingClientRect().width + BAR_MARGIN
  }
  return along
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function useBarDock(
  areaRef: RefObject<HTMLElement | null>,
  /** workspace y where floating is allowed (the title pills row is reserved) */
  topInset: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage(),
) {
  const [bars, setBars] = useState<BarPlacements>(() =>
    parseBars(storage?.getItem(BAR_STORAGE_KEY) ?? null),
  )
  const barsRef = useRef(bars)
  barsRef.current = bars
  const [drag, setDrag] = useState<BarDrag | null>(null)
  /** mirror of `drag` for the drop handler — read once, committed once */
  const dragRef = useRef<BarDrag | null>(null)
  const session = useRef<Session | null>(null)
  /** window listeners of the live drag (removed by identity, so they live in a ref) */
  const listeners = useRef<{
    move: (event: PointerEvent) => void
    up: (event: Event) => void
    cancel: () => void
    onKey: (event: KeyboardEvent) => void
  } | null>(null)
  const topInsetRef = useRef(topInset)
  topInsetRef.current = topInset
  /** floating bars in touch order: last raised paints on top */
  const [raised, setRaised] = useState<BarId[]>([])

  useEffect(() => {
    try {
      storage?.setItem(BAR_STORAGE_KEY, serializeBars(bars))
    } catch {
      /* storage blocked: the layout lasts for the session */
    }
  }, [bars, storage])

  const areaSize = () => {
    const rect = areaRef.current?.getBoundingClientRect()
    return rect ? { rect, width: rect.width, height: rect.height } : null
  }

  /** pull floating bars back inside the workspace (window shrank, bar flipped) */
  const clampFloats = useCallback(() => {
    const size = areaSize()
    if (!size) return
    setBars((prev) => {
      let next: BarPlacements | null = null
      for (const id of BAR_IDS) {
        const placement = prev[id]
        if (placement.position !== 'float') continue
        const element = areaRef.current?.querySelector<HTMLElement>(`[data-bar-slot="${id}"]`)
        if (!element) continue
        const box = element.getBoundingClientRect()
        const at = clampFloat(
          placement.x,
          placement.y,
          box.width,
          box.height,
          size,
          topInsetRef.current,
        )
        if (at.x !== placement.x || at.y !== placement.y)
          next = { ...(next ?? prev), [id]: { ...placement, ...at } }
      }
      return next ?? prev
    })
  }, [areaRef])

  useEffect(() => {
    const element = areaRef.current
    if (!element) return
    const observer = new ResizeObserver(() => clampFloats())
    observer.observe(element)
    return () => observer.disconnect()
  }, [areaRef, clampFloats])

  /** idempotent end of the gesture: tears the listeners down, commits the shown intent */
  const finish = useCallback(
    (event: PointerEvent | undefined, commit: boolean) => {
      const current = session.current
      if (!current || (event && event.pointerId !== current.pointerId)) return
      session.current = null
      const attached = listeners.current
      listeners.current = null
      if (attached) {
        window.removeEventListener('pointermove', attached.move)
        window.removeEventListener('pointerup', attached.up)
        window.removeEventListener('pointercancel', attached.cancel)
        window.removeEventListener('blur', attached.up)
        window.removeEventListener('keydown', attached.onKey, true)
      }
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      try {
        areaRef.current?.releasePointerCapture(current.pointerId)
      } catch {
        /* capture was best-effort */
      }
      const view = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (!commit || !current.active || !view) return
      if (view.edge) {
        const edge = view.edge
        setBars((prev) => ({
          ...prev,
          [current.id]: {
            ...prev[current.id],
            position: edge,
            offset: view.offset,
            vertical: edge === 'left' || edge === 'right',
          },
        }))
        return
      }
      // floating drop: the ghost's measured size, or the press-time box if it
      // was never painted
      const box = areaRef.current?.querySelector('.bar-ghost')?.getBoundingClientRect()
      const size = areaSize()
      const at = clampFloat(
        view.x,
        view.y,
        box?.width ?? (view.vertical ? current.thickness : current.length),
        box?.height ?? (view.vertical ? current.length : current.thickness),
        size ?? { width: view.x + 1, height: view.y + 1 },
        topInsetRef.current,
      )
      setBars((prev) => ({
        ...prev,
        [current.id]: { ...prev[current.id], position: 'float', ...at },
      }))
    },
    [areaRef],
  )

  const move = useCallback(
    (event: PointerEvent) => {
      const current = session.current
      if (!current || event.pointerId !== current.pointerId) return
      if (
        !current.active &&
        Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < DRAG_THRESHOLD
      )
        return
      const size = areaSize()
      if (!size) return
      if (!current.active) {
        current.active = true
        document.body.style.cursor = 'grabbing'
        document.body.style.userSelect = 'none'
      }
      const point = { x: event.clientX - size.rect.left, y: event.clientY - size.rect.top }
      const edge = edgeAt(point, size)
      // the grab stays under the pointer; along the stacking axis the length is
      // the same whichever way the bar is laid out (square buttons)
      const along = edge === 'left' || edge === 'right' ? point.y : point.x
      const view: BarDrag = {
        id: current.id,
        edge,
        vertical: edge ? edge === 'left' || edge === 'right' : current.vertical,
        offset: edge
          ? laneOffset(along, laneStart(edge, size.rect), current.fraction, current.length)
          : 0,
        x: point.x - current.grabDX,
        y: point.y - current.grabDY,
      }
      dragRef.current = view
      setDrag(view)
    },
    [areaRef],
  )

  // `pointerup` and window `blur` both land here: a release swallowed by native
  // chrome must still commit the bar where it was last shown
  const up = useCallback(
    (event: Event) => finish(event instanceof PointerEvent ? event : undefined, true),
    [finish],
  )
  const cancel = useCallback(() => finish(undefined, false), [finish])
  const onKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      cancel()
    },
    [cancel],
  )

  // unmounted mid-drag: drop the listeners, keep the resting layout
  useEffect(
    () => () => {
      session.current = null
      const attached = listeners.current
      listeners.current = null
      if (!attached) return
      window.removeEventListener('pointermove', attached.move)
      window.removeEventListener('pointerup', attached.up)
      window.removeEventListener('pointercancel', attached.cancel)
      window.removeEventListener('blur', attached.up)
      window.removeEventListener('keydown', attached.onKey, true)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    },
    [],
  )

  const gripProps = (id: BarId) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || session.current) return
      const area = areaRef.current
      const bar = (event.currentTarget as HTMLElement).closest<HTMLElement>('.bar')
      if (!area || !bar) return
      // no text selection / focus shift while carrying a bar
      event.preventDefault()
      setRaised((list) => [...list.filter((item) => item !== id), id])
      const rect = bar.getBoundingClientRect()
      const vertical = isVertical(barsRef.current[id])
      session.current = {
        id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        grabDX: event.clientX - rect.left,
        grabDY: event.clientY - rect.top,
        fraction:
          (vertical ? event.clientY - rect.top : event.clientX - rect.left) /
          Math.max(1, vertical ? rect.height : rect.width),
        length: vertical ? rect.height : rect.width,
        thickness: vertical ? rect.width : rect.height,
        vertical,
        active: false,
      }
      try {
        area.setPointerCapture(event.pointerId)
      } catch {
        /* capture is best-effort */
      }
      const next = { move, up, cancel, onKey }
      listeners.current = next
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
      // the release landed on native chrome — commit where the bar was last shown
      window.addEventListener('blur', up)
      window.addEventListener('keydown', onKey, true)
    },
  })

  /** floating only: swap the stacking axis of a bar in place */
  const flip = (id: BarId) => {
    setBars((prev) => ({ ...prev, [id]: { ...prev[id], vertical: !prev[id].vertical } }))
    requestAnimationFrame(clampFloats)
  }

  const lane = (edge: BarEdge) =>
    laneOrder(
      bars,
      edge,
      drag ? { id: drag.id, offset: drag.edge === edge ? drag.offset : -1 } : undefined,
    )

  return {
    bars,
    drag,
    /** lane armed by the pointer while dragging */
    hot: drag?.edge ?? null,
    lane,
    gripProps,
    flip,
    /** paint order of floating bars (index in the array = stacking level) */
    raised,
  }
}
