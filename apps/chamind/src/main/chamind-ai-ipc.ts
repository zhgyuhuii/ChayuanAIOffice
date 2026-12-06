// src/main/chamind-ai-ipc.ts
// 收割 14.md：chaMind 主进程 AI 通道——复用 @chaoffice/ai-host 的共享注册器
// （ai:get/set-settings、ai:stream±cancel、discover、chaoffice 登录态），
// 通道名与 docs/sheets 完全一致，渲染层 transport 三兄弟同构。
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import { BrowserWindow, app, ipcMain, shell } from 'electron'
import { registerSharedAiIpc } from '@chaoffice/ai-host'
import {
  chaofficeApiKey,
  chaofficeLoginInfo,
  ensureChaofficeLogin,
  hasChaOfficeAuth,
  noteChaofficeCallFailure,
} from '@chaoffice/ai-search'
import { atomicWriteFile } from './atomic-write'

export function registerChamindAiIpc(): void {
  const settingsPath = join(app.getPath('userData'), 'ai-settings.json')
  registerSharedAiIpc({
    ipcMain,
    settingsPath,
    fs: {
      readFile: (p) => readFile(p, 'utf8'),
      writeFile: async (p, contents) => {
        // BYOK keys are credentials — owner-only settings file (docs 同款 0600)
        await atomicWriteFile(p, Buffer.from(contents, 'utf8'), 0o600)
      },
      watch: (p, cb) => {
        try {
          const w = watch(p, () => cb())
          return () => w.close()
        } catch {
          return () => {}
        }
      },
    },
    broadcast: (channel) => {
      for (const w of BrowserWindow.getAllWindows()) {
        if (!w.isDestroyed() && !w.webContents.isDestroyed()) w.webContents.send(channel)
      }
    },
    chaoffice: {
      apiKey: () => chaofficeApiKey(),
      hasAuth: () => hasChaOfficeAuth(),
      onCallFailure: noteChaofficeCallFailure,
      status: async (withEmail) => {
        if (!hasChaOfficeAuth()) return { loggedIn: false }
        if (!withEmail) return { loggedIn: true }
        const info = await chaofficeLoginInfo()
        return info?.email ? { loggedIn: true, email: info.email } : { loggedIn: true }
      },
    },
    chaofficeLogin: () => ensureChaofficeLogin((url) => void shell.openExternal(url)),
    translate: (key) => String(key),
  })
}
