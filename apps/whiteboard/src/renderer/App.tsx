import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import {
  ChayuanAiMark,
  DockShell,
  aiPanelInitiallyOpen,
  rememberAiPanelOpen,
  useAiSidebarEnabled,
  type DockLayoutState,
  type DockLabels,
} from '@chaoffice/ui'
import { type Board, type FormulaShape, type Point, type Shape } from '../shared/board'
import type { Snapshot, WhiteboardApi } from '../shared/api'
import {
  bounds,
  boxBetween,
  fitTo,
  overlaps,
  worldPoint,
  zoomAt,
  type Box,
  type Camera,
} from './geometry'
import { Icon, type IconName } from './icons'
import { ShapeView } from './ShapeView'
import { AiPanel } from './ai/AiPanel'
import { makeReplyShapes, type BoardReply } from './ai/board-assistant'
import { Bar } from './dock/Bar'
import { BAR_IDS, TITLE_ROW, freeArea, type BarEdge, type BarId } from './dock/bars'
import { popupStyle, type AnchorRect } from './dock/popup'
import { useBarDock } from './dock/useBarDock'
import { laneKey, useLaneLayout, type LaneName } from './dock/useLaneLayout'
import { FormulaEditor } from './formula/FormulaEditor'
import { DEFAULT_FORMULA_INK, formulaEditorStyle } from './formula/edit'
import { makeT } from './i18n'

const tools = [
  ['select', 'V', 'Select', '选择'],
  ['hand', 'H', 'Pan', '平移'],
  ['note', 'N', 'Sticky note', '便签'],
  ['text', 'T', 'Text', '文本'],
  ['rectangle', 'R', 'Rectangle', '矩形'],
  ['ellipse', 'O', 'Ellipse', '椭圆'],
  ['arrow', 'A', 'Arrow', '箭头'],
  ['pen', 'P', 'Draw', '画笔'],
  ['eraser', 'E', 'Eraser', '橡皮擦'],
  ['frame', 'F', 'Frame', '画框'],
  ['comment', 'C', 'Comment', '评论'],
  ['formula', 'G', 'Formula', '公式'],
] as const
type Tool = (typeof tools)[number][0] | 'diamond'
type Panel =
  | 'commands'
  | 'objects'
  | 'comments'
  | 'find'
  | 'frames'
  | 'map'
  | 'timer'
  | 'templates'
  | 'shapes'
  | 'preferences'
  | 'export'
  | 'more'
  | 'help'
type Grid = 'dots' | 'lines' | 'none'

const palette = [
  '#fef08a',
  '#fecdd3',
  '#bfdbfe',
  '#bbf7d0',
  '#e9d5ff',
  '#ffffff',
  '#253247',
  '#0869d6',
  '#ef4444',
]
const resetCamera: Camera = { x: 0, y: 0, zoom: 1 }
/** DockShell layout of the AI panel (per app key, like the other editors) */
export const AI_DOCK_KEY = 'aiwhiteboard.dock'
/** the bar (or the header pill) a popup opens from */
type Anchor = BarId | 'header'

interface Gesture {
  pointer: number
  start: Point
  screen: Point
  camera: Camera
  before: Board
  selected: Set<string>
  kind: 'pan' | 'move' | 'resize' | 'marquee' | 'erase' | 'draw'
  tool: Tool
  id: string
  points: Point[]
  next?: Shape[]
  hit?: Shape
  /** drawing ink captured at gesture start (pen/arrow stroke color) */
  ink: string
}

interface Edit {
  target: string
  before: Board
}

function newShape(
  tool: Tool,
  id: string,
  start: Point,
  end: Point,
  points: Point[],
  /** pen/arrow stroke color; defaults to the historical ink (shapes other than pen/arrow ignore it) */
  ink = '#253247',
): Shape {
  if (tool === 'arrow' || tool === 'pen') {
    const path = tool === 'arrow' ? [start, end] : points
    const rectangle = bounds(path.map((p) => ({ ...p, width: 1, height: 1 })))
    return {
      ...rectangle,
      id,
      type: tool,
      color: ink,
      points: path.map((p) => ({ x: p.x - rectangle.x, y: p.y - rectangle.y })),
    }
  }
  const type = tool === 'select' || tool === 'hand' || tool === 'eraser' ? 'rectangle' : tool
  const isClick = Math.hypot(start.x - end.x, start.y - end.y) < 5
  // a formula opens blank: the editor follows at once and sizes it on apply
  if (type === 'formula')
    return {
      ...(isClick ? { ...start, width: 240, height: 72 } : boxBetween(start, end)),
      id,
      type,
      color: DEFAULT_FORMULA_INK,
      latex: '',
    }
  const width = type === 'frame' ? 500 : type === 'note' ? 180 : type === 'text' ? 270 : 150
  const height = type === 'frame' ? 300 : type === 'note' ? 150 : type === 'text' ? 55 : 100
  return {
    ...(isClick ? { ...start, width, height } : boxBetween(start, end)),
    id,
    type,
    color: type === 'note' ? palette[0] : type === 'comment' ? palette[2] : '#ffffff',
    text: '',
  }
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function imageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}

function readDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function Button({
  icon,
  label,
  action,
  pressed,
  disabled,
}: {
  icon: IconName
  label: string
  action(): void
  pressed?: boolean
  disabled?: boolean
}) {
  return (
    <button
      className="icon-button"
      type="button"
      title={label}
      aria-label={label}
      onClick={action}
      aria-pressed={pressed}
      disabled={disabled}
    >
      <Icon name={icon} />
    </button>
  )
}

/** the wide layout floats the title pills over the canvas; the narrow one stacks them */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const change = () => setMatches(list.matches)
    list.addEventListener('change', change)
    return () => list.removeEventListener('change', change)
  }, [query])
  return matches
}

export function App({ initial, api }: { initial: Snapshot; api: WhiteboardApi }) {
  // LOCAL(2026-12-12, main@58ba07ded): 界面文字 23 语——t() 按界面语言查 ./i18n 词表（上游为 zh/en 二选一）。
  // 上游若给 t 增加多语参数可撤回本行；t(en, cn) 签名不变期间保留。
  const t = useMemo(() => makeT(initial.language), [initial.language])
  const [board, setBoard] = useState(initial.board)
  const current = useRef(initial.board)
  const saved = useRef(initial.board)
  const [hasSaved, setHasSaved] = useState(Boolean(initial.path))
  const dirty = saved.current !== board
  const undo = useRef<Board[]>([])
  const redo = useRef<Board[]>([])
  const [tool, setTool] = useState<Tool>('select')
  /** current drawing ink: picked in the color strip / selection tools, used by the next pen or arrow stroke */
  const [ink, setInk] = useState('#253247')
  const [camera, setCamera] = useState(resetCamera)
  const [selection, setSelection] = useState(new Set<string>())
  const [preview, setPreview] = useState<Shape[] | null>(null)
  const [marquee, setMarquee] = useState<Box>()
  const [editing, setEditing] = useState<Edit>()
  const [panel, setPanel] = useState<Panel>()
  const [aiOpen, setAiOpen] = useState(() => aiPanelInitiallyOpen('whiteboard.showAi'))
  const aiSidebarEnabled = useAiSidebarEnabled(setAiOpen)
  useEffect(() => rememberAiPanelOpen('whiteboard.showAi', aiOpen), [aiOpen])
  const [aiDock, setAiDock] = useState<DockLayoutState | null>(null)
  const shell = useRef<HTMLDivElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const wide = useMediaQuery('(min-width: 761px)')
  // four toolbars (tools / history / navigation / zoom) dock on any canvas edge or float
  const dock = useBarDock(workspace, wide ? TITLE_ROW : 8)
  // when a lane is overfull only its longest bar gives way (inline max length per slot)
  // per-lane placement: measured lengths → resolved start / cap for every docked bar
  const laneLayout = useLaneLayout(
    {
      left: dock.lane('left'),
      right: dock.lane('right'),
      top: dock.lane('top'),
      bottom: dock.lane('bottom'),
    },
    dock.bars,
  )
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null)
  const [query, setQuery] = useState('')
  const [grid, setGrid] = useState<Grid>('dots')
  const [snap, setSnap] = useState(false)
  const [space, setSpace] = useState(false)
  const [present, setPresent] = useState(false)
  const [timerEnd, setTimerEnd] = useState<number>()
  const [remaining, setRemaining] = useState(0)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [, refreshStatus] = useState(0)
  const surface = useRef<SVGSVGElement>(null)
  const scene = useRef<SVGGElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const gesture = useRef<Gesture | undefined>(undefined)
  const clipboard = useRef<Shape[]>([])
  const lastClick = useRef<{ id: string; time: number; point: Point } | undefined>(undefined)
  const sentTitle = useRef<Board | undefined>(undefined)
  const sentForSave = useRef<Board | undefined>(undefined)
  const activeSave = useRef<Promise<void> | undefined>(undefined)
  const shapes = preview ?? board.shapes
  const selected = shapes.filter((shape) => selection.has(shape.id))
  const editor = editing && shapes.find((shape) => shape.id === editing.target && 'text' in shape)
  const formula =
    editing &&
    shapes.find(
      (shape): shape is FormulaShape => shape.id === editing.target && shape.type === 'formula',
    )
  const selectedBox = selected.length ? bounds(selected) : undefined
  const screenPoint = (x: number, y: number) => {
    const rect = surface.current?.getBoundingClientRect()
    return { x: x - (rect?.left ?? 0), y: y - (rect?.top ?? 0) }
  }
  const center = () => ({
    x: (surface.current?.clientWidth ?? 0) / 2,
    y: (surface.current?.clientHeight ?? 0) / 2,
  })

  function update(next: Board) {
    if (next === current.current) return
    current.current = next
    setBoard(next)
    api.update(next)
  }

  function history(before: Board) {
    undo.current = [...undo.current.slice(-79), before]
    redo.current = []
  }

  function commit(next: Board) {
    history(current.current)
    update(next)
  }

  function insertAiReply(reply: BoardReply): boolean {
    const boardBounds = bounds(current.current.shapes)
    const origin = current.current.shapes.length
      ? { x: boardBounds.x + boardBounds.width + 72, y: boardBounds.y }
      : worldPoint(center(), camera)
    const generated = makeReplyShapes(reply, origin, () => crypto.randomUUID())
    if (!generated.length || current.current.shapes.length + generated.length > 5000) {
      setError(
        t(
          'The generated objects could not fit on this board.',
          '生成的对象无法加入白板，白板最多可容纳 5,000 个对象。',
        ),
      )
      return false
    }
    commitShapes([...current.current.shapes, ...generated])
    setSelection(new Set(generated.map((item) => item.id)))
    // fit the new objects into the part of the canvas a floating AI panel leaves free
    const svg = surface.current
    if (svg) {
      const rect = svg.getBoundingClientRect()
      const panel = shell.current?.querySelector('.dockshell-panel')?.getBoundingClientRect()
      const obstacle =
        aiDock?.position === 'float' && panel
          ? {
              x: panel.left - rect.left,
              y: panel.top - rect.top,
              width: panel.width,
              height: panel.height,
            }
          : null
      const free = freeArea(
        { x: 0, y: 0, width: svg.clientWidth, height: svg.clientHeight },
        obstacle,
      )
      const next = fitTo(
        bounds(generated),
        Math.max(120, free.width - 48),
        Math.max(120, free.height - 48),
      )
      setCamera({ ...next, x: next.x + free.x + 24, y: next.y + free.y + 24 })
    }
    return true
  }

  function commitShapes(next: Shape[]) {
    if (next.length > 5000) {
      setError(t('This board can hold up to 5,000 objects.', '每个白板最多可包含 5,000 个对象。'))
      return
    }
    commit({ ...current.current, shapes: next })
  }

  function undoRedo(forward: boolean) {
    const source = forward ? redo.current : undo.current
    const target = forward ? undo.current : redo.current
    const next = source.pop()
    if (!next) return
    target.push(current.current)
    setSelection(new Set())
    update(next)
  }

  function startEdit(shape: Shape) {
    setEditing({ target: shape.id, before: current.current })
  }

  /** live LaTeX of the formula being edited (the board is the draft, `before` is the rollback point) */
  function editFormula(latex: string) {
    if (!editing) return
    update({
      ...current.current,
      shapes: current.current.shapes.map((item) =>
        item.id === editing.target && item.type === 'formula' ? { ...item, latex } : item,
      ),
    })
  }

  function resizeFormula(width: number, height: number) {
    const item = current.current.shapes.find(
      (shape): shape is FormulaShape =>
        editing !== undefined && shape.id === editing.target && shape.type === 'formula',
    )
    // same box = nothing to do (the editor reports the size on every conversion)
    if (!item || (item.width === width && item.height === height)) return
    update({
      ...current.current,
      shapes: current.current.shapes.map((shape) =>
        shape.id === item.id ? { ...shape, width, height } : shape,
      ),
    })
  }

  function applyFormulaEdit() {
    if (!editing) return
    const target = current.current.shapes.find((shape) => shape.id === editing.target)
    // a formula emptied out is removed — an empty box on the board is noise
    const removed = target?.type === 'formula' && !target.latex.trim()
    const next = removed
      ? {
          ...current.current,
          shapes: current.current.shapes.filter((shape) => shape.id !== editing.target),
        }
      : current.current
    if (editing.before !== next) {
      history(editing.before)
      update(next)
      refreshStatus((v) => v + 1)
    }
    if (removed) setSelection(new Set())
    setEditing(undefined)
  }

  function cancelFormulaEdit() {
    if (!editing) return
    update(editing.before)
    setEditing(undefined)
  }

  function deleteFormula() {
    if (!editing) return
    const id = editing.target
    commitShapes(current.current.shapes.filter((shape) => shape.id !== id))
    setSelection(new Set())
    setEditing(undefined)
  }

  function stopTextEdit(cancel = false) {
    if (!editing) return
    if (cancel) update(editing.before)
    else if (editing.before !== current.current) {
      history(editing.before)
      refreshStatus((v) => v + 1)
    }
    setEditing(undefined)
  }

  const save = useCallback(
    (copy = false) => {
      if (activeSave.current) return activeSave.current
      const snapshot = current.current
      sentForSave.current = snapshot
      activeSave.current = api
        .save(copy)
        .then((success) => {
          if (success) {
            saved.current = snapshot
            setHasSaved(true)
            refreshStatus((v) => v + 1)
          }
        })
        .catch((reason: unknown) => setError(t.error(reason)))
        .finally(() => {
          sentForSave.current = undefined
          activeSave.current = undefined
        })
      return activeSave.current
    },
    [api, t],
  )

  useEffect(() => {
    const unregisterSave = api.onSaveRequested((copy) => void save(copy))
    const unregisterSaved = api.onSaved(() => {
      saved.current = sentForSave.current ?? current.current
      setHasSaved(true)
      refreshStatus((v) => v + 1)
    })
    return () => {
      unregisterSave()
      unregisterSaved()
    }
  }, [api, save])

  useEffect(() => {
    if (!timerEnd) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000)))
    tick()
    const interval = window.setInterval(tick, 250)
    return () => window.clearInterval(interval)
  }, [timerEnd])

  function zoom(factor: number) {
    const point = center()
    setCamera((last) => zoomAt(last, point, last.zoom * factor))
  }

  function fit(items = current.current.shapes) {
    const svg = surface.current
    if (!svg) return
    setCamera(items.length ? fitTo(bounds(items), svg.clientWidth, svg.clientHeight) : resetCamera)
  }

  useEffect(() => {
    if (initial.board.shapes.length) fit(initial.board.shapes)
    const svg = surface.current
    if (!svg) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
        setCamera((last) => ({ ...last, x: last.x - (event.deltaX || event.deltaY) }))
      } else {
        const point = screenPoint(event.clientX, event.clientY)
        setCamera((last) => zoomAt(last, point, last.zoom * Math.exp(-event.deltaY * 0.0015)))
      }
    }
    const release = () => setSpace(false)
    svg.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('blur', release)
    return () => {
      svg.removeEventListener('wheel', wheel)
      window.removeEventListener('blur', release)
    }
  }, [initial.board.shapes])

  function chooseTool(next: Tool) {
    setPanel(undefined)
    setTool(next)
  }

  /** popups open next to whatever launched them: a toolbar, or the header pill */
  function togglePanel(next: Panel, from: Anchor = 'header') {
    if (panel !== next) {
      const area = workspace.current?.getBoundingClientRect()
      const element =
        from === 'header'
          ? shell.current?.querySelector('.header-actions')
          : workspace.current?.querySelector(`[data-bar="${from}"]`)
      const rect = element?.getBoundingClientRect()
      setAnchorRect(
        rect && area
          ? {
              left: rect.left - area.left,
              top: rect.top - area.top,
              right: rect.right - area.left,
              bottom: rect.bottom - area.top,
            }
          : null,
      )
    }
    setQuery('')
    setPanel((last) => (last === next ? undefined : next))
  }

  function removeSelection() {
    if (!selection.size) return
    commitShapes(current.current.shapes.filter((shape) => !selection.has(shape.id)))
    setSelection(new Set())
  }

  function duplicate(items: Shape[]) {
    if (!items.length) return
    const copies = items.map((shape) => ({
      ...shape,
      id: crypto.randomUUID(),
      x: shape.x + 24,
      y: shape.y + 24,
    }))
    commitShapes([...current.current.shapes, ...copies])
    setSelection(new Set(copies.map((shape) => shape.id)))
  }

  async function insertImage(file: File, location = worldPoint(center(), camera)) {
    try {
      if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error(
          t(
            'Choose a PNG, JPEG, GIF or WebP image under 8 MB.',
            '请选择小于 8 MB 的 PNG、JPEG、GIF 或 WebP 图片。',
          ),
        )
      }
      const src = await readDataUrl(file)
      const image = await imageFromUrl(src)
      const scale = Math.min(1, 400 / Math.max(image.naturalWidth, image.naturalHeight))
      const shape: Shape = {
        id: crypto.randomUUID(),
        type: 'image',
        color: '#ffffff',
        ...location,
        src,
        width: image.naturalWidth * scale,
        height: image.naturalHeight * scale,
      }
      commitShapes([...current.current.shapes, shape])
      setSelection(new Set([shape.id]))
      chooseTool('select')
    } catch (reason) {
      setError(t.error(reason))
    }
  }

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,[contenteditable]')
      )
        return
      const file = Array.from(event.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith('image/'),
      )
      if (file) {
        event.preventDefault()
        void insertImage(file)
        return
      }
      const text = event.clipboardData?.getData('text/plain')
      if (
        clipboard.current.length &&
        (!text ||
          text === clipboard.current.map((item) => ('text' in item ? item.text : '')).join('\n'))
      ) {
        event.preventDefault()
        duplicate(clipboard.current)
      } else if (text) {
        event.preventDefault()
        const at = worldPoint(center(), camera)
        const shape = {
          ...newShape('text', crypto.randomUUID(), at, at, []),
          text: text.slice(0, 20000),
        } as Shape
        commitShapes([...current.current.shapes, shape])
        setSelection(new Set([shape.id]))
      }
    }
    const keyDown = (event: KeyboardEvent) => {
      const editingInput =
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable]')
      const key = event.key.toLowerCase()
      const primary = event.ctrlKey || event.metaKey
      if (primary && key === 's') {
        event.preventDefault()
        void save(event.shiftKey)
        return
      }
      if (event.key === 'Escape') {
        if (event.defaultPrevented) return
        setPanel(undefined)
        setPresent(false)
        if (event.target instanceof Element && event.target.closest('.whiteboard-ai')) {
          setAiOpen(false)
        }
        return
      }
      if (
        editingInput ||
        present ||
        (event.target instanceof HTMLElement && event.target.closest('button') && key === ' ')
      )
        return
      if (key === ' ') {
        event.preventDefault()
        setSpace(true)
        return
      }
      if (primary) {
        if (key === 'z' || key === 'y') undoRedo(event.shiftKey || key === 'y')
        else if (key === 'f' || key === 'k') togglePanel(key === 'f' ? 'find' : 'commands')
        else if (key === 'a') setSelection(new Set(current.current.shapes.map((item) => item.id)))
        else if (key === 'd') duplicate(selected)
        else if (key === 'c' || key === 'x') {
          if (!selected.length) return
          clipboard.current = selected
          void navigator.clipboard
            .writeText(selected.map((item) => ('text' in item ? item.text : '')).join('\n'))
            .catch(() => {})
          if (key === 'x') removeSelection()
        } else return
        event.preventDefault()
        return
      }
      if (event.altKey) return
      if (key === 'delete' || key === 'backspace') {
        event.preventDefault()
        removeSelection()
        return
      }
      if (key === 'enter' && selected.length === 1) {
        startEdit(selected[0])
        return
      }
      if (key.startsWith('arrow') && selected.length) {
        event.preventDefault()
        const amount = event.shiftKey ? 10 : 1
        const x = key === 'arrowleft' ? -amount : key === 'arrowright' ? amount : 0
        const y = key === 'arrowup' ? -amount : key === 'arrowdown' ? amount : 0
        commitShapes(
          current.current.shapes.map((item) =>
            selection.has(item.id) ? { ...item, x: item.x + x, y: item.y + y } : item,
          ),
        )
        return
      }
      if (key === 'm') {
        togglePanel('map')
        return
      }
      if (key === '+' || key === '=') {
        zoom(1.2)
        return
      }
      if (key === '-') {
        zoom(1 / 1.2)
        return
      }
      if (key === '0') {
        fit()
        return
      }
      const shortcut = tools.find((entry) => entry[1].toLowerCase() === key)
      if (shortcut) chooseTool(shortcut[0])
    }
    const keyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') setSpace(false)
    }
    window.addEventListener('paste', paste)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    return () => {
      window.removeEventListener('paste', paste)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
    }
  })

  function pointerStart(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.button > 1 || gesture.current) return
    // clicking the canvas outside the formula editor keeps what was typed (same as text editing)
    if (formula) applyFormulaEdit()
    const screen = screenPoint(event.clientX, event.clientY)
    const point = worldPoint(screen, camera)
    const target = event.target as Element
    const hit = current.current.shapes.find(
      (item) => item.id === target.closest('[data-shape]')?.getAttribute('data-shape'),
    )
    const pan = tool === 'hand' || space || event.button === 1 || present
    const kind = pan
      ? 'pan'
      : tool === 'eraser'
        ? 'erase'
        : tool !== 'select'
          ? 'draw'
          : target.hasAttribute('data-resize')
            ? 'resize'
            : hit
              ? 'move'
              : 'marquee'
    const additive = event.shiftKey || event.metaKey || event.ctrlKey
    const items = new Set(
      additive || kind === 'resize' || (hit && selection.has(hit.id)) ? selection : [],
    )
    if (kind === 'move' && hit) {
      if (additive && selected.some((item) => item.id === hit.id)) items.delete(hit.id)
      else items.add(hit.id)
      setSelection(items)
    }
    if (kind === 'marquee') setSelection(items)
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      pointer: event.pointerId,
      start: point,
      screen,
      camera,
      before: current.current,
      selected: items,
      kind,
      tool,
      id: crypto.randomUUID(),
      points: [point],
      hit,
      ink,
    }
    if (kind === 'erase' && hit) {
      gesture.current.next = current.current.shapes.filter((item) => item.id !== hit.id)
      setPreview(gesture.current.next)
    }
  }

  function pointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    const state = gesture.current
    if (!state || event.pointerId !== state.pointer) return
    const screen = screenPoint(event.clientX, event.clientY)
    const point = worldPoint(screen, state.camera)
    const snapToGrid = (value: number) => (snap ? Math.round(value / 24) * 24 : value)
    const dx = point.x - state.start.x
    const dy = point.y - state.start.y
    const moved = Math.hypot(dx, dy) * state.camera.zoom > 2
    if (state.kind === 'pan') {
      setCamera({
        ...state.camera,
        x: state.camera.x + screen.x - state.screen.x,
        y: state.camera.y + screen.y - state.screen.y,
      })
    } else if (state.kind === 'marquee') {
      if (moved) setMarquee(boxBetween(state.start, point))
    } else if (state.kind === 'erase') {
      const id = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest('[data-shape]')
        ?.getAttribute('data-shape')
      if (id) state.next = (state.next ?? state.before.shapes).filter((item) => item.id !== id)
    } else if (state.kind === 'draw') {
      if (!moved) return
      if (state.tool === 'pen' && state.points.length < 12000) state.points.push(point)
      const start = { x: snapToGrid(state.start.x), y: snapToGrid(state.start.y) }
      const end = { x: snapToGrid(point.x), y: snapToGrid(point.y) }
      state.next = [
        ...state.before.shapes,
        newShape(state.tool, state.id, start, end, state.points, state.ink),
      ]
    } else if (moved || state.next) {
      state.next = state.before.shapes.map((item) => {
        if (!state.selected.has(item.id)) return item
        if (state.kind === 'move')
          return { ...item, x: snapToGrid(item.x + dx), y: snapToGrid(item.y + dy) }
        const width = Math.max(16, snapToGrid(item.width + dx))
        const height = Math.max(16, snapToGrid(item.height + dy))
        return 'points' in item
          ? {
              ...item,
              width,
              height,
              points: item.points.map((p) => ({
                x: (p.x * width) / item.width,
                y: (p.y * height) / item.height,
              })),
            }
          : { ...item, width, height }
      })
    }
    if (state.next) setPreview(state.next)
  }

  function pointerEnd(event: ReactPointerEvent<SVGSVGElement>, cancel = false) {
    const state = gesture.current
    if (!state || event.pointerId !== state.pointer) return
    const point = worldPoint(screenPoint(event.clientX, event.clientY), state.camera)
    gesture.current = undefined
    setPreview(null)
    setMarquee(undefined)
    if (cancel) return
    if (state.kind === 'move' && state.hit && !state.next) {
      const now = performance.now()
      const click = lastClick.current
      if (
        click?.id === state.hit.id &&
        now - click.time < 450 &&
        Math.hypot(click.point.x - point.x, click.point.y - point.y) * state.camera.zoom < 6
      ) {
        startEdit(state.hit)
        lastClick.current = undefined
      } else {
        lastClick.current = { id: state.hit.id, time: now, point }
      }
    } else {
      lastClick.current = undefined
    }

    if (
      state.kind === 'marquee' &&
      Math.hypot(state.start.x - point.x, state.start.y - point.y) * state.camera.zoom > 3
    ) {
      const rectangle = boxBetween(state.start, point)
      setSelection(
        new Set([
          ...state.selected,
          ...state.before.shapes
            .filter((item) => item.type !== 'frame' && overlaps(rectangle, item))
            .map((item) => item.id),
        ]),
      )
    }
    if (state.kind === 'draw') {
      const offset =
        snap && !state.next
          ? { x: Math.round(state.start.x / 24) * 24, y: Math.round(state.start.y / 24) * 24 }
          : state.start
      const created =
        state.next?.at(-1) ??
        newShape(state.tool, state.id, offset, offset, [
          offset,
          { x: offset.x + 1, y: offset.y + 1 },
        ], state.ink)
      if (!state.next && state.tool === 'arrow') return
      if (current.current.shapes.length >= 5000) return
      commitShapes([...current.current.shapes, created])
      setSelection(new Set([created.id]))
      if (state.tool !== 'pen' && state.tool !== 'arrow') setTool('select')
      if (
        created.type === 'note' ||
        created.type === 'text' ||
        created.type === 'comment' ||
        created.type === 'frame' ||
        created.type === 'formula'
      )
        startEdit(created)
    } else if (state.next) {
      commitShapes(state.next)
      if (state.kind === 'erase') setSelection(new Set())
    }
  }

  async function exportBoard(format: 'svg' | 'png') {
    if (!scene.current) return
    setPanel(undefined)
    const box = bounds(current.current.shapes)
    const width = Math.max(320, box.width + 64)
    const height = Math.max(200, box.height + 64)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', `${box.x - 32} ${box.y - 32} ${width} ${height}`)
    const scale = Math.min(1, 4096 / Math.max(width, height))
    svg.setAttribute('width', String(Math.ceil(width * scale)))
    svg.setAttribute('height', String(Math.ceil(height * scale)))
    const background = document.createElementNS(svg.namespaceURI!, 'rect')
    background.setAttribute('x', String(box.x - 32))
    background.setAttribute('y', String(box.y - 32))
    background.setAttribute('width', String(width))
    background.setAttribute('height', String(height))
    background.setAttribute('fill', 'white')
    svg.append(background, ...Array.from(scene.current.children, (node) => node.cloneNode(true)))
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
    // the theme-aware ink is a CSS variable in the live scene; a standalone file needs the value
    const ink =
      getComputedStyle(document.documentElement).getPropertyValue('--whiteboard-ink').trim() ||
      '#253247'
    svg.setAttribute('style', `--whiteboard-ink: ${ink}`)
    const title = (current.current.title || initial.names.name).replace(/[\\/:*?"<>|]/g, '_')
    if (format === 'svg') {
      download(blob, `${title}.svg`)
      return
    }
    const url = URL.createObjectURL(blob)
    try {
      const image = await imageFromUrl(url)
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas is unavailable.')
      ctx.drawImage(image, 0, 0)
      canvas.toBlob((png) => {
        if (png) download(png, `${title}.png`)
        else setError(t('Could not export PNG.', '无法导出 PNG。'))
      }, 'image/png')
    } catch (reason) {
      setError(t.error(reason))
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  function template(kind: 'brainstorm' | 'kanban' | 'retro') {
    const point = worldPoint(center(), camera)
    const names =
      kind === 'kanban'
        ? [t('To do', '待办'), t('In progress', '进行中'), t('Done', '已完成')]
        : kind === 'retro'
          ? [
              t('What went well', '做得好的事'),
              t('What to improve', '可以改进的事'),
              t('Next actions', '下一步'),
            ]
          : [t('Ideas', '想法'), t('Questions', '问题'), t('Next steps', '下一步')]
    const items: Shape[] = []
    names.forEach((name, index) => {
      const x = point.x - 380 + index * 265
      const y = point.y - 170
      items.push({
        id: crypto.randomUUID(),
        type: 'frame',
        x,
        y,
        width: 245,
        height: 340,
        color: '#ffffff',
        text: name,
      })
      items.push({
        id: crypto.randomUUID(),
        type: 'note',
        x: x + 20,
        y: y + 24,
        width: 160,
        height: 125,
        color: [palette[0], palette[2], palette[3]][index],
        text: '',
      })
    })
    commitShapes([...current.current.shapes, ...items])
    setPanel(undefined)
    fit(items)
  }

  const objectName = (shape: Shape) =>
    ('text' in shape && shape.text) ||
    (shape.type === 'image'
      ? t('Image', '图片')
      : shape.type === 'diamond'
        ? t('Diamond', '菱形')
        : shape.type === 'formula'
          ? shape.latex || t('Formula', '公式')
          : objectToolName(shape.type))
  /** a shape drawn by a tool is listed under the tool's name, in the UI language */
  const objectToolName = (type: string): string => {
    const entry = tools.find((item) => item[0] === type)
    return entry ? t(entry[2], entry[3]) : type
  }
  const list = board.shapes.filter(
    (shape) =>
      (panel !== 'frames' || shape.type === 'frame') &&
      (panel !== 'comments' || shape.type === 'comment') &&
      objectName(shape).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const minimap = bounds(shapes)
  const fullFit = () => {
    setPresent(!present)
    setPanel(undefined)
    fit(
      board.shapes.filter((item) => item.type === 'frame').length
        ? board.shapes.filter((item) => item.type === 'frame')
        : board.shapes,
    )
  }
  const commandRows = tools.filter((entry) =>
    `${entry[1]} ${entry[2]} ${entry[3]}`.toLowerCase().includes(query.toLowerCase()),
  )
  const panelTitle: Record<Panel, string> = {
    commands: t('Command palette', '命令面板'),
    objects: t('Board objects', '白板对象'),
    comments: t('Comments', '评论'),
    find: t('Find on board', '查找白板内容'),
    frames: t('Frames and navigation', '画框导航'),
    map: t('Minimap', '小地图'),
    timer: t('Timer', '计时器'),
    templates: t('Templates', '模板'),
    shapes: t('Shapes', '形状'),
    preferences: t('Grid and snapping', '网格与吸附'),
    export: t('Export board', '导出白板'),
    more: t('More tools', '更多工具'),
    help: t('Keyboard shortcuts', '键盘快捷键'),
  }
  // same wording as the other editors' AI panel (Panel layout menu)
  const dockLabels: DockLabels = {
    panelTitle: t('AI Assistant', 'AI 助手'),
    layoutMenu: t('Panel layout', '面板布局'),
    dockLeft: t('Dock left', '停靠到左侧'),
    dockRight: t('Dock right', '停靠到右侧'),
    dockBottom: t('Dock bottom', '停靠到底部'),
    dockTop: t('Dock top', '停靠到顶部'),
    float: t('Floating window', '悬浮窗口'),
    maximize: t('Maximize panel', '最大化面板'),
    restore: t('Restore panel', '还原面板'),
    collapse: t('Collapse AI panel', '收起 AI 面板'),
  }
  const gripLabel = t(
    'Drag to dock on an edge, or let it float',
    '拖动可停靠到画布四边，或悬浮放置',
  )
  const barLabels: Record<BarId, [string, string]> = {
    tools: ['Drawing tools', '绘图工具'],
    history: ['History and snapping', '撤销与吸附'],
    navigation: ['Board navigation', '白板导航'],
    zoom: ['Zoom', '缩放'],
  }
  const barContent: Record<BarId, ReactNode> = {
    tools: (
      <>
        {tools.map(([key, shortcut, en, cn]) => (
          <Button
            key={key}
            icon={key}
            label={`${t(en, cn)} (${shortcut})`}
            action={() => chooseTool(key)}
            pressed={tool === key}
          />
        ))}
        <span className="divider" />
        <Button
          icon="templates"
          label={panelTitle.templates}
          action={() => togglePanel('templates', 'tools')}
        />
        <Button
          icon="shapes"
          label={panelTitle.shapes}
          action={() => togglePanel('shapes', 'tools')}
        />
        <Button
          icon="image"
          label={t('Add image', '添加图片')}
          action={() => importInput.current?.click()}
        />
        <Button
          icon="add"
          label={t('Add content', '添加内容')}
          action={() => togglePanel('commands', 'tools')}
        />
      </>
    ),
    history: (
      <>
        <Button
          icon="undo"
          label={t('Undo', '撤销')}
          action={() => undoRedo(false)}
          disabled={!undo.current.length}
        />
        <Button
          icon="redo"
          label={t('Redo', '重做')}
          action={() => undoRedo(true)}
          disabled={!redo.current.length}
        />
        <Button
          icon="snap"
          label={t('Snap to grid', '吸附网格')}
          action={() => setSnap(!snap)}
          pressed={snap}
        />
      </>
    ),
    navigation: (
      <>
        <Button
          icon="timer"
          label={panelTitle.timer}
          action={() => togglePanel('timer', 'navigation')}
          pressed={panel === 'timer'}
        />
        {timerEnd !== undefined && (
          <button className="timer-badge" onClick={() => togglePanel('timer', 'navigation')}>
            {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
          </button>
        )}
        {aiSidebarEnabled && (
          <button
            className="icon-button"
            type="button"
            title={t('Chayuan AI', '察元 AI')}
            aria-label={t('Chayuan AI', '察元 AI')}
            aria-pressed={aiOpen}
            onClick={() => {
              setPanel(undefined)
              setAiOpen((value) => !value)
            }}
          >
            <ChayuanAiMark size={20} />
          </button>
        )}
        <Button
          icon="comment"
          label={panelTitle.comments}
          action={() => togglePanel('comments', 'navigation')}
        />
        <Button
          icon="search"
          label={panelTitle.find}
          action={() => togglePanel('find', 'navigation')}
        />
        <Button icon="map" label={panelTitle.map} action={() => togglePanel('map', 'navigation')} />
        <Button
          icon="frame"
          label={panelTitle.frames}
          action={() => togglePanel('frames', 'navigation')}
        />
        <Button
          icon="list"
          label={panelTitle.objects}
          action={() => togglePanel('objects', 'navigation')}
        />
        <Button icon="present" label={t('Presentation', '演示')} action={fullFit} />
      </>
    ),
    zoom: (
      <>
        <Button icon="frame" label={t('Fit board to screen', '适应屏幕')} action={() => fit()} />
        <span className="divider" />
        <Button icon="minus" label={t('Zoom out', '缩小')} action={() => zoom(1 / 1.2)} />
        <button
          className="zoom-label"
          title={t('Reset zoom to 100%', '重置为 100%')}
          onClick={() => setCamera((last) => zoomAt(last, center(), 1))}
        >
          {Math.round(camera.zoom * 100)}%
        </button>
        <Button icon="plus" label={t('Zoom in', '放大')} action={() => zoom(1.2)} />
        <span className="divider" />
        <Button icon="help" label={panelTitle.help} action={() => togglePanel('help', 'zoom')} />
      </>
    ),
  }
  const renderBar = (id: BarId, vertical: boolean, floating = false) => (
    <Bar
      id={id}
      vertical={vertical}
      floating={floating}
      label={t(barLabels[id][0], barLabels[id][1])}
      gripLabel={gripLabel}
      flipLabel={
        vertical ? t('Switch to horizontal', '切换为横排') : t('Switch to vertical', '切换为竖排')
      }
      onGripDown={dock.gripProps(id).onPointerDown}
      onFlip={() => dock.flip(id)}
    >
      {barContent[id]}
    </Bar>
  )
  /** a bar resting in a lane; the carried bar shows here as its drop preview */
  /** a bar resting in `lane`; the carried bar shows here as its drop preview */
  const slot = (id: BarId, lane: LaneName, placeholder = false) => {
    const placement = dock.bars[id]
    const view = placeholder ? dock.drag : null
    const offset = view ? view.offset : placement.offset
    const vertical = lane === 'left' || lane === 'right'
    const placed = laneLayout.slots[laneKey(lane, id)]
    // before the first measurement lands (one commit), fall back to the raw offset
    const lead = placed?.start ?? (offset === 'end' ? undefined : offset)
    return (
      <div
        key={id}
        data-bar-slot={id}
        className={`bar-slot${view ? ' is-placeholder' : ''}${placed?.cap != null ? ' is-capped' : ''}`}
        style={
          {
            ...(vertical
              ? {
                  top: lead,
                  left: lane === 'left' ? 0 : undefined,
                  right: lane === 'right' ? 0 : undefined,
                }
              : { left: lead, right: lead === undefined ? 0 : undefined }),
            ...(placed?.cap != null
              ? vertical
                ? { maxHeight: placed.cap }
                : { maxWidth: placed.cap }
              : {}),
          } as CSSProperties
        }
      >
        {renderBar(id, vertical)}
      </div>
    )
  }
  const laneSlots = (edge: BarEdge) =>
    dock.lane(edge).map((id) => slot(id, edge, dock.drag?.id === id))
  // top lane: bars that fit go between the title pills, the rest drop to the row below
  const topIds = dock.lane('top')
  const topRow = topIds.filter((id) => !laneLayout.secondRow.has(id))
  const topBelow = topIds.filter((id) => laneLayout.secondRow.has(id))
  const floats = BAR_IDS.filter((id) => dock.bars[id].position === 'float' && dock.drag?.id !== id)
  const area = () => ({
    width: workspace.current?.clientWidth ?? 0,
    height: workspace.current?.clientHeight ?? 0,
  })
  const hint =
    tool === 'select'
      ? t(
          'Select and move · Double-click to edit · Space to pan',
          '选择并移动 · 双击编辑 · 空格平移',
        )
      : tool === 'hand'
        ? t('Drag to move around your board', '拖动以平移画布')
        : tool === 'formula'
          ? t('Click on the canvas to insert a formula', '在画布上点击即可插入公式')
          : t(
              'Click or drag on the canvas · Esc to close panels',
              '在画布上点击或拖动 · Esc 关闭面板',
            )
  const formulaAnchor = formula
    ? {
        x: formula.x * camera.zoom + camera.x,
        y: formula.y * camera.zoom + camera.y,
        width: formula.width * camera.zoom,
        height: formula.height * camera.zoom,
      }
    : null
  return (
    <div className="whiteboard-shell" ref={shell}>
      <DockShell
        className="whiteboard-dock"
        storageKey={AI_DOCK_KEY}
        open={aiSidebarEnabled && aiOpen && !present}
        onOpenChange={setAiOpen}
        panelAvailable={aiSidebarEnabled || aiOpen}
        labels={dockLabels}
        onStateChange={setAiDock}
        renderPanel={(chrome) =>
          api.ai ? (
            <AiPanel
              api={api.ai}
              language={initial.language}
              hasModelSettings={Boolean(initial.aiModelSettings)}
              board={board}
              selection={selection}
              filePath={initial.path ?? null}
              dockChrome={chrome}
              onInsert={insertAiReply}
            />
          ) : null
        }
      >
        <main className={`whiteboard${present ? ' presenting' : ''}`}>
          <header className="board-header">
            <div className="board-heading">
              <span className="board-brand">
                <Icon name="board" />
              </span>
              <div>
                <input
                  aria-label={t('Board name', '白板名称')}
                  maxLength={200}
                  value={board.title}
                  onFocus={() => {
                    sentTitle.current = current.current
                  }}
                  onChange={(event) => update({ ...current.current, title: event.target.value })}
                  onBlur={() => {
                    if (sentTitle.current && sentTitle.current !== current.current) {
                      history(sentTitle.current)
                      refreshStatus((v) => v + 1)
                    }
                    sentTitle.current = undefined
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                  }}
                />
                <span className="save-state" role="status">
                  {dirty
                    ? t('Unsaved changes', '有未保存的更改')
                    : hasSaved
                      ? t('Saved locally', '已保存到本地')
                      : t('Not saved yet', '尚未保存')}
                </span>
              </div>
            </div>

            <div className={`bar-lane lane-top chrome${dock.hot === 'top' ? ' is-hot' : ''}`}>
              {topRow.map((id) => slot(id, 'top', dock.drag?.id === id))}
            </div>
            <div className="header-actions">
              <Button
                icon="command"
                label={panelTitle.commands}
                action={() => togglePanel('commands')}
              />
              <Button
                icon="settings"
                label={panelTitle.preferences}
                action={() => togglePanel('preferences')}
              />
              <Button
                icon="download"
                label={panelTitle.export}
                action={() => togglePanel('export')}
              />
              <Button icon="more" label={panelTitle.more} action={() => togglePanel('more')} />
              <button className="primary" onClick={() => void save()}>
                <Icon name="save" />
                {t('Save', '保存')}
              </button>
            </div>
          </header>
          <div
            className={`workspace grid-${grid}${dragging ? ' dragging' : ''}${
              topBelow.length ? ' has-second-row' : ''
            }`}
            ref={workspace}
            style={{
              backgroundSize: `${24 * camera.zoom}px ${24 * camera.zoom}px`,
              backgroundPosition: `${camera.x}px ${camera.y}px`,
            }}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('Files')) {
                event.preventDefault()
                setDragging(true)
              }
            }}
            onDragLeave={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              )
                setDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              const point = worldPoint(screenPoint(event.clientX, event.clientY), camera)
              Array.from(event.dataTransfer.files).forEach(
                (file, index) =>
                  void insertImage(file, { x: point.x + 24 * index, y: point.y + 24 * index }),
              )
            }}
          >
            <svg
              className={`canvas cursor-${space ? 'hand' : tool}`}
              ref={surface}
              tabIndex={0}
              aria-label={t('Whiteboard canvas', '白板画布')}
              onPointerDown={pointerStart}
              onPointerMove={pointerMove}
              onPointerUp={(event) => pointerEnd(event)}
              onPointerCancel={(event) => pointerEnd(event, true)}
              onLostPointerCapture={(event) => pointerEnd(event, true)}
            >
              <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}>
                <g ref={scene}>
                  {shapes.map((shape) => (
                    <ShapeView
                      key={shape.id}
                      shape={shape}
                      editing={editing?.target === shape.id}
                    />
                  ))}
                </g>
                {!present &&
                  selected.map((item) => (
                    <rect
                      className="selection-box"
                      key={item.id}
                      x={item.x - 3 / camera.zoom}
                      y={item.y - 3 / camera.zoom}
                      width={item.width + 6 / camera.zoom}
                      height={item.height + 6 / camera.zoom}
                    />
                  ))}
                {selected.length === 1 && selectedBox && !editing && !present && (
                  <rect
                    className="resize-handle"
                    data-resize=""
                    x={selectedBox.x + selectedBox.width - 3 / camera.zoom}
                    y={selectedBox.y + selectedBox.height - 3 / camera.zoom}
                    width={9 / camera.zoom}
                    height={9 / camera.zoom}
                  />
                )}
                {marquee && <rect className="marquee" {...marquee} />}
              </g>
            </svg>

            <div className={`bar-lane lane-top2 chrome${dock.hot === 'top' ? ' is-hot' : ''}`}>
              {topBelow.map((id) => slot(id, 'top2', dock.drag?.id === id))}
            </div>
            <div className={`bar-lane lane-left chrome${dock.hot === 'left' ? ' is-hot' : ''}`}>
              {laneSlots('left')}
            </div>
            <div className={`bar-lane lane-right chrome${dock.hot === 'right' ? ' is-hot' : ''}`}>
              {laneSlots('right')}
            </div>
            <div className={`bar-lane lane-bottom chrome${dock.hot === 'bottom' ? ' is-hot' : ''}`}>
              <span className="tool-hint">
                <span className="board-tag">{t('On this device', '此设备')}</span>
                {hint}
              </span>
              {laneSlots('bottom')}
            </div>
            {floats.map((id) => {
              const placement = dock.bars[id]
              return (
                <div
                  key={id}
                  data-bar-slot={id}
                  className="bar-slot is-float chrome"
                  style={{
                    left: placement.x,
                    top: placement.y,
                    zIndex: 11 + Math.max(0, dock.raised.indexOf(id)),
                  }}
                >
                  {renderBar(id, placement.vertical, true)}
                </div>
              )
            })}
            {dock.drag && !dock.drag.edge && (
              <div
                className="bar-slot bar-ghost chrome"
                style={{ left: dock.drag.x, top: dock.drag.y }}
              >
                {renderBar(dock.drag.id, dock.drag.vertical)}
              </div>
            )}
            {present && (
              <button className="primary exit-presentation" onClick={() => setPresent(false)}>
                {t('Exit presentation', '退出演示')}
              </button>
            )}
            {editor && 'text' in editor && (
              <textarea
                className="text-editor"
                autoFocus
                maxLength={20000}
                aria-label={t('Edit object text', '编辑对象文本')}
                style={{
                  left: editor.x * camera.zoom + camera.x,
                  top: (editor.y - (editor.type === 'frame' ? 28 : 0)) * camera.zoom + camera.y,
                  width: Math.max(110, editor.width * camera.zoom),
                  height: Math.max(
                    38,
                    (editor.type === 'frame' ? 36 : editor.height) * camera.zoom,
                  ),
                  fontSize: Math.max(12, (editor.type === 'text' ? 24 : 16) * camera.zoom),
                }}
                value={editor.text}
                onChange={(event) =>
                  update({
                    ...current.current,
                    shapes: current.current.shapes.map((item) =>
                      item.id === editor.id ? { ...item, text: event.target.value } : item,
                    ),
                  })
                }
                onBlur={() => stopTextEdit()}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    stopTextEdit(true)
                  }
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') stopTextEdit()
                }}
              />
            )}
            {formula && (
              <FormulaEditor
                latex={formula.latex}
                style={formulaEditorStyle(formulaAnchor, area(), wide ? TITLE_ROW : 8)}
                t={t}
                onChange={editFormula}
                onSize={resizeFormula}
                onApply={applyFormulaEdit}
                onCancel={cancelFormulaEdit}
                onDelete={deleteFormula}
              />
            )}
            {selectedBox && !editing && !preview && !present && (
              <div
                className="panel selection-tools chrome"
                role="toolbar"
                aria-label={t('Selection tools', '选择工具')}
                style={{
                  left: Math.max(
                    78,
                    Math.min(
                      (surface.current?.clientWidth ?? 900) - 244,
                      selectedBox.x * camera.zoom + camera.x,
                    ),
                  ),
                  top: Math.max(
                    61,
                    Math.min(
                      (surface.current?.clientHeight ?? 700) - 105,
                      (selectedBox.y + selectedBox.height) * camera.zoom + camera.y + 14,
                    ),
                  ),
                }}
              >
                {palette.map((color) => (
                  <button
                    className={`color-chip${ink === color ? ' active' : ''}`}
                    key={color}
                    style={{ backgroundColor: color }}
                    title={color}
                    aria-label={color}
                    aria-pressed={ink === color}
                    onClick={() => {
                      // the pick both recolors the selection and becomes the ink
                      // for the next pen/arrow stroke (common whiteboard convention)
                      setInk(color)
                      commitShapes(
                        current.current.shapes.map((item) =>
                          selection.has(item.id) ? { ...item, color } : item,
                        ),
                      )
                    }}
                  />
                ))}
                <Button
                  icon="copy"
                  label={t('Duplicate selection', '复制选区')}
                  action={() => duplicate(selected)}
                />
                <Button
                  icon="trash"
                  label={t('Delete selection', '删除选区')}
                  action={removeSelection}
                />
              </div>
            )}
            {/* ink strip: lets a color be picked BEFORE drawing (no selection yet);
                pinned bottom-center so it never collides with the selection tools */}
            {!selectedBox &&
              !editing &&
              !preview &&
              !present &&
              (tool === 'pen' || tool === 'arrow') && (
                <div
                  className="panel selection-tools chrome ink-strip"
                  role="toolbar"
                  aria-label={t('Drawing color', '画笔颜色')}
                  style={{ left: '50%', bottom: 14, transform: 'translateX(-50%)' }}
                >
                  {palette.map((color) => (
                    <button
                      className={`color-chip${ink === color ? ' active' : ''}`}
                      key={color}
                      style={{ backgroundColor: color }}
                      title={color}
                      aria-label={color}
                      aria-pressed={ink === color}
                      onClick={() => setInk(color)}
                    />
                  ))}
                </div>
              )}

            {panel && !present && (
              <section
                className={`panel popup popup-${panel}`}
                aria-label={panelTitle[panel]}
                style={popupStyle(anchorRect, area())}
              >
                <div className="panel-heading">
                  <strong>{panelTitle[panel]}</strong>
                  <Button
                    icon="close"
                    label={t('Close panel', '关闭面板')}
                    action={() => setPanel(undefined)}
                  />
                </div>
                {['commands', 'objects', 'find', 'frames', 'comments'].includes(panel) && (
                  <input
                    type="search"
                    autoFocus
                    aria-label={t('Search', '搜索')}
                    value={query}
                    placeholder={t('Search…', '搜索…')}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                )}
                {(panel === 'commands' || panel === 'help') &&
                  (panel === 'commands' ? commandRows : tools).map(([key, shortcut, en, cn]) => (
                    <button className="panel-row" key={key} onClick={() => chooseTool(key)}>
                      <Icon name={key} />
                      {t(en, cn)}
                      <kbd>{shortcut}</kbd>
                    </button>
                  ))}
                {(panel === 'objects' ||
                  panel === 'find' ||
                  panel === 'frames' ||
                  panel === 'comments') &&
                  (list.length ? (
                    list.slice(0, 150).map((item) => (
                      <button
                        className="panel-row"
                        key={item.id}
                        onClick={() => {
                          fit([item])
                          setSelection(new Set([item.id]))
                          setPanel(undefined)
                        }}
                      >
                        {objectName(item)}
                      </button>
                    ))
                  ) : (
                    <p>{t('No matching objects', '没有匹配的对象')}</p>
                  ))}
                {panel === 'templates' && (
                  <>
                    <button className="panel-row" onClick={() => template('brainstorm')}>
                      {t('Brainstorm', '头脑风暴')}
                    </button>
                    <button className="panel-row" onClick={() => template('kanban')}>
                      {t('Kanban', '看板')}
                    </button>
                    <button className="panel-row" onClick={() => template('retro')}>
                      {t('Retrospective', '团队复盘')}
                    </button>
                  </>
                )}
                {panel === 'shapes' && (
                  <>
                    <button className="panel-row" onClick={() => chooseTool('rectangle')}>
                      <Icon name="rectangle" />
                      {t('Rectangle', '矩形')}
                    </button>
                    <button className="panel-row" onClick={() => chooseTool('ellipse')}>
                      <Icon name="ellipse" />
                      {t('Ellipse', '椭圆')}
                    </button>
                    <button className="panel-row" onClick={() => chooseTool('diamond')}>
                      <Icon name="diamond" />
                      {t('Diamond', '菱形')}
                    </button>
                  </>
                )}
                {panel === 'timer' && (
                  <>
                    <div className="timer-value">
                      {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
                    </div>
                    {[1, 5, 10].map((minutes) => (
                      <button
                        className="panel-row"
                        key={minutes}
                        onClick={() => setTimerEnd(Date.now() + minutes * 60000)}
                      >
                        {minutes} {t('min', '分钟')}
                      </button>
                    ))}
                    <button
                      className="panel-row"
                      onClick={() => {
                        setTimerEnd(undefined)
                        setRemaining(0)
                      }}
                    >
                      {t('Reset', '重置')}
                    </button>
                  </>
                )}
                {panel === 'map' && (
                  <svg
                    className="mini-map"
                    viewBox={`${minimap.x - 32} ${minimap.y - 32} ${minimap.width + 64} ${minimap.height + 64}`}
                    onClick={(event) => {
                      const matrix = event.currentTarget.getScreenCTM()
                      if (!matrix) return
                      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                        matrix.inverse(),
                      )
                      const middle = center()
                      setCamera({
                        ...camera,
                        x: middle.x - point.x * camera.zoom,
                        y: middle.y - point.y * camera.zoom,
                      })
                    }}
                  >
                    {shapes.map((item) => (
                      <rect
                        key={item.id}
                        x={item.x}
                        y={item.y}
                        width={item.width}
                        height={item.height}
                        fill={item.color}
                        stroke="var(--accent)"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                    <rect
                      x={-camera.x / camera.zoom}
                      y={-camera.y / camera.zoom}
                      width={(surface.current?.clientWidth ?? 1) / camera.zoom}
                      height={(surface.current?.clientHeight ?? 1) / camera.zoom}
                      className="selection-box"
                    />
                  </svg>
                )}
                {panel === 'preferences' && (
                  <>
                    <label className="setting-row">
                      {t('Grid', '网格')}
                      <select
                        value={grid}
                        onChange={(event) => setGrid(event.target.value as Grid)}
                      >
                        <option value="dots">{t('Dots', '点阵')}</option>
                        <option value="lines">{t('Lines', '网格线')}</option>
                        <option value="none">{t('None', '无')}</option>
                      </select>
                    </label>
                    <label className="setting-row">
                      {t('Snap to grid', '吸附网格')}
                      <input
                        type="checkbox"
                        checked={snap}
                        onChange={(event) => setSnap(event.target.checked)}
                      />
                    </label>
                  </>
                )}
                {panel === 'export' && (
                  <>
                    <button className="panel-row" onClick={() => void exportBoard('png')}>
                      {t('Export PNG', '导出 PNG')}
                    </button>
                    <button className="panel-row" onClick={() => void exportBoard('svg')}>
                      {t('Export SVG', '导出 SVG')}
                    </button>
                  </>
                )}
                {panel === 'more' && (
                  <>
                    <button
                      className="panel-row"
                      onClick={() => {
                        setPanel(undefined)
                        void save(true)
                      }}
                    >
                      {t('Save As…', '另存为…')}
                    </button>
                    <button className="panel-row" onClick={() => setPanel('preferences')}>
                      {panelTitle.preferences}
                    </button>
                    <button className="panel-row" onClick={() => setPanel('help')}>
                      {panelTitle.help}
                    </button>
                  </>
                )}
              </section>
            )}
            {dragging && <div className="drop-hint">{t('Drop images here', '将图片拖到这里')}</div>}
            {error && (
              <div className="panel error-banner" role="alert">
                {error}
                <Button icon="close" label={t('Dismiss', '关闭')} action={() => setError('')} />
              </div>
            )}
          </div>
          <input
            type="file"
            hidden
            ref={importInput}
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              if (file) void insertImage(file)
              event.currentTarget.value = ''
            }}
          />
        </main>
      </DockShell>
    </div>
  )
}
