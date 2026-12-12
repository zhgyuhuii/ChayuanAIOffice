import { applyAiPanelPrefs } from '@chaoffice/ui'
import { createRoot } from 'react-dom/client'
import type { Theme, WhiteboardApi } from '../shared/api'
import { AI_DOCK_KEY, App } from './App'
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
      root.render(
        <main className="load-error" role="alert">
          <h1>Could not open whiteboard</h1>
          <p>{String(error)}</p>
        </main>,
      )
    })
}
