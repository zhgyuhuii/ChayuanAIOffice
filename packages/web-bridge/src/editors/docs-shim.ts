/**
 * Docs (window.desktop) web shim — batch-2 closed loop (plan v2.2 decision #5):
 * open .docx → edit → save in place / save-as, byte-faithful pipeline intact
 * (the renderer's docx-engine does the parsing; we only move bytes).
 */

import { BridgeClient } from '../client.js'
import { createAiHttpBridge } from '../ai-bridge.js'
import { b64ToBytes, bytesToB64, makeShim, pendingFromHash, sha256Hex } from '../shim-factory.js'

interface OpenFileResult {
  path: string
  name: string
  /** 契约必需：docs 渲染层 loadFile 经 fetchDocBytes(result.dataUrl) 取字节（web 形态用 data: URL 承载） */
  dataUrl: string
  hash: string
}

export function installDocsShim(client: BridgeClient): void {
  let consumedPending = false
  const enc = new TextEncoder()

  async function openByFileId(fileId: string, name: string): Promise<OpenFileResult | null> {
    const doc = (await client.call('file', 'fs.read', fileId)) as { base64: string }
    // 契约字段 dataUrl（file-actions 的 loadFile 经 fetchDocBytes(result.dataUrl)
    // 取字节）：web 形态没有主进程 one-shot 服务，用 data: URL 等价承载——
    // fetch 原生支持 data:。缺这字段时 fetch("undefined") 命中 SPA 回退拿到
    // HTML，JSZip 报「Can't find end of central directory」（真机实测）。
    return {
      path: `webfs:${fileId}:${name}`,
      name,
      dataUrl: `data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${doc.base64}`,
      hash: await sha256Hex(b64ToBytes(doc.base64)),
    }
  }

  const impl = {
    async consumePendingOpenDocx(): Promise<OpenFileResult | null> {
      if (consumedPending) return null
      consumedPending = true
      const p = pendingFromHash()
      if (!p) return null
      return openByFileId(p.fileId, p.name)
    },
    async consumeNewBlankDoc(): Promise<boolean> {
      return !pendingFromHash()
    },
    // 键位覆盖层（Customize Keyboard 的 machine 档）：web 形态没有持久化存储，
    // 回空表。必须显式提供——缺席时 shim 兜底 get* 面 resolve undefined，渲染层
    // installKeyLayer 的 .then(apply) 把 machine 毒化成 undefined，此后
    // rebuild() 的 Object.keys 抛「Cannot convert undefined or null to
    // object」，新建/打开/保存全灭（2026-12-13 OS 形态真机根因）。
    async getKeyOverrides(): Promise<Record<string, never>> {
      return {}
    },
    async setKeyOverrides(): Promise<void> {},
    // R37 headless-export 握手位（markdown/html 同款）：缺席即结构化 reject
    async consumeHeadlessExport(): Promise<null> {
      return null
    },
    async consumeAiDocContent(): Promise<null> {
      return null
    },
    async openDocx(): Promise<null> {
      // picker lives on the host (browse card); inside the editor, degrade
      throw new Error('请从主页的“打开本地文件”选择文件')
    },
    async openDocxPath(path: string): Promise<OpenFileResult | null> {
      const m = /^webfs:([^:]+):(.*)$/.exec(path)
      if (!m) throw new Error(`web shim 只能打开通过宿主选择的文件：${path}`)
      return openByFileId(m[1], m[2])
    },
    // ── 保存契约:渲染层(file-actions saveOnce)期待 {ok, path?, error?} 信封
    //    (apps/docs/src/shared/ipc.ts)。此前这里返回裸字符串——result.ok 恒为
    //    undefined,每次保存都走失败分支:路径永不落定、dirty 永不清 → 下一次
    //    保存再次落到 saveDocxNew → 再弹一次保存对话框(dsh 形态「不停弹出保存」
    //    的根因)。cancel(选择器被关掉)按桌面契约静默返回 {ok:false}。
    async saveDocx(
      path: string,
      data: ArrayBuffer,
    ): Promise<{ ok: boolean; path?: string; error?: string }> {
      const m = /^webfs:([^:]+):(.*)$/.exec(path)
      if (!m) return { ok: false, error: '无法原位保存：文件不是从本地打开的' }
      try {
        await client.call('file', 'fs.write', m[1], bytesToB64(new Uint8Array(data)))
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
      return { ok: true, path }
    },
    async saveDocxAs(
      defaultName: string,
      data: ArrayBuffer,
    ): Promise<{ ok: boolean; path?: string; error?: string }> {
      let created: { id: string; name: string } | null
      try {
        created = (await client.call(
          'file',
          'fs.saveAs',
          bytesToB64(new Uint8Array(data)),
          defaultName.endsWith('.docx') ? defaultName : `${defaultName}.docx`,
        )) as { id: string; name: string } | null
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
      if (!created) return { ok: false }
      await client.call('local', 'recent.record', created.id, created.name, 'docs')
      await client.call('local', 'tab.setTitle', created.id, created.name)
      return { ok: true, path: `webfs:${created.id}:${created.name}` }
    },
    async saveDocxNew(
      defaultName: string,
      data: ArrayBuffer,
    ): Promise<{ ok: boolean; path?: string; error?: string }> {
      return impl.saveDocxAs(defaultName, data)
    },

    async getLanguage(): Promise<string> {
      return (localStorage.getItem('chaoffice.lang') as string) ?? 'zh'
    },
    async getTheme(): Promise<'light' | 'dark' | 'system'> {
      return ((localStorage.getItem('chaoffice.theme') as 'light' | 'dark' | 'system') ?? 'system')
    },
    onLanguageChanged: (h: (l: string) => void) => {
      window.addEventListener('go-lang', () => h(localStorage.getItem('chaoffice.lang') ?? 'zh'))
      return () => undefined
    },
    onThemeChanged: (h: (t: string) => void) => {
      window.addEventListener('go-theme', () => h(localStorage.getItem('chaoffice.theme') ?? 'system'))
      return () => undefined
    },
    onChromePressed: () => () => undefined,
    async setDocPassword(): Promise<void> {
      return undefined
    },
    async docPasswordIntentRevision(): Promise<number> {
      return 0
    },
    async discardDocPasswordIntents(): Promise<void> {
      return undefined
    },
    async reportDirty(): Promise<void> {
      return undefined
    },
    void8: undefined,
  }
  void enc

  ;(window as unknown as Record<string, unknown>).desktop = makeShim(client, {
    impl: {
      ...impl,
      // AI runs over the BFF: SSE chunks forwarded into onAiStream, keys stay server-side
      ...createAiHttpBridge(),
    } as unknown as Record<string, (...args: never[]) => unknown>,
    prefix: 'docs',
  })
}
