// LOCAL(R52-restore): 白板布局回归守卫——R52 回植轮漏掉的四处版面契约：
// ① 标题行车道（导航条/AI 开关所在）必须挂在 .board-header 的 flex 行里，不能放进 .workspace
//   （.lane-top 是 position:relative + flex:1 1 0 的标题行项，放进画布会掉到 SVG 之后被裁掉）；
// ② 选区工具条要一行横排（上游共享的 .navigation/.bottom-tools/.history-tools/.selection-tools
//   规则在固定工具条被车道取代时整块丢失，只剩 .selection-tools 的 gap，按钮竖着叠）；
// ③ AI 开关的样式钩子不能只认上游英文 aria-label='Genspark AI'（本地按钮 label 走 aiProductName
//   23 语，样式永不命中），并且面板开关不被 showAiSidebar 软隐藏开关挡死；
// ④ 上游固定工具条/浮动 AI 卡的死选择器不应再留在白板样式表里。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = join(__dirname, '../src/renderer')
const css = readFileSync(join(DIR, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const app = readFileSync(join(DIR, 'App.tsx'), 'utf8')

/** every declaration block whose selector list contains `selector` exactly */
function bodies(selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(?:^|[},])\\s*([^{}]*?)${escaped}[^{}]*\\{([^{}]*)\\}`, 'gm')
  return [...css.matchAll(re)].map((match) => match[2])
}

function hasDeclaration(selector: string, declaration: string): boolean {
  const re = new RegExp(`(?:^|;)\\s*${declaration.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:;|$)`)
  return bodies(selector).some((body) => re.test(body))
}

describe('whiteboard layout contracts', () => {
  it('keeps the selection toolbar on one horizontal row', () => {
    for (const declaration of [
      'display: flex',
      'align-items: center',
      'gap: 4px',
      'padding: 4px',
      'pointer-events: auto',
      'z-index: 12',
    ]) {
      expect(hasDeclaration('.selection-tools', declaration), declaration).toBe(true)
    }
  })

  it('mounts the title-row lane inside .board-header, not the workspace', () => {
    const header = app.slice(
      app.indexOf('<header className="board-header">'),
      app.indexOf('</header>', app.indexOf('<header className="board-header">')),
    )
    expect(header).toContain('bar-lane lane-top ')
    const workspace = app.slice(
      app.indexOf('className={`workspace grid-'),
      app.indexOf('{panel && !present && (', app.indexOf('className={`workspace grid-')),
    )
    expect(workspace).toContain('bar-lane lane-top2 ')
    expect(workspace).not.toContain('bar-lane lane-top ')
  })

  it('hooks the AI toggle by a stable class instead of the English aria-label', () => {
    expect(app).toContain('icon-button ai-toggle')
    expect(hasDeclaration('.icon-button.ai-toggle', 'color: var(--text)')).toBe(true)
    expect(
      hasDeclaration('.icon-button.ai-toggle[aria-pressed=\'true\']', 'background: var(--toolbar-pressed)'),
    ).toBe(true)
  })

  it('lets an explicit AI toggle open the panel even when the sidebar switch is off', () => {
    expect(app).toContain('open={aiOpen && !present}')
    expect(app).not.toContain('open={aiSidebarEnabled && aiOpen')
    expect(app).not.toContain('{aiSidebarEnabled && (')
  })

  it('keeps whiteboard glyphs out of the AI pane', () => {
    expect(css).toContain('button:where(:not(.ai-panel *, .copilot *)) svg')
  })

  it('keeps the bottom-left hint chip readable in every theme', () => {
    // the chip sits on --surface (flips dark); the upstream board-ink tint would vanish
    expect(css).not.toMatch(/\.tool-hint\s*\{[^}]*--board-ink/)
    expect(hasDeclaration('.tool-hint', 'color: var(--text-muted)')).toBe(true)
    expect(hasDeclaration('.tool-hint', 'padding: 4px 10px')).toBe(true)
    const dock = readFileSync(join(DIR, 'dock.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(dock).toMatch(/\.tool-hint\s*\{[^}]*background: var\(--surface\)/)
  })

  it('carries no upstream fixed-toolbar or floating-AI-card selectors', () => {
    for (const dead of [
      '.ai-panel.whiteboard-ai',
      '.left-rail',
      '.canvas-bottom',
      '.canvas-top',
      '.bottom-tools',
      '.history-tools',
      '.view-tools',
      '.zoom-tools',
    ]) {
      expect(css.includes(dead), dead).toBe(false)
    }
  })
})
