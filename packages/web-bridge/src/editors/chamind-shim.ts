/**
 * chaMind 编辑器 web/dsh 形态 shim（2026-12-06 修复「dsh 形态无法创建导图」）：
 * chamind 的 electron preload（window.chamindApi）在 web 形态缺席——此前该
 * 编辑器误挂 html 通用 shim，`chamindApi.getLanguage()` 首行即崩（白屏）。
 *
 * 本 shim 按真契约（apps/chamind/src/shared/ipc.ts）提供：
 * - 新建空白（consumePending 应答 null）与既有文件（#gofile → webfs:）两态；
 * - .xmind 二进制保存链：fs.write 就地写（handle 态）→ fs.saveAs（FS Access
 *   拒绝 iframe 时自动回落浏览器下载，见 FileHandleStore.saveAsPicker）；
 * - 导出（md/svg/png）走浏览器下载；
 * - AI 面与 html 同构（createAiHttpBridge）；其余 on 系列 / send 系列 / set 系列
 *   方法按工厂（makeShim）自动降级。
 */
import { BridgeClient } from '../client.js'
import { createAiHttpBridge } from '../ai-bridge.js'
import { makeShim } from '../shim-factory.js'
import { b64ToBytes, bytesToB64 } from '../shim-factory.js'

function pendingFromHash(): { fileId: string; name: string } | null {
  const m = /[?#&]gofile=([^&]+)(?:&name=([^&]*))?/.exec(location.hash + location.search)
  if (!m) return null
  return { fileId: decodeURIComponent(m[1]), name: decodeURIComponent(m[2] ?? '导图') }
}

export function installChamindShim(client: BridgeClient): void {
  let currentFile: { id: string; name: string } | null = null
  let pendingConsumed = false

  ;(window as unknown as Record<string, unknown>).chamindApi = makeShim(client, {
    prefix: 'chamind',
    impl: {
      // AI 面：SSE 走 BFF，key 留在服务端（与 html/markdown 同构）
      ...createAiHttpBridge(),

      // ── 打开：#gofile=webfs 文件 id；无 hash = 新建空白（应答 null）──
      consumePending: async () => {
        if (pendingConsumed) return null
        pendingConsumed = true
        const p = pendingFromHash()
        if (!p) return null
        currentFile = { id: p.fileId, name: p.name }
        return `webfs:${p.fileId}:${p.name}`
      },
      readFile: async (path: string) => {
        const m = /^webfs:([^:]+):(.*)$/.exec(path)
        if (!m) throw new Error(`web shim 只能读取通过宿主打开的文件：${path}`)
        currentFile = { id: m[1], name: m[2] }
        const doc = (await client.call('file', 'fs.read', m[1])) as { base64?: string }
        if (doc.base64 === undefined) throw new Error('文件内容不可读')
        // 渲染层契约：`new Uint8Array(await readFile(path))` —— 返回字节而非文本
        return b64ToBytes(doc.base64)
      },

      // ── 保存：{ok,path} | {ok,canceled} | {ok:false,error,conflict?} ──
      save: async (request: {
        bytes: Uint8Array
        mode: 'save' | 'saveAs'
        suggestedName?: string
        defaultName?: string
        overwrite?: boolean
      }) => {
        const b64 = bytesToB64(request.bytes)
        const name = request.suggestedName ?? request.defaultName ?? '未命名导图.xmind'
        if (request.mode === 'save' && currentFile) {
          try {
            await client.call('file', 'fs.write', currentFile.id, b64)
            return { ok: true as const, path: `webfs:${currentFile.id}:${currentFile.name}` }
          } catch {
            // 只读态（浏览器下载回落件）：转为另存
          }
        }
        // 首存 / 另存：FS Access 拒绝 iframe 时 FileHandleStore 自动回落
        // 浏览器下载（a[download]），取消应答 null → 编辑器按「已取消」收场
        const created = (await client.call('file', 'fs.saveAs', b64, name)) as {
          id: string
          name: string
        } | null
        if (!created) return { ok: true as const, canceled: true }
        currentFile = created
        await client.call('local', 'recent.record', created.id, created.name, 'chamind')
        await client.call('local', 'tab.setTitle', created.id, created.name)
        return { ok: true as const, path: `webfs:${created.id}:${created.name}` }
      },

      // ── 导出（md/svg/png）：浏览器下载，无需桥通道 ──
      exportAs: async (request: { kind: string; bytes: Uint8Array; suggestedName: string }) => {
        const file = new File([request.bytes.slice().buffer as ArrayBuffer], request.suggestedName)
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = request.suggestedName
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 10000)
        return { ok: true as const, path: request.suggestedName }
      },

      // ── 语言/主题（渲染层对 undefined 结果有兜底，但显式应答更稳）──
      getLanguage: async () => 'zh',
      onLanguageChanged: () => () => undefined,
      getTheme: async () => 'system' as const,
      onThemeChanged: () => () => undefined,

      // ── electron 窗生命周期握手位：web/dsh 无窗管理方，全部静默 ──
      setDirty: () => undefined,
      setProvisionalTitle: () => undefined,
      onSaveRequest: () => () => undefined,
      sendSaveRequestAck: () => undefined,
      onReadTextRequest: () => () => undefined,
      sendReadTextResult: () => undefined,
      onCloseSaveRequest: () => () => undefined,
      sendCloseSaveResult: () => undefined,
      onFileRenamed: () => () => undefined,
      onFileChangedOnDisk: () => () => undefined,
      ackFileChangedOnDisk: async () => undefined,
      onExportRequest: () => () => undefined,
      onDockedState: () => () => undefined,
      onAiPanelPrefsChanged: () => () => undefined,
      getPathForFile: () => '',
    },
  })
}
