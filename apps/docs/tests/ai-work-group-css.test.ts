/**
 * docs AI 对话栏 tool-activity group 样式完整性（R52 回植回归）。
 *
 * R52 同步把 docs AI 面板样式洗掉后，按「类名差集」回植只补回了零散片段
 * （例如只有 :hover / :focus-visible 而没有基础规则），导致工作会话摘要行
 * 按浏览器默认 <button> 渲染、步骤组无法折叠、图标槽/标题失位、keyframes 全缺。
 * 这里按「基础规则 + 关键声明」而非仅选择器存在性做守卫。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, '../src/renderer/styles.css'), 'utf8')
const panelCss = readFileSync(
  join(__dirname, '../../../packages/ui/src/genspark-panel.css'),
  'utf8',
)
const composerCss = readFileSync(join(__dirname, '../../../packages/ui/src/ai-composer.css'), 'utf8')

function ruleBodies(selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return [...css.matchAll(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map(
    (m) => m[1],
  )
}

function ruleBody(selector: string): string | undefined {
  return ruleBodies(selector)[0]
}

describe('docs AI work-group styles', () => {
  it.each([
    ['.ai-work-group-summary', ['display: inline-flex', 'background: none', 'border: none']],
    ['.ai-work-group-summary.running', ['color: var(--color-text-secondary)']],
    ['.ai-work-group-body', ['grid-template-rows: 0fr']],
    ['.ai-work-group-body.open', ['grid-template-rows: 1fr']],
    ['.ai-work-group-body-inner', ['overflow: hidden']],
    ['.ai-step-icon', ['width: 20px', 'height: 20px']],
    ['.ai-step-title', ['font-size: 14px', 'background: none']],
    ['.ai-tool-chip-caret', ['display: inline-block']],
    ['.ai-scope-hint::before', ['border-radius: 50%']],
  ])('%s has its base rule', (sel, decls) => {
    const body = ruleBody(sel)
    expect(body, `base rule for ${sel}`).toBeTruthy()
    for (const d of decls) expect(body).toContain(d)
  })

  it.each([
    'ai-summary-pulse',
    'ai-hourglass-flip',
    'ai-tool-dot-grow',
    'ai-tool-dot-shrink',
    'ai-row-ease-in',
  ])('@keyframes %s is defined', (name) => {
    expect(css).toMatch(new RegExp(`@keyframes\\s+${name}\\s*\\{`))
  })

  it('spinner dots carry their grow/shrink animations', () => {
    expect(ruleBodies('.ai-tool-chip-spinner::before').some((b) => b.includes('ai-tool-dot-grow'))).toBe(true)
    expect(ruleBodies('.ai-tool-chip-spinner::after').some((b) => b.includes('ai-tool-dot-shrink'))).toBe(true)
  })
})

describe('docs AI panel stylesheet imports', () => {
  it('imports the shared panel and composer stylesheets', () => {
    expect(css).toMatch(/@import\s+['"]@chaoffice\/ui\/genspark-panel\.css['"]/)
    expect(css).toMatch(/@import\s+['"]@chaoffice\/ui\/ai-composer\.css['"]/)
  })

  it.each([
    ['empty-state', panelCss, '.ai-chat-empty'],
    ['starter list', panelCss, '.ai-starter-list'],
    ['starter button', panelCss, '.ai-starter'],
    ['error line', panelCss, '.ai-msg-error'],
    ['typing dots', panelCss, '.ai-typing-dots'],
    ['composer shell', composerCss, '.ai-composer'],
    ['input box', composerCss, '.ai-input-box'],
    ['input footer', composerCss, '.ai-input-footer'],
  ])('%s base rule lives in the imported sheet', (_name, sheet, sel) => {
    const body = sheet.match(new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.]/g, '\\.')}\\s*\\{`))
    expect(body, `base rule for ${sel}`).toBeTruthy()
  })
})
