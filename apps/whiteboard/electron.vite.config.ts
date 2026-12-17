import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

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
  renderer: { plugins: [react()] },
})
