// LOCAL(2026-12-05): user-visible default titles the reducer/archive/export paths bake into
// documents. chamind-core stays i18n-free — the renderer pushes translated values once at
// bootstrap and on every language change (App.tsx), so a mid-session switch re-titles defaults.
export interface CoreDefaultTitles {
  /** new sheet root topic (zh 中心主题) */
  centralTopic: string
  /** untitled sheet/workbook name (zh 未命名导图) */
  unnamedMap: string
  /** topic created without an explicit title (zh 新主题) */
  newTopic: string
  /** detached/floating topic (zh 自由主题) */
  floatingTopic: string
  /** summary entity (zh 概要) */
  summaryTopic: string
  /** Markdown outline prefix for summary rows (zh 〔概要〕) */
  summaryMarkdownPrefix: string
}

const defaults: CoreDefaultTitles = {
  centralTopic: '中心主题',
  unnamedMap: '未命名导图',
  newTopic: '新主题',
  floatingTopic: '自由主题',
  summaryTopic: '概要',
  summaryMarkdownPrefix: '〔概要〕',
}

export function setCoreDefaultTitles(next: Partial<CoreDefaultTitles>): void {
  Object.assign(defaults, next)
}

export function coreDefaultTitle(key: keyof CoreDefaultTitles): string {
  return defaults[key]
}
