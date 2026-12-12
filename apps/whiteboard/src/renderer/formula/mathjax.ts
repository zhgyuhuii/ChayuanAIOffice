// LOCAL(R51): 公式渲染——MathJax v4 把 LaTeX 转成 SVG。组件与 TeX 扩展随渲染层产物
// 发布在 mathjax/ 下（构建插件 mathjaxPlugin），首次用到公式才按经典脚本加载，全程
// 不联网：MathJax 的常规组件在运行期从 CDN 取字体，无字体组件也仍会去 CDN 取默认
// 字体，离线/CSP 下转换会一直挂起；组件内置的语音/盲文生成也会让每个转换等它的
// 网络数据（发布清单里已一并关闭）。挂起本身也要有出口——加载与单次转换各有一道
// 超时，落到 unavailable 结果，而不是永远停在「渲染中」。
// 结果按 LaTeX 记忆；非法输入以 error 形态返回（MathJax 的 merror），不抛异常。
import { useEffect, useState } from 'react'
import { mathjaxSetup, MATHJAX_COMPONENT, MATHJAX_DIR } from '../../shared/mathjax'

export interface FormulaBox {
  x: number
  y: number
  width: number
  height: number
}

export interface FormulaResult {
  /** nothing to render (blank input) */
  empty?: boolean
  /** the input does not parse: the raw MathJax message */
  error?: string
  /** the failure is the engine's, not the input's: it did not load or did not answer */
  unavailable?: boolean
  /** viewBox of the rendered SVG, in 1/1000 em units */
  viewBox?: FormulaBox
  /** inner markup of the rendered SVG (defs + glyph paths), themed through currentColor */
  body?: string
}

interface MathJaxGlobal {
  startup: { promise: Promise<unknown> }
  tex2svgPromise(latex: string, options?: Record<string, unknown>): Promise<unknown>
}

export const EMPTY_FORMULA: FormulaResult = { empty: true }
/** upper bound on remembered conversions (a board rarely holds more) */
const CACHE_LIMIT = 800
/** the component and its preloaded extensions are local files; past this the load is stuck */
const LOAD_TIMEOUT = 30_000
/** a conversion takes milliseconds; past this the engine has wedged */
const CONVERT_TIMEOUT = 20_000
export const LOAD_FAILURE = 'MathJax failed to load'
export const STALL_FAILURE = 'MathJax did not respond'

/** the work, or a rejection once it has outstayed its welcome */
function within<T>(work: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

const messageOf = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason ?? '')

/** an engine failure as a formula result: no verdict on the input itself */
const unavailable = (reason: unknown): FormulaResult => ({
  error: messageOf(reason) === STALL_FAILURE ? STALL_FAILURE : LOAD_FAILURE,
  unavailable: true,
})

let loading: Promise<MathJaxGlobal> | null = null

const published = (name: string) => new URL(MATHJAX_DIR + name, document.baseURI).href

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(LOAD_FAILURE))
    document.head.append(script)
  })
}

const current = () => (globalThis as unknown as { MathJax?: MathJaxGlobal }).MathJax

/** the component is on the page: wait for it and its preloaded TeX extensions */
const ready = (mathjax: MathJaxGlobal | undefined) =>
  mathjax?.startup?.promise
    ? mathjax.startup.promise.then(() => mathjax)
    : Promise.reject(new Error(LOAD_FAILURE))

function start(): Promise<MathJaxGlobal> {
  if (current()?.startup?.promise) return ready(current())
  // the component reads its configuration off the global before it starts
  const target = globalThis as unknown as { MathJax?: MathJaxGlobal }
  target.MathJax = mathjaxSetup(published('')) as unknown as MathJaxGlobal
  return injectScript(published(MATHJAX_COMPONENT)).then(() => ready(current()))
}

/** load MathJax once per page; a failed or stuck load may be retried */
export function loadMathJax(): Promise<MathJaxGlobal> {
  if (!loading) {
    loading = within(start(), LOAD_TIMEOUT, LOAD_FAILURE).catch((reason: unknown) => {
      loading = null
      throw reason
    })
  }
  return loading
}

/** the converted SVG node → viewBox + inner markup, or the TeX error */
export function parseFormulaSvg(html: string): FormulaResult {
  const host = document.createElement('div')
  host.innerHTML = html
  const svg = host.querySelector('svg')
  if (!svg) return { error: 'No output' }
  const parts = (svg.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isFinite(part)) ||
    parts[2] <= 0 ||
    parts[3] <= 0
  )
    return { error: 'Empty output' }
  const broken = svg.querySelector('[data-mml-node="merror"]')
  return {
    viewBox: { x: parts[0], y: parts[1], width: parts[2], height: parts[3] },
    body: svg.innerHTML,
    // MathJax keeps the TeX-side reason in a <title> inside the error node
    error: broken
      ? (broken.querySelector('title')?.textContent ?? broken.textContent ?? 'Invalid formula')
      : undefined,
  }
}

const cache = new Map<string, Promise<FormulaResult>>()

/** LaTeX → SVG result; resolved conversions are served from memory afterwards */
export function renderFormula(latex: string): Promise<FormulaResult> {
  if (!latex.trim()) return Promise.resolve(EMPTY_FORMULA)
  let pending = cache.get(latex)
  if (!pending) {
    if (cache.size >= CACHE_LIMIT) cache.clear()
    pending = loadMathJax()
      .then((mathjax) => {
        const converted = mathjax
          .tex2svgPromise(latex, { display: true })
          .then((node) => parseFormulaSvg(node instanceof Element ? node.outerHTML : String(node)))
        return within(converted, CONVERT_TIMEOUT, STALL_FAILURE)
      })
      .catch((reason: unknown) => {
        const failure = unavailable(reason)
        // a failed load is not a property of the formula: a later call asks again
        if (failure.error === LOAD_FAILURE) cache.delete(latex)
        return failure
      })
    cache.set(latex, pending)
  }
  return pending
}

const settled = new Map<string, FormulaResult>()

/**
 * The formula as SVG data: `undefined` until its first conversion lands,
 * then synchronous for the life of the page (no flicker on re-renders).
 * `again`: an earlier engine failure is not final here — the editor asks afresh.
 */
export function useFormula(latex: string, again = false): FormulaResult | undefined {
  const [state, setState] = useState(() => ({ latex, result: settled.get(latex) }))
  useEffect(() => {
    let alive = true
    const remembered = settled.get(latex)
    if (again && remembered?.unavailable) {
      settled.delete(latex)
      cache.delete(latex)
      setState({ latex, result: undefined })
    }
    void renderFormula(latex).then((result) => {
      settled.set(latex, result)
      if (alive) setState({ latex, result })
    })
    return () => {
      alive = false
    }
  }, [latex, again])
  // the remembered result wins (a retry elsewhere may have replaced it), and a
  // stale result from the previous LaTeX must not paint under the new one
  return state.latex === latex ? (settled.get(latex) ?? state.result) : settled.get(latex)
}
