/**
 * Whiteboard 编辑器 web/dsh 形态 shim（2026-12-13 修复「左侧/顶部菜单无法新建白板」）：
 * whiteboard 的 electron preload（window.whiteboard，apps/whiteboard/src/shared/api.ts
 * 的 WhiteboardApi）在 web 形态缺席，Home 新建行走 shell-shims 的降级面静默失败
 * （build-web EDITORS 未含 whiteboard，同 chamind 2026-12-06 前案）。
 *
 * 本 shim 按真契约显式实现（不走 makeShim——2026-12-13 docs 键位层教训：兜底面
 * resolve undefined 会毒化渲染层状态，这里每个成员都给真值）：
 * - load()：#gofile → webfs 读 .board JSON；无 hash → blankBoard（inline 模板，
 *   与 apps/whiteboard/src/shared/board.ts blankBoard 对表）；
 * - update(board)：缓存最新板（save 无参——主进程形态靠 update 流拿当前板）；
 * - save(asCopy)：就地 fs.write（打开/已存态）→ fs.saveAs 首存/另存（取消应答
 *   false）→ recent.record + tab.setTitle 对齐 chamind 保存链；
 * - ai 子面：设置/偏好落 localStorage（渲染层 AiPanel 对无桥已有纯内存兜底，
 *   gsk 登录态显式 false，stream 走结构化 degrade）。
 */
import { BridgeClient } from '../client.js'
import { b64ToBytes, bytesToB64 } from '../shim-factory.js'

interface Board {
  format: string
  version: number
  title: string
  shapes: unknown[]
}

interface WhiteboardNames {
  name: string
  untitled: string
}

function pendingFromHash(): { fileId: string; name: string } | null {
  const m = /[?#&]gofile=([^&]+)(?:&name=([^&]*))?/.exec(location.hash + location.search)
  if (!m) return null
  return { fileId: decodeURIComponent(m[1]), name: decodeURIComponent(m[2] ?? '白板') }
}

/** 与 apps/whiteboard/src/shared/name.ts 对表（shim 内联 zh/en，其余语言回 en） */
function namesFor(lang: string): WhiteboardNames {
  if (lang.toLowerCase().startsWith('zh')) return { name: '白板', untitled: '未命名白板' }
  return { name: 'Whiteboard', untitled: 'Untitled Whiteboard' }
}

export function installWhiteboardShim(client: BridgeClient): void {
  let currentFile: { id: string; name: string } | null = null
  let current: Board | null = null

  const language = (navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en'
  const names = namesFor(language)

  const blank = (): Board => ({
    // 与 apps/whiteboard/src/shared/board.ts blankBoard 对表
    format: 'chaoffice-whiteboard',
    version: 1,
    title: names.untitled,
    shapes: [],
  })

  const lsGet = (key: string, fallback: unknown): unknown => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : fallback
    } catch {
      return fallback
    }
  }
  const lsSet = (key: string, value: unknown): void => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* 存储不可用时静默（偏好丢失可接受） */
    }
  }

  const subscribeNoop = (_listener: unknown) => () => undefined

  ;(window as unknown as Record<string, unknown>).whiteboard = {
    load: async () => {
      const p = pendingFromHash()
      let board: Board
      let path: string | undefined
      if (p) {
        currentFile = { id: p.fileId, name: p.name }
        const doc = (await client.call('file', 'fs.read', p.fileId)) as { base64?: string }
        if (doc.base64 === undefined) throw new Error('白板文件内容不可读')
        const bytes = b64ToBytes(doc.base64)
        board = JSON.parse(new TextDecoder().decode(bytes)) as Board
        if (!board || board.format !== 'chaoffice-whiteboard') {
          throw new Error('不是有效的白板文件')
        }
        path = `webfs:${p.fileId}:${p.name}`
      } else {
        board = blank()
      }
      current = board
      return {
        board,
        path,
        language,
        theme: 'system' as const,
        aiModelSettings: false,
        names,
      }
    },

    update: (board: Board) => {
      current = board
    },

    save: async (asCopy?: boolean) => {
      if (!current) return false
      const b64 = bytesToB64(new TextEncoder().encode(JSON.stringify(current)))
      if (!asCopy && currentFile) {
        try {
          await client.call('file', 'fs.write', currentFile.id, b64)
          return true
        } catch {
          // 只读态（浏览器下载回落件）：转为另存
        }
      }
      const suggested = `${current.title || names.untitled}.board`
      const created = (await client.call('file', 'fs.saveAs', b64, suggested)) as {
        id: string
        name: string
      } | null
      if (!created) return false
      currentFile = created
      void client.call('local', 'recent.record', created.id, created.name, 'whiteboard')
      void client.call('local', 'tab.setTitle', created.id, created.name)
      return true
    },

    onSaved: subscribeNoop,
    onSaveRequested: subscribeNoop,
    onTheme: subscribeNoop,

    // ── AI 子面：设置/偏好落 localStorage；登录态/流式走降级（面板有兜底 UI）──
    ai: {
      getSettings: async () => lsGet('whiteboard.ai.settings', {}) as never,
      setSettings: async (value: unknown) => lsSet('whiteboard.ai.settings', value),
      getPanelPrefs: async () => lsGet('whiteboard.ai.prefs', { side: 'left' }) as never,
      setPanelSide: async (side: unknown) => {
        const prefs = { ...(lsGet('whiteboard.ai.prefs', {}) as object), side }
        lsSet('whiteboard.ai.prefs', prefs)
        return prefs as never
      },
      onPanelPrefsChanged: subscribeNoop,
      gskStatus: async () => ({ loggedIn: false }),
      gskLogin: async () => {
        const err = new Error('该能力尚未在网页版开放（whiteboard.ai.gskLogin）') as Error & { code: string }
        err.code = 'degraded'
        throw err
      },
      openModelSettings: async () => undefined,
      stream: async () => {
        const err = new Error('该能力尚未在网页版开放（whiteboard.ai.stream）') as Error & { code: string }
        err.code = 'degraded'
        throw err
      },
      cancel: async () => undefined,
      onStream: subscribeNoop,
      onSettingsChanged: subscribeNoop,
    },
  }
}
