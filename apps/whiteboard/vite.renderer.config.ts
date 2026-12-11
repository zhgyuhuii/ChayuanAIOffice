import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'src/renderer',
  plugins: [react()],
  // 5179 is taken by chaMind's renderer; whiteboard uses the next free dev port.
  server: {
    port: Number(process.env.WHITEBOARD_DEV_PORT) || 5181,
    strictPort: true,
  },
})
