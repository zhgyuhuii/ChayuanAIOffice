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
          '@chaoffice/ui',
          'zod',
        ],
      }),
    ],
  },
  preload: {},
  renderer: { plugins: [react()] },
})
