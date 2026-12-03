// LOCAL(2026-12-03, base apps/html strings.ts): chaMind dicts — zh/en
// authoritative; other languages copy en until their per-language pass.
import { defineStrings } from '@chaoffice/i18n'
import { appStrings } from './strings-app'

const { zh, en } = appStrings
// const-asserted zh/en share one key set; en backs the other languages
const enAll: Record<keyof typeof zh, string> = { ...en }

export const strings = defineStrings({
  zh,
  en,
  ja: enAll,
  ko: enAll,
  fr: enAll,
  de: enAll,
  es: enAll,
  th: enAll,
  id: enAll,
  ru: enAll,
  ar: enAll,
  pt: enAll,
  it: enAll,
  pl: enAll,
  cs: enAll,
  nl: enAll,
  ms: enAll,
  he: enAll,
  hi: enAll,
  vi: enAll,
  tr: enAll,
  hu: enAll,
  'zh-TW': enAll,
})
