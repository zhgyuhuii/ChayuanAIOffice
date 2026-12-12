// LOCAL(R51): MathJax 的发布清单——构建插件（electron.vite.config.ts）与运行期加载器
// （renderer/formula/mathjax.ts）共用同一组路径，产物落在渲染层目录的 mathjax/ 下。
// 用的是字体包自带的完整组件（TeX + MathML 输入、SVG 输出、经典 TeX 字体），单个脚本
// 自洽；TeX 扩展脚本也全部本地发布。MathJax 的常规组件在运行期从 CDN 取字体，无字体
// 组件也仍会去 CDN 取默认字体，带扩展字体的 TeX 扩展默认也走 CDN——离线必挂。
// 加载器的每一条路径都指向本地目录，没有任何一项落在网络上。
// 组件还自带右键菜单与一组无障碍附加模块（语义增强/语音/盲文/键盘浏览器），它们会在
// 每个公式转换后挂一个等待网络数据的 Promise——离线时转换永不结束；菜单模块还会用
// 自己保存的设置覆盖配置，所以关不掉，只能在构建 handler 前摘掉（见 startup.ready）。

/** the MathJax folder published next to the renderer bundle */
export const MATHJAX_DIR = 'mathjax/'
/** the self-contained component script, published under MATHJAX_DIR */
export const MATHJAX_COMPONENT = 'tex-mml-svg-mathjax-tex.js'
/** the folder of TeX extension scripts under MATHJAX_DIR (the loader's `tex` path) */
export const MATHJAX_EXTENSIONS = 'input/tex/extensions'
/** the folder font extensions would live in under MATHJAX_DIR (the loader's `fonts` path) */
export const MATHJAX_FONTS = 'fonts'

/**
 * TeX extensions switched on when MathJax starts: the everyday vocabulary of a
 * formula editor. Everything else published is picked up by MathJax's autoload
 * on first use or by `\require{…}` (allowed for every extension but a few
 * configuration-only ones) — never from the network.
 */
export const TEX_PRELOAD = [
  'bbox',
  'boldsymbol',
  'cancel',
  // numbered cases and boxed multi-line displays are environments: nothing autoloads them
  'cases',
  'color',
  'empheq',
  'enclose',
  'gensymb',
  'mathtools',
  'textcomp',
  'unicode',
  'units',
] as const

/**
 * The one base package taken out. With `noundefined`, an unknown control sequence
 * is drawn as red text and the formula counts as rendered; an editor wants the
 * verdict — without it, `\ce` is a TeX error like any other ("Undefined control
 * sequence"), shown in the preview and blocking Apply.
 */
export const TEX_REMOVED = ['noundefined'] as const

/**
 * TeX packages whose glyphs live in a font extension written for MathJax's NewCM
 * font. Loaded under the classic TeX font they find no base font to extend, and
 * every conversion from then on waits forever — so their scripts are not
 * published and their autoloading is switched off: `\ce` reports an undefined
 * control sequence instead of hanging the canvas.
 */
export const TEX_UNSUPPORTED = ['bbm', 'bboldx', 'dsfont', 'mhchem'] as const

/** the slice of the `MathJax` global the ready hook works with */
interface MathJaxApi {
  config?: { options?: Record<string, unknown> }
  startup: {
    /** handler extensions as `{ item, priority }` entries */
    extensions: Iterable<{ item: unknown }> & { remove(item: unknown): unknown }
    /** the component's own ready step: builds the input/output jax and the handler */
    defaultReady(): void
  }
}

/**
 * Called once the component and its TeX extensions are on the page, before the
 * handler is built. The component has by then registered its context menu and
 * accessibility add-ons as handler extensions; they are taken out first.
 */
export function mathjaxReady(): void {
  const mathjax = (globalThis as unknown as { MathJax?: MathJaxApi }).MathJax
  const startup = mathjax?.startup
  if (!startup) return
  const { extensions } = startup
  for (const entry of [...extensions]) extensions.remove(entry.item)
  // the speech add-on has left its worker location among the options; without the
  // add-on nothing defines that option, and the document would warn about it
  delete mathjax.config?.options?.worker
  startup.defaultReady()
}

export interface MathJaxSetup {
  loader: { paths: { tex: string; fonts: string }; load: string[] }
  tex: {
    packages: { '[+]': readonly string[]; '[-]': readonly string[] }
    autoload: Record<string, never[]>
  }
  startup: { typeset: boolean; ready: () => void }
  svg: { fontCache: string }
}

/**
 * The `MathJax` global the component reads before it starts.
 * `home` is the absolute URL of the published MathJax folder.
 */
export function mathjaxSetup(home: string): MathJaxSetup {
  return {
    loader: {
      paths: { tex: `${home}${MATHJAX_EXTENSIONS}`, fonts: `${home}${MATHJAX_FONTS}` },
      load: TEX_PRELOAD.map((name) => `[tex]/${name}`),
    },
    tex: {
      packages: { '[+]': TEX_PRELOAD, '[-]': TEX_REMOVED },
      // an empty macro list: nothing triggers loading the package
      autoload: Object.fromEntries(TEX_UNSUPPORTED.map((name) => [name, []])),
    },
    startup: {
      // no initial typeset pass: there is nothing on the page yet
      typeset: false,
      ready: mathjaxReady,
    },
    // every formula carries its own glyph defs, so it survives export on its own
    svg: { fontCache: 'local' },
  }
}
