// LOCAL(R51): 白板名称国际化——此前 `WHITEBOARD_NAME = 'AI WHITEBOARD'` 一处英文
// 常量通用于 tab 标题/菜单/Home 行/默认画板名/对话框过滤器。口径沿用 shell 主进程表
// 对 Markdown 的裁定（见 apps/shell/tests/main-locale-tables.test.ts）：zh 用中性格式名
// 「白板」，其他语言用各自的「Whiteboard」，任何语言都不带陈旧的 "AI " 前缀。
import { defineStrings, normalizeLang } from '@chaoffice/i18n'

const strings = defineStrings({
  zh: { name: '白板', untitled: '未命名白板' },
  en: { name: 'Whiteboard', untitled: 'Untitled Whiteboard' },
  vi: { name: 'Bảng trắng', untitled: 'Bảng trắng chưa có tiêu đề' },
  tr: { name: 'Beyaz Tahta', untitled: 'Adsız Beyaz Tahta' },
  hu: { name: 'Tábla', untitled: 'Névtelen tábla' },
  ja: { name: 'ホワイトボード', untitled: '無題のホワイトボード' },
  ko: { name: '화이트보드', untitled: '제목 없는 화이트보드' },
  fr: { name: 'Tableau blanc', untitled: 'Tableau blanc sans titre' },
  de: { name: 'Whiteboard', untitled: 'Unbenanntes Whiteboard' },
  es: { name: 'Pizarra', untitled: 'Pizarra sin título' },
  th: { name: 'กระดาน', untitled: 'กระดานไม่มีชื่อ' },
  id: { name: 'Papan Tulis', untitled: 'Papan Tulis Tanpa Judul' },
  ru: { name: 'Доска', untitled: 'Безымянная доска' },
  ar: { name: 'لوحة بيضاء', untitled: 'لوحة بيضاء بدون عنوان' },
  pt: { name: 'Quadro branco', untitled: 'Quadro branco sem título' },
  it: { name: 'Lavagna', untitled: 'Lavagna senza titolo' },
  pl: { name: 'Tablica', untitled: 'Tablica bez nazwy' },
  cs: { name: 'Tabule', untitled: 'Tabule bez názvu' },
  nl: { name: 'Whiteboard', untitled: 'Naamloos whiteboard' },
  ms: { name: 'Papan Putih', untitled: 'Papan Putih Tanpa Tajuk' },
  he: { name: 'לוח', untitled: 'לוח ללא שם' },
  hi: { name: 'व्हाइटबोर्ड', untitled: 'शीर्षकहीन व्हाइटबोर्ड' },
  'zh-TW': { name: '白板', untitled: '未命名白板' },
})

/** English label for agent-facing (MCP) strings; user-visible names go through whiteboardNames() */
export const WHITEBOARD_NAME = 'Whiteboard'

export interface WhiteboardNames {
  /** the format's display name — dialog filters, the page title, export file names */
  name: string
  /** default title of a never-saved board (also the suggested file name) */
  untitled: string
}

/** the whiteboard's names in a UI language ('zh-CN', 'en', 'zh-Hant', … all accepted) */
export function whiteboardNames(rawLang: string | null | undefined): WhiteboardNames {
  const lang = normalizeLang(rawLang)
  return { name: strings[lang].name, untitled: strings[lang].untitled }
}
