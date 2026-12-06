import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

export default defineConfig({
  // @chaoffice/i18n and @chaoffice/electron-utils ship as TS source — must be bundled
  main: {
    plugins: [externalizeDepsPlugin({
        exclude: [
          '@chaoffice/i18n',
          '@chaoffice/electron-utils',
          // LOCAL(2026-09-21, d8201ad0): ai-host 的 exports 指向 TS 源码,外置后沙箱
          // preload 的 require 解析失败致整页空白——内联(markdown/pdf 未声明该依赖,
          // 实际行为即内联,此处对齐)
          '@chaoffice/ai-host/kb-channels',
          '@chaoffice/ai-host',
          // LOCAL(R48p): ai-search 同为 TS 源码包(extensionless imports)——外置即
          // ERR_MODULE_NOT_FOUND（docs 的 BUNDLED_WORKSPACE_DEPS 同名单）
          '@chaoffice/ai-search',
        ],
      })],
  },
  preload: {
    plugins: [externalizeDepsPlugin({
        exclude: [
          '@chaoffice/i18n',
          '@chaoffice/electron-utils',
          // LOCAL(2026-09-21, d8201ad0): ai-host 的 exports 指向 TS 源码,外置后沙箱
          // preload 的 require 解析失败致整页空白——内联(markdown/pdf 未声明该依赖,
          // 实际行为即内联,此处对齐)
          '@chaoffice/ai-host/kb-channels',
          '@chaoffice/ai-host',
        ],
      })],
  },
  renderer: {
    plugins: [react()],
    server: {
      port: Number(process.env.CHAMIND_DEV_PORT) || 5179,
      strictPort: Boolean(process.env.CHAMIND_DEV_PORT),
    },
  },
})
