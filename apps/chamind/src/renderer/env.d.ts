/// <reference types="vite/client" />

import type { ProjectApi } from '@chaoffice/project-store'
import type { ChamindApi } from '../shared/ipc'

declare global {
  interface Window {
    chamindApi: ChamindApi
    /** shell 模式下由 shell 预置注入的对话持久化面；独立窗没有（AI 面板据此降级为内存态） */
    projectApi?: Pick<ProjectApi, 'resolveChat' | 'appendChat' | 'loadChat' | 'rebindChat'>
  }
}

export {}
