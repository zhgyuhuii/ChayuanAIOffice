// LOCAL(2026-12-05): chaMind dicts — three domain shards (app / data / ai) × 23 languages.
// zh defines the key set; every other language must carry the same keys (LangDicts enforces it
// at compile time, tests/i18n-key-parity.test.ts at CI). No en-fallback hack: before this file
// was unified, non-zh/en UI languages silently rendered English (the old withAi() shim).
import { defineStrings } from '@chaoffice/i18n'
import { appZh } from './app/zh'
import { appEn } from './app/en'
import { appJa } from './app/ja'
import { appKo } from './app/ko'
import { appFr } from './app/fr'
import { appDe } from './app/de'
import { appEs } from './app/es'
import { appTh } from './app/th'
import { appId } from './app/id'
import { appRu } from './app/ru'
import { appAr } from './app/ar'
import { appPt } from './app/pt'
import { appIt } from './app/it'
import { appPl } from './app/pl'
import { appCs } from './app/cs'
import { appNl } from './app/nl'
import { appMs } from './app/ms'
import { appHe } from './app/he'
import { appHi } from './app/hi'
import { appVi } from './app/vi'
import { appTr } from './app/tr'
import { appHu } from './app/hu'
import { appZhTw } from './app/zh-TW'
import { dataZh } from './data/zh'
import { dataEn } from './data/en'
import { dataJa } from './data/ja'
import { dataKo } from './data/ko'
import { dataFr } from './data/fr'
import { dataDe } from './data/de'
import { dataEs } from './data/es'
import { dataTh } from './data/th'
import { dataId } from './data/id'
import { dataRu } from './data/ru'
import { dataAr } from './data/ar'
import { dataPt } from './data/pt'
import { dataIt } from './data/it'
import { dataPl } from './data/pl'
import { dataCs } from './data/cs'
import { dataNl } from './data/nl'
import { dataMs } from './data/ms'
import { dataHe } from './data/he'
import { dataHi } from './data/hi'
import { dataVi } from './data/vi'
import { dataTr } from './data/tr'
import { dataHu } from './data/hu'
import { dataZhTw } from './data/zh-TW'
import { aiStrings } from './strings-ai'

export const strings = defineStrings({
  zh: { ...appZh, ...dataZh, ...aiStrings.zh },
  en: { ...appEn, ...dataEn, ...aiStrings.en },
  ja: { ...appJa, ...dataJa, ...aiStrings.ja },
  ko: { ...appKo, ...dataKo, ...aiStrings.ko },
  fr: { ...appFr, ...dataFr, ...aiStrings.fr },
  de: { ...appDe, ...dataDe, ...aiStrings.de },
  es: { ...appEs, ...dataEs, ...aiStrings.es },
  th: { ...appTh, ...dataTh, ...aiStrings.th },
  id: { ...appId, ...dataId, ...aiStrings.id },
  ru: { ...appRu, ...dataRu, ...aiStrings.ru },
  ar: { ...appAr, ...dataAr, ...aiStrings.ar },
  pt: { ...appPt, ...dataPt, ...aiStrings.pt },
  it: { ...appIt, ...dataIt, ...aiStrings.it },
  pl: { ...appPl, ...dataPl, ...aiStrings.pl },
  cs: { ...appCs, ...dataCs, ...aiStrings.cs },
  nl: { ...appNl, ...dataNl, ...aiStrings.nl },
  ms: { ...appMs, ...dataMs, ...aiStrings.ms },
  he: { ...appHe, ...dataHe, ...aiStrings.he },
  hi: { ...appHi, ...dataHi, ...aiStrings.hi },
  vi: { ...appVi, ...dataVi, ...aiStrings.vi },
  tr: { ...appTr, ...dataTr, ...aiStrings.tr },
  hu: { ...appHu, ...dataHu, ...aiStrings.hu },
  'zh-TW': { ...appZhTw, ...dataZhTw, ...aiStrings['zh-TW'] },
})
