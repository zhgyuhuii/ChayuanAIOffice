// src/main/chamind-search-ipc.ts
// LOCAL(2026-12-04, base apps/html ai-search-ipc.ts): 独立窗的联网搜索 IPC。
// shell 模式下共享的 ai:* 搜索通道由 docs-main registerAiIpc 应用级注册，tab 模式不得
// 重复注册（同通道第二个 handler 会抛错）；独立 chamind 没有 shell/docs 进程，
// 所以 startChamindStandalone 在这里接上搜索工具——与 sheets-main 同源
// （带 DuckDuckGo 回退的 keyed providers，读 V2 ai-settings.json）。
import { app, ipcMain } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { webSearch } from '@chaoffice/ai-search'

const AI_SETTINGS_PATH = () => join(app.getPath('userData'), 'ai-settings.json')

interface RawSearchSettings {
  search?: {
    provider?: string
    providers?: Record<string, { apiKey?: string } | undefined>
  }
}

let searchIpcRegistered = false

async function readSearchSettings(): Promise<RawSearchSettings | null> {
  try {
    return JSON.parse(await readFile(AI_SETTINGS_PATH(), 'utf8')) as RawSearchSettings
  } catch {
    return null
  }
}

/** Same key resolution as sheets-main's ai:web-search handler. */
function searchKeys(s: RawSearchSettings | null) {
  const providers = s?.search?.providers
  return {
    serper: providers?.serper?.apiKey || process.env.SERPER_API_KEY || undefined,
    tavily: providers?.tavily?.apiKey || process.env.TAVILY_API_KEY || undefined,
    linkup: providers?.linkup?.apiKey || process.env.LINKUP_API_KEY || undefined,
    exa: providers?.exa?.apiKey || process.env.EXA_API_KEY || undefined,
    firecrawl: providers?.firecrawl?.apiKey || process.env.FIRECRAWL_API_KEY || undefined,
    keenable: providers?.keenable?.apiKey || process.env.KEENABLE_API_KEY || undefined,
    searxngBaseUrl: providers?.searxng?.apiKey || undefined,
  }
}

export function registerChamindSearchIpc(): void {
  if (searchIpcRegistered) return
  searchIpcRegistered = true

  ipcMain.handle('ai:web-search', async (_event, query: unknown, maxResults?: unknown) => {
    try {
      const s = await readSearchSettings()
      return await webSearch(
        String(query),
        typeof maxResults === 'number' ? maxResults : 6,
        false,
        searchKeys(s),
        s?.search?.provider,
      )
    } catch (err) {
      return { results: [], method: 'error', error: String(err) }
    }
  })
}
