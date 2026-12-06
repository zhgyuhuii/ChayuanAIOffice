// LOCAL(2026-12-04, base apps/html i18n/strings-ai.ts): chaMind AI 面板词条。
// 通用面板词条（标题/页签/历史/输入卡/错误文案/工具反馈）整套收割自 html 的 23 语
// shard + 多会话本地词条；chaMind 专属措辞（空态/起手式/导图工具/Ribbon 预设）经
// local/ai-chamind 覆盖层后置合并，非 zh/en 语言取其 en 值。
import { defineStrings } from '@chaoffice/i18n'
import { zh } from './ai/zh'
import { en } from './ai/en'
import { ja } from './ai/ja'
import { ko } from './ai/ko'
import { fr } from './ai/fr'
import { de } from './ai/de'
import { es } from './ai/es'
import { th } from './ai/th'
import { id } from './ai/id'
import { ru } from './ai/ru'
import { ar } from './ai/ar'
import { pt } from './ai/pt'
import { it } from './ai/it'
import { pl } from './ai/pl'
import { cs } from './ai/cs'
import { nl } from './ai/nl'
import { ms } from './ai/ms'
import { he } from './ai/he'
import { hi } from './ai/hi'
import { zhTW } from './ai/zh-TW'
import { vi } from './ai/vi'
import { tr } from './ai/tr'
import { hu } from './ai/hu'
import { localStrings } from './local/ai-local'
import { cmStrings } from './local/ai-chamind'

/** User-visible strings for the AI panel and tool feedback (LLM prompts are not here) */
export const aiStrings = defineStrings({
  zh: { ...zh, ...localStrings.zh, ...cmStrings.zh },
  en: { ...en, ...localStrings.en, ...cmStrings.en },
  ja: { ...ja, ...localStrings.ja, ...cmStrings.ja },
  ko: { ...ko, ...localStrings.ko, ...cmStrings.ko },
  fr: { ...fr, ...localStrings.fr, ...cmStrings.fr },
  de: { ...de, ...localStrings.de, ...cmStrings.de },
  es: { ...es, ...localStrings.es, ...cmStrings.es },
  th: { ...th, ...localStrings.th, ...cmStrings.th },
  id: { ...id, ...localStrings.id, ...cmStrings.id },
  ru: { ...ru, ...localStrings.ru, ...cmStrings.ru },
  ar: { ...ar, ...localStrings.ar, ...cmStrings.ar },
  pt: { ...pt, ...localStrings.pt, ...cmStrings.pt },
  it: { ...it, ...localStrings.it, ...cmStrings.it },
  pl: { ...pl, ...localStrings.pl, ...cmStrings.pl },
  cs: { ...cs, ...localStrings.cs, ...cmStrings.cs },
  nl: { ...nl, ...localStrings.nl, ...cmStrings.nl },
  ms: { ...ms, ...localStrings.ms, ...cmStrings.ms },
  he: { ...he, ...localStrings.he, ...cmStrings.he },
  hi: { ...hi, ...localStrings.hi, ...cmStrings.hi },
  'zh-TW': { ...zhTW, ...localStrings['zh-TW'], ...cmStrings['zh-TW'] },
  vi: { ...vi, ...localStrings.vi, ...cmStrings.vi },
  // html 把 tr 的多会话词条错接到 zh 上（localStrings 无 tr 键）；这里按 en 回退
  tr: { ...tr, ...localStrings.tr, ...cmStrings.tr },
  hu: { ...hu, ...localStrings.hu, ...cmStrings.hu },
})
