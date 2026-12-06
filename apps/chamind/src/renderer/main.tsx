import { createRoot } from 'react-dom/client'
import { htmlDir, htmlLang, type Lang } from '@chaoffice/i18n'
import App from './App'
import { LocaleProvider } from './i18n/locale'
import type { UiTheme } from '../shared/ipc'
import { applyAiPanelPrefs, installScreenTips } from '@chaoffice/ui'
// LOCAL(2026-12-04, base apps/html main.tsx): 样式加载序与 html 编辑器一致——
// @chaoffice/ui 共享样式在前，本端 styles.css 居中，zcode-theme.css 殿后（作用域覆盖靠层叠取胜）
import '@chaoffice/ui/tokens.css'
import '@chaoffice/ui/screentip.css'
import '@chaoffice/ui/ai-model-picker.css'
import '@chaoffice/ui/ai-queue-strip.css'
import '@chaoffice/ui/ai-usage.css'
import '@chaoffice/ui/dropdown.css'
import '@chaoffice/ui/dock.css'
import '@chaoffice/ui/find-panel.css'
import '@chaoffice/ui/ribbon-collapse.css'
import '@chaoffice/ui/ai-panel-prefs.css'
import '@chaoffice/ui/ai-scope-quote.css'
import './styles.css'
// LOCAL(2026-11-19, main@b4f4499d3): ZCode-style visual language — kept after the
// host stylesheets so its scoped overrides win the cascade
import '@chaoffice/ui/zcode-theme.css'

installScreenTips()

function applyTheme(theme: UiTheme): void {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
}

void (async () => {
  const [lang, theme] = await Promise.all([
    window.chamindApi.getLanguage().catch(() => 'zh' as const),
    window.chamindApi.getTheme().catch(() => 'system' as const),
  ])
  document.documentElement.lang = htmlLang(lang as Lang)
  document.documentElement.dir = htmlDir(lang)
  applyTheme(theme)
  window.chamindApi.onThemeChanged(applyTheme)
  // 独立窗没有 shell 的面板偏好通道：拿不到就按默认偏好渲染
  await window.chamindApi
    .getAiPanelPrefs?.()
    .then(applyAiPanelPrefs)
    .catch(() => {})
  window.chamindApi.onAiPanelPrefsChanged?.((prefs) => applyAiPanelPrefs(prefs))
  createRoot(document.getElementById('root')!).render(
    <LocaleProvider initial={lang}>
      <App />
    </LocaleProvider>,
  )
})()
