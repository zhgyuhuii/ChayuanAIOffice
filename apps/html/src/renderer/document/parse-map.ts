import { parse, type DefaultTreeAdapterTypes as T } from 'parse5'

export interface ElementEntry {
  /** stable per-buffer element id; reassigned by sid matching across rebuilds */
  sid: number
  tag: string
  parentSid: number | null
  depth: number
  /** whole element, from `<tag` to the end of the close tag (or of the start tag for void / implied-end elements) */
  range: [number, number]
  startTag: [number, number]
  /** absent for void elements and implied end tags */
  endTag: [number, number] | null
  /** content between start and end tag; equals range end for void elements */
  inner: [number, number]
  /** `body > main > section:nth-of-type(2) > h2` */
  path: string
  /** direct child text nodes with a source location, in document order */
  textNodes: Array<[number, number]>
}

export interface ParseMap {
  version: number
  elements: ElementEntry[]
  bySid: Map<number, ElementEntry>
  /** parse5 recovery diagnostics, useful as a structure-health signal */
  errorCount: number
}

interface BuildState {
  nextSid: number
  previous: ParseMap | null
}

function isElement(node: T.Node): node is T.Element {
  return 'tagName' in node && typeof (node as T.Element).tagName === 'string'
}

interface Base64Shift {
  mPos: number
  delta: number
}

const NON_B64_RE = /[^A-Za-z0-9+/=]/g
const MIN_MASK_B64_LEN = 256

function maskBase64Payloads(text: string): { masked: string; shifts: Base64Shift[] } {
  const firstIdx = text.indexOf(';base64,')
  if (firstIdx < 0) return { masked: text, shifts: [] }

  let scanPos = firstIdx
  let lastCopied = 0
  let mLen = 0
  let cumDelta = 0
  const parts: string[] = []
  const shifts: Base64Shift[] = []

  while (true) {
    const idx =
      scanPos === firstIdx && shifts.length === 0 && lastCopied === 0
        ? firstIdx
        : text.indexOf(';base64,', scanPos)
    if (idx < 0) break
    const start = idx + 8
    NON_B64_RE.lastIndex = start
    const m = NON_B64_RE.exec(text)
    const end = m ? m.index : text.length
    const runLen = end - start
    if (runLen >= MIN_MASK_B64_LEN) {
      const seg = text.slice(lastCopied, start)
      parts.push(seg, 'A')
      mLen += seg.length + 1
      cumDelta += runLen - 1
      shifts.push({ mPos: mLen, delta: cumDelta })
      lastCopied = end
    }
    scanPos = end
  }

  if (shifts.length === 0) return { masked: text, shifts }
  parts.push(text.slice(lastCopied))
  return { masked: parts.join(''), shifts }
}

function unmapOffset(offset: number, shifts: readonly Base64Shift[]): number {
  if (shifts.length === 0) return offset
  let lo = 0
  let hi = shifts.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (shifts[mid]!.mPos <= offset) lo = mid + 1
    else hi = mid
  }
  return lo === 0 ? offset : offset + shifts[lo - 1]!.delta
}

function computeNthMapForParent(parent: T.Node): Map<T.Element, number> {
  const result = new Map<T.Element, number>()
  if (!('childNodes' in parent)) return result
  const counts = new Map<string, number>()
  for (const sibling of parent.childNodes) {
    if (isElement(sibling)) {
      const n = (counts.get(sibling.tagName) ?? 0) + 1
      counts.set(sibling.tagName, n)
      result.set(sibling, n)
    }
  }
  return result
}

/** Elements with a source location, in document order, deduped by start-tag offset
 * (the adoption agency re-creates formatting elements that share one start tag). */
function collect(
  root: T.Node,
  out: Array<{ node: T.Element; parent: T.Element | null; depth: number }>,
) {
  const seen = new Set<number>()
  const walk = (node: T.Node, parent: T.Element | null, depth: number) => {
    if (isElement(node)) {
      const loc = node.sourceCodeLocation
      if (loc?.startTag) {
        if (!seen.has(loc.startTag.startOffset)) {
          seen.add(loc.startTag.startOffset)
          out.push({ node, parent, depth })
          parent = node
          depth++
        }
      }
    }
    if ('childNodes' in node) for (const child of node.childNodes) walk(child, parent, depth)
    if (isElement(node) && node.tagName === 'template') {
      const content = (node as T.Template).content
      if (content) for (const child of content.childNodes) walk(child, node, depth)
    }
  }
  walk(root, null, 0)
}

/** Reuse the previous sid for an element with the same tag, same parent sid and the closest start offset. */
function matchSid(
  entry: Omit<ElementEntry, 'sid'>,
  previous: ParseMap | null,
  used: Set<number>,
): number | null {
  if (!previous) return null
  let best: ElementEntry | null = null
  let bestDist = Infinity
  for (const old of previous.elements) {
    if (used.has(old.sid) || old.tag !== entry.tag || old.path !== entry.path) continue
    const dist = Math.abs(old.startTag[0] - entry.startTag[0])
    if (dist < bestDist) {
      best = old
      bestDist = dist
    }
  }
  if (!best) return null
  used.add(best.sid)
  return best.sid
}

export function buildParseMap(
  text: string,
  version: number,
  previous: ParseMap | null = null,
): ParseMap {
  let errorCount = 0
  const { masked, shifts } = maskBase64Payloads(text)
  const doc = parse(masked, {
    sourceCodeLocationInfo: true,
    onParseError: () => {
      errorCount++
    },
  })
  const found: Array<{ node: T.Element; parent: T.Element | null; depth: number }> = []
  collect(doc, found)

  const state: BuildState = {
    nextSid: previous ? Math.max(0, ...previous.elements.map((e) => e.sid)) + 1 : 1,
    previous,
  }
  const used = new Set<number>()
  const sidByNode = new Map<T.Element, number>()
  const pathByNode = new Map<T.Element, string>()
  const nthByParent = new Map<T.Node, Map<T.Element, number>>()
  const elements: ElementEntry[] = []
  const hasShifts = shifts.length > 0

  for (const { node, parent, depth } of found) {
    const loc = node.sourceCodeLocation!
    const startRaw = loc.startTag!.startOffset
    const startEndRaw = loc.startTag!.endOffset
    const start: [number, number] = hasShifts
      ? [unmapOffset(startRaw, shifts), unmapOffset(startEndRaw, shifts)]
      : [startRaw, startEndRaw]
    const end: [number, number] | null = loc.endTag
      ? hasShifts
        ? [unmapOffset(loc.endTag.startOffset, shifts), unmapOffset(loc.endTag.endOffset, shifts)]
        : [loc.endTag.startOffset, loc.endTag.endOffset]
      : null
    const locEnd = hasShifts ? unmapOffset(loc.endOffset, shifts) : loc.endOffset
    const rangeEnd = end ? end[1] : locEnd
    const inner: [number, number] = [start[1], end ? end[0] : Math.max(start[1], locEnd)]
    const parentPath = parent ? pathByNode.get(parent) : undefined
    let nth = 1
    if (
      node.tagName !== 'html' &&
      node.tagName !== 'head' &&
      node.tagName !== 'body' &&
      node.parentNode
    ) {
      let byEl = nthByParent.get(node.parentNode)
      if (!byEl) {
        byEl = computeNthMapForParent(node.parentNode)
        nthByParent.set(node.parentNode, byEl)
      }
      nth = byEl.get(node) ?? 1
    }
    const segment =
      node.tagName === 'html' || node.tagName === 'head' || node.tagName === 'body'
        ? node.tagName
        : `${node.tagName}:nth-of-type(${nth})`
    const path = parentPath ? `${parentPath} > ${segment}` : segment
    pathByNode.set(node, path)
    const textNodes: Array<[number, number]> = []
    for (const child of node.childNodes) {
      const tloc = (child as T.TextNode).sourceCodeLocation
      if ('value' in child && tloc) {
        textNodes.push(
          hasShifts
            ? [unmapOffset(tloc.startOffset, shifts), unmapOffset(tloc.endOffset, shifts)]
            : [tloc.startOffset, tloc.endOffset],
        )
      }
    }
    const partial: Omit<ElementEntry, 'sid'> = {
      textNodes,
      tag: node.tagName,
      parentSid: parent ? (sidByNode.get(parent) ?? null) : null,
      depth,
      range: [start[0], rangeEnd],
      startTag: start,
      endTag: end,
      inner,
      path,
    }
    const sid = matchSid(partial, state.previous, used) ?? state.nextSid++
    sidByNode.set(node, sid)
    elements.push({ sid, ...partial })
  }

  return {
    version,
    elements,
    bySid: new Map(elements.map((e) => [e.sid, e])),
    errorCount,
  }
}

interface MapIndexCache {
  sortedByStart: boolean
  maxRangeEnd: number[]
  childrenBySid: Map<number, ElementEntry[]> | null
}

const mapCache = new WeakMap<ParseMap, MapIndexCache>()

function getMapIndex(map: ParseMap): MapIndexCache {
  let cached = mapCache.get(map)
  if (cached) return cached
  const els = map.elements
  const maxRangeEnd = new Array<number>(els.length)
  let sortedByStart = true
  let maxEnd = -Infinity
  for (let i = 0; i < els.length; i++) {
    const e = els[i]!
    if (i > 0 && e.range[0] < els[i - 1]!.range[0]) sortedByStart = false
    if (e.range[1] > maxEnd) maxEnd = e.range[1]
    maxRangeEnd[i] = maxEnd
  }
  cached = { sortedByStart, maxRangeEnd, childrenBySid: null }
  mapCache.set(map, cached)
  return cached
}

/** Smallest element whose range covers [from, to]; null when nothing does. */
export function elementCovering(map: ParseMap, from: number, to: number): ElementEntry | null {
  const els = map.elements
  if (els.length === 0) return null
  const idx = getMapIndex(map)
  if (!idx.sortedByStart) {
    let best: ElementEntry | null = null
    for (const e of els) {
      if (e.range[0] <= from && e.range[1] >= to) {
        if (!best || e.range[1] - e.range[0] <= best.range[1] - best.range[0]) best = e
      }
    }
    return best
  }

  // Binary search last index with range[0] <= from
  let lo = 0
  let hi = els.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (els[mid]!.range[0] <= from) lo = mid + 1
    else hi = mid
  }
  let best: ElementEntry | null = null
  let bestLen = Infinity
  for (let i = lo - 1; i >= 0; i--) {
    if (idx.maxRangeEnd[i]! < to) break
    const e = els[i]!
    if (e.range[1] >= to) {
      const len = e.range[1] - e.range[0]
      if (len < bestLen) {
        best = e
        bestLen = len
      }
    }
  }
  return best
}

/** ancestors from the root down to (excluding) the element */
export function ancestorsOf(map: ParseMap, sid: number): ElementEntry[] {
  const out: ElementEntry[] = []
  // The map is parser-built, but a corrupt parentSid cycle (or self-loop)
  // would hang the breadcrumb render in an infinite loop: stop at repeats.
  const seen = new Set<number>([sid])
  let cur = map.bySid.get(sid)
  while (cur && cur.parentSid !== null) {
    if (seen.has(cur.parentSid)) break
    seen.add(cur.parentSid)
    const parent = map.bySid.get(cur.parentSid)
    if (!parent) break
    out.unshift(parent)
    cur = parent
  }
  return out
}

export function childrenOf(map: ParseMap, sid: number): ElementEntry[] {
  const idx = getMapIndex(map)
  if (!idx.childrenBySid) {
    const byParent = new Map<number, ElementEntry[]>()
    for (const e of map.elements) {
      if (e.parentSid === null) continue
      let list = byParent.get(e.parentSid)
      if (!list) {
        list = []
        byParent.set(e.parentSid, list)
      }
      list.push(e)
    }
    idx.childrenBySid = byParent
  }
  return idx.childrenBySid.get(sid) ?? []
}

/** plain text of the element's source content, tags stripped and whitespace collapsed */
export function sourceText(text: string, e: ElementEntry): string {
  return text
    .slice(e.inner[0], e.inner[1])
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}
