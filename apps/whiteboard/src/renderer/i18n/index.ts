// LOCAL(2026-12-12, main@58ba07ded): 白板界面 23 语的查表入口（R51）。上游的界面文案是 `t(英文, 中文)`
// 二选一，其余语言只能看英文；这里让同一个 t() 按界面语言查 ./<lang>.ts 词表（以英文原文为键）。
// 上游若自带多语方案可删本目录并撤回 App.tsx / AiPanel.tsx / main.tsx 的挂载行；上游沿用 t(en, cn) 签名期间保留。
import { format, normalizeLang, type Lang } from '@chaoffice/i18n'
import { failureText } from '../../shared/failure-strings'
import { ar } from './ar'
import { cs } from './cs'
import { de } from './de'
import { es } from './es'
import { fr } from './fr'
import { he } from './he'
import { hi } from './hi'
import { hu } from './hu'
import { id } from './id'
import { it } from './it'
import { ja } from './ja'
import { ko } from './ko'
import { ms } from './ms'
import { nl } from './nl'
import { pl } from './pl'
import { pt } from './pt'
import { ru } from './ru'
import { th } from './th'
import { tr } from './tr'
import { vi } from './vi'
import { zh } from './zh'
import { zhTW } from './zh-TW'

type Key = keyof typeof zh
type Table = Record<Key, string>

export const uiTables = {
  zh,
  en: Object.fromEntries(Object.keys(zh).map((key) => [key, key])) as Table,
  ja,
  ko,
  fr,
  de,
  es,
  th,
  id,
  ru,
  ar,
  pt,
  it,
  pl,
  cs,
  nl,
  ms,
  he,
  hi,
  'zh-TW': zhTW,
  vi,
  tr,
  hu,
} satisfies Record<Lang, Table>

/** the text of something a promise rejected with or a try block threw */
function messageOf(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason)
}

/**
 * Same signature as upstream's `t(en, cn)`, plus an optional placeholder bag for
 * the one label that interpolates (`'Selection ({n})'`), plus `error` for a
 * thrown message.
 */
export type TFunc = ((
  en: string,
  cn: string,
  params?: Record<string, string | number>,
) => string) & {
  /** a message the whiteboard throws (always English), in the UI language */
  error: (reason: unknown) => string
}

/** the whiteboard's text in a UI language ('zh-CN', 'en', 'zh-Hant', … all accepted) */
export function makeT(rawLang: string | null | undefined): TFunc {
  const lang = normalizeLang(rawLang)
  const table = uiTables[lang] as Record<string, string>
  // a message the code throws: the UI table, then the failure table shared with the main process
  const message = (en: string): string =>
    Object.hasOwn(table, en) ? table[en] : failureText(lang, en)
  const translate: TFunc = (en, cn, params) => {
    let text: string
    if (lang === 'zh') text = cn
    else if (lang !== 'en' && Object.hasOwn(table, en)) text = table[en]
    // a string upstream added after these tables: Chinese scripts get the call
    // site's own text, everyone else the failure table's entry or the English
    // one, until the guard reports it
    else if (lang === 'zh-TW') text = cn
    else text = failureText(lang, en)
    return params ? format(text, params) : text
  }
  translate.error = (reason) => message(messageOf(reason))
  return translate
}
