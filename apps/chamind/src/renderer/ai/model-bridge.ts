// src/renderer/ai/model-bridge.ts
// LOCAL(2026-12-04, base apps/html ai/model-bridge.ts): 模型设置页的桥——
// window.chamindApi 上的 ai:* 面（主进程 registerSharedAiIpc 注册）。
import type { ModelSettingsBridge } from '@chaoffice/ui/ModelSettingsPage'

export const chamindModelBridge: ModelSettingsBridge = {
  getSettings: () => window.chamindApi.getAiSettings(),
  saveSettings: (view) => window.chamindApi.setAiSettings(view),
  setCurrentModel: (selection) => window.chamindApi.setAiCurrentModel(selection),
  discoverModels: (target) => window.chamindApi.aiDiscoverModels(target),
  chaofficeStatus: (withEmail) => window.chamindApi.aiChaOfficeStatus(withEmail),
  chaofficeLogin: () => window.chamindApi.aiChaOfficeLogin(),
  localToolStatus: (vendorId) => window.chamindApi.aiLocalToolStatus(vendorId),
  localToolInstall: (vendorId, onLine) => window.chamindApi.aiLocalToolInstall(vendorId, onLine),
  localToolStart: (vendorId) => window.chamindApi.aiLocalToolStart(vendorId),
}
