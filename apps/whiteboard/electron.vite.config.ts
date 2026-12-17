import react from '@vitejs/plugin-react'
import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { Plugin } from 'vite'
import {
  MATHJAX_COMPONENT,
  MATHJAX_DIR,
  MATHJAX_EXTENSIONS,
  TEX_UNSUPPORTED,
} from './src/shared/mathjax'

/**
 * Request path (relative to the renderer root) → package file published there:
 * the component and every TeX extension script the TeX font can serve.
 */
export function mathjaxSources(resolve: (id: string) => string): Map<string, string> {
  const files = new Map<string, string>([
    [
      `${MATHJAX_DIR}${MATHJAX_COMPONENT}`,
      resolve(`@mathjax/mathjax-tex-font/${MATHJAX_COMPONENT}`),
    ],
  ])
  const extensions = dirname(resolve(`mathjax/${MATHJAX_EXTENSIONS}/require.js`))
  // the NewCM-only packages stay out: a missing script fails a `\require` cleanly,
  // a loaded one without its base font would stall every conversion
  const skip = new Set<string>(TEX_UNSUPPORTED)
  for (const name of readdirSync(extensions).sort()) {
    if (!name.endsWith('.js') || skip.has(name.slice(0, -3))) continue
    files.set(`${MATHJAX_DIR}${MATHJAX_EXTENSIONS}/${name}`, join(extensions, name))
  }
  return files
}

/**
 * LOCAL(R51): 把 MathJax 随渲染层产物一起发布到 mathjax/ 目录，运行期加载器只认这份
 * 本地副本（见 renderer/formula/mathjax.ts）。MathJax v4 的常规组件在运行期从 CDN
 * 取字体（NewCM 还按字形区间拆成几十个动态脚本），无字体组件也仍会去 CDN 取默认
 * 字体，带扩展字体的 TeX 扩展默认也走 CDN——离线和 CSP 下转换都会一直挂起。
 * 开发服务器走同一条路径表，所以本地开发与打包产物取到的是同一组文件。
 */
export function mathjaxPlugin(): Plugin {
  const files = mathjaxSources(createRequire(import.meta.url).resolve)
  return {
    name: 'whiteboard:mathjax',
    configureServer(server) {
      server.middlewares.use(`/${MATHJAX_DIR}`, (request, response, next) => {
        // connect hands over the path with the mount prefix removed
        const path = (request.url ?? '').replace(/^\//, '').split('?')[0]
        const file = files.get(`${MATHJAX_DIR}${path}`)
        if (!file) return next()
        response.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        createReadStream(file).pipe(response)
      })
    },
    generateBundle() {
      for (const [url, file] of files) {
        this.emitFile({ type: 'asset', fileName: url, source: readFileSync(file) })
      }
    },
  }
}

export default defineConfig({
  main: {
    plugins: [
      externalizeDepsPlugin({
        exclude: [
          '@chaoffice/electron-utils',
          '@chaoffice/ai-provider',
          '@chaoffice/ai-search',
          '@chaoffice/i18n',
          '@chaoffice/ui',
          '@chaoffice/vsdx-reader',
          'zod',
        ],
      }),
    ],
  },
  preload: {},
  renderer: { plugins: [react(), mathjaxPlugin()] },
})
