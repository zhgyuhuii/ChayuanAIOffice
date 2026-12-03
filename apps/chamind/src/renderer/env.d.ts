/// <reference types="vite/client" />

import type { ChamindApi } from '../shared/ipc'

declare global {
  interface Window {
    chamindApi: ChamindApi
  }
}

export {}
