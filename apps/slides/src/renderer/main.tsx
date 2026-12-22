import React from 'react'
import { createRoot } from 'react-dom/client'
import { htmlDir, htmlLang, type Lang } from '@chaoffice/i18n'
import { App } from './App'
import { installCanvasKerning } from './canvas-kerning'
import { AudienceView } from './components/AudienceView'
import { LocaleProvider, setModuleLang } from './i18n/locale'
import type { SlidesApi } from '../shared/ipc'
import '@chaoffice/ui/tokens.css'
import '@chaoffice/ui/screentip.css'
import '@chaoffice/ui/color-picker.css'
import '@chaoffice/ui/dropdown.css'
import '@chaoffice/ui/dock.css'
import '@chaoffice/ribbon/tab-strip.css'
import '@chaoffice/ui/ribbon-collapse.css'
import '@chaoffice/ui/markdown.css'
import '@chaoffice/ui/ai-panel-prefs.css'
import '@chaoffice/ui/ai-scope-quote.css'
import type { UiTheme } from '../shared/ipc'
import '@chaoffice/ui/files-pane.css'
import '@chaoffice/ui/ai-model-picker.css'
import '@chaoffice/ui/ai-queue-strip.css'
import '@chaoffice/ui/ai-usage.css'
import '@chaoffice/ui/ai-skills.css'
import '@chaoffice/ui/tokens.css'
import '@chaoffice/ui/screentip.css'
import '@chaoffice/ui/color-picker.css'
import '@chaoffice/ui/dropdown.css'
import '@chaoffice/ui/image-viewer.css'
import '@chaoffice/ui/ribbon-collapse.css'
import '@chaoffice/ui/ribbon-edge-scroll.css'
import '@chaoffice/ui/markdown.css'
import 'katex/dist/katex.min.css'
import '@chaoffice/ui/ai-panel-prefs.css'
import '@chaoffice/ui/ai-scope-quote.css'
import '@chaoffice/ui/ai-composer.css'
import './styles.css'
// LOCAL(2026-11-19, main@b4f4499d3): ZCode-style visual language — kept after the
// host stylesheets so its scoped overrides win the cascade
import '@chaoffice/ui/zcode-theme.css'
import { applyAiPanelPrefs, installScreenTips } from '@chaoffice/ui'
import { installAnchorPanelFallback } from '@chaoffice/ui'
import { connectMeasurementUnit } from './measurement-unit'

installCanvasKerning()

installScreenTips()

// Canvas fillText never triggers @font-face downloads, so the bundled document fonts
// (Carlito ↔ Calibri) must be loaded explicitly or Konva silently draws the fallback face.
for (const variant of ['', 'bold ', 'italic ', 'italic bold ']) {
  document.fonts?.load?.(`${variant}16px Carlito`).catch(() => {})
  document.fonts?.load?.(`${variant}16px 'Carlito GO'`).catch(() => {})
}

// ?mode=audience: the presenter view's external-screen audience show window (created by the main process)
const mode = new URLSearchParams(window.location.search).get('mode')

// macOS windows are created with vibrancy; let the thumbnail pane show it
// (the audience show window stays fully opaque)
if (mode !== 'audience' && navigator.platform.toLowerCase().includes('mac'))
  document.body.classList.add('vib')

function applyTheme(theme: UiTheme): void {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
}

// Bare renderer run (npm run dev:renderer without Electron or the web-bridge
// host): the preload bridge never arrives and every mount effect would trip
// over the missing window.slidesApi (white screen). Install a stand-in before
// first render: on* subscriptions return a no-op unsubscriber, commands reject
// so the existing .catch paths surface toasts instead of crashing. Real hosts
// inject the bridge before this module executes and are left untouched.
if (!window.slidesApi) {
  const stub = new Proxy({} as SlidesApi, {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined
      if (/^on[A-Z]/.test(prop)) return () => {}
      return () => Promise.reject(new Error(`slidesApi.${prop}: 无主进程桥接（裸 web 渲染器）`))
    },
  })
  window.slidesApi = stub
}

async function bootstrap(): Promise<void> {
  let lang: Lang = 'zh'
  let theme: UiTheme = 'system'
  try {
    // per-promise catch: standalone runs have no app:get-theme handler, and
    // that rejection must not drop a resolved language
    ;[lang, theme] = await Promise.all([
      window.slidesApi.getLanguage().catch(() => 'zh' as const),
      window.slidesApi.getTheme().catch(() => 'system' as const),
    ])
  } catch {
    /* dev renderer without the preload bridge */
  }
  setModuleLang(lang)
  document.documentElement.lang = htmlLang(lang)
  document.documentElement.dir = htmlDir(lang)
  // the audience show window renders slide content only — it never themes
  if (mode !== 'audience') {
    applyTheme(theme)
    window.slidesApi?.onThemeChanged(applyTheme)
    const api = window.slidesApi
    if (api?.getMeasurementUnit && api.onMeasurementUnitChanged)
      connectMeasurementUnit({
        get: api.getMeasurementUnit,
        onChanged: api.onMeasurementUnitChanged,
      })
    await window.slidesApi
      ?.getAiPanelPrefs?.()
      .then(applyAiPanelPrefs)
      .catch(() => {})
    window.slidesApi?.onAiPanelPrefsChanged?.(applyAiPanelPrefs)
  }
  installAnchorPanelFallback()
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <LocaleProvider initial={lang}>
        {mode === 'audience' ? <AudienceView /> : <App />}
      </LocaleProvider>
    </React.StrictMode>,
  )
}

void bootstrap()
