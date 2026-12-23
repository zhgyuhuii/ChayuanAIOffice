import React from 'react'
import { createRoot } from 'react-dom/client'
import { htmlDir, htmlLang } from '@chaoffice/i18n'
import { AppFrame } from './AppFrame'
import { LocaleProvider } from './locale'
import '@chaoffice/ui/tokens.css'
import '@chaoffice/ui/screentip.css'
import '@chaoffice/ui/dropdown.css'
import '@chaoffice/ui/ai-model-picker.css'
import '@chaoffice/ui/dock.css'
import '@chaoffice/ui/ai-usage.css'
import '@chaoffice/ui/ai-skills.css'
import 'katex/dist/katex.min.css'
import './home.css'
import './tabbar.css'
// LOCAL(2026-11-19, main@b4f4499d3): ZCode-style visual language — must stay
// after the host stylesheets so its scoped overrides win the cascade
import '@chaoffice/ui/zcode-theme.css'
import { installScreenTips } from '@chaoffice/ui'

installScreenTips()

// macOS shell window is created with vibrancy; a transparent body lets the
// editor views' translucent regions (e.g. slides thumbnail pane) show it
const IS_MAC = navigator.platform.toLowerCase().includes('mac')
if (IS_MAC) document.body.classList.add('vib')
// non-mac: the tab strip doubles as the title bar (caption buttons overlay it)
document.body.classList.add(IS_MAC ? 'mac' : 'overlay-title-bar')

// the same window is titleBarStyle: hiddenInset, so the tab strip must inset
// past the traffic lights. Only there: Windows keeps its native title bar and
// the web build has no overlay — chaOfficeTabs exists only via the Electron
// preload, so the strip hugs the left edge everywhere else.
if (navigator.platform.toLowerCase().includes('mac') && 'chaOfficeTabs' in window) {
  document.body.classList.add('mac-inset')
}

// resolve the persisted language, first-run flag, and theme before first paint
// so the UI never flashes (home showing briefly before the onboarding overlay)
void Promise.all([
  window.chaOffice.getLanguage(),
  // if the flag is unreadable, skip onboarding rather than block the home screen
  window.chaOffice.onboardingSeen().catch(() => true),
  window.chaOffice.getTheme().catch(() => 'system' as const),
]).then(([lang, onboardingSeen, theme]) => {
  document.documentElement.lang = htmlLang(lang)
  document.documentElement.dir = htmlDir(lang)
  // apply theme attribute before first paint to avoid flash
  if (theme !== 'system') {
    document.documentElement.setAttribute('data-theme', theme)
  }
  window.chaOffice.onThemeChanged((next) => {
    if (next === 'system') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', next)
  })
  // The manual tab is the same bundle branched on ?mode=help: no onboarding,
  // no home state, just the searchable topic browser (issue #1520).
  //
  // Split, though: this entry chunk is parsed on every launch whatever the tab
  // is, and the screen plus its stylesheet are only ever wanted on the other
  // one. A static import meant Home's first paint paid for a manual nobody had
  // opened.
  const isHelp = new URLSearchParams(location.search).get('mode') === 'help'
  const HelpScreen = React.lazy(() =>
    import('./i18n/help/HelpScreen').then((m) => ({ default: m.HelpScreen })),
  )
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <LocaleProvider initial={lang}>
        {isHelp ? (
          <React.Suspense fallback={<div className="boot" />}>
            <HelpScreen />
          </React.Suspense>
        ) : (
          <AppFrame initialOnboardingSeen={onboardingSeen} />
        )}
      </LocaleProvider>
    </React.StrictMode>,
  )
})
