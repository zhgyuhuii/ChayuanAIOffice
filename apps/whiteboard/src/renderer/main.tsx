import { applyAiPanelPrefs } from '@chaoffice/ui'
import { createRoot } from 'react-dom/client'
import type { Theme, WhiteboardApi } from '../shared/api'
import { AI_DOCK_KEY, App } from './App'
import { makeT } from './i18n'
import './styles.css'

declare global {
  interface Window {
    whiteboard: WhiteboardApi
  }
}

function applyTheme(theme: Theme) {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.dataset.theme = theme
}

const root = createRoot(document.getElementById('root')!)
const api = window.whiteboard
if (api) {
  void api
    .load()
    .then(async (initial) => {
      if (api.ai) {
        await api.ai.getPanelPrefs().then(
          (prefs) => {
            applyAiPanelPrefs(prefs)
            // the panel's old left/right setting becomes its first dock layout;
            // DockShell reads the key before its first render, so seed it here
            if (!localStorage.getItem(AI_DOCK_KEY))
              localStorage.setItem(AI_DOCK_KEY, JSON.stringify({ position: prefs.side }))
          },
          () => {},
        )
        api.ai.onPanelPrefsChanged(applyAiPanelPrefs)
      }
      // the tab/window title follows the board, falling back to the localized format name
      document.title = initial.board.title || initial.names.name
      document.documentElement.lang = initial.language
      applyTheme(initial.theme)
      api.onTheme(applyTheme)
      root.render(<App initial={initial} api={api} />)
    })
    .catch((error: unknown) => {
      // LOCAL(2026-12-12, main@58ba07ded): 启动失败页文字随语言（R51，上游为写死的英文）。initial 尚不可得，
      // 语言只能取系统值；上游若本地化本页可撤回。
      const t = makeT(navigator.language)
      document.title = t('Could not open whiteboard', '无法打开白板')
      root.render(
        <main className="load-error" role="alert">
          <h1>{t('Could not open whiteboard', '无法打开白板')}</h1>
          <p>{t.error(error)}</p>
        </main>,
      )
    })
}
