import { describe, expect, it } from 'vitest'
import { strings } from '../src/renderer/src/strings'

// LOCAL(2026-12-12, main@58ba07ded): 首页补翻译守卫（R51）——此前 vi/tr 整页回退中文、cs 混入繁体原文，
// 另有 17 种语言的欢迎卡片/购买页/反馈对话框一直是英文。上游同步新增键时只带 zh+en，两种缺口都会回来。
// 上游若自带各语言完整词条，可放宽 SAME_AS_ENGLISH 名单；本文件是本地测试，不随同步移动。

/**
 * Every UI language shows its own text on the Home screen. Two kinds of gap
 * reached users before this guard existed:
 *
 * - a locale fell back to the Chinese source (vi and tr showed Chinese, cs
 *   carried Traditional copies), and
 * - a locale fell back to English for prose (the landing cards, the purchase
 *   page and the feedback dialog were English in 17 languages).
 *
 * An upstream sync adds keys with zh and en only, which brings both back, so
 * each check names the locale and the key that regressed.
 */

const locales = Object.keys(strings) as Array<keyof typeof strings>
const CJK = /[\u3400-\u9fff]/

/**
 * the legal name is written the same way in every language, and Japanese and
 * Korean spell the product name with the same characters as the Chinese table
 */
const SHARED_WITH_CHINESE = new Set(['companyName', 'purchaseProductOffice', 'purchaseProductOs'])

/** brands, format names and payment methods that are the same word everywhere */
const SAME_AS_ENGLISH_EVERYWHERE = new Set([
  'brandName',
  'companyName',
  'purchaseProductOffice',
  'purchaseProductOs',
  'welcomeOsName',
  'welcomeOfficeName',
  'welcomePlazaName',
  'welcomePodName',
  'welcomeCmdName',
  'welcomeAssistantName',
  'navCloud',
  'newHtml',
  'newMarkdown',
  'channelBeta',
  'chatAssistantCount',
  'wechatPayLabel',
  'alipayPayLabel',
  'acWxWechat',
  'rsProtocolOss',
  // 协议名是产品专名，各语言与英文同形（R54 #3303 随轮）
  'setAiApiResponses',
])

/**
 * words a language spells exactly like English ("Menu" in French, "Name" in
 * German, "Recent" in Dutch …). Anything else that still equals the English
 * row is an untranslated string.
 */
const SAME_AS_ENGLISH: Record<string, readonly string[]> = {
  fr: [
    'appMenu',
    'appVersion',
    'askThreadsTitle',
    'channelStable',
    'chatAssistant',
    'chatExportAssistant',
    'chatModeLabel',
    'chatModePlan',
    'feedbackSubtitle',
    'feedbackTypeLabel',
    'intgSkillsCatFinance',
    'intgSkillsCatMarketing',
    'newDoc',
    'setGrpInterface',
    'setMcpPort',
    'setUnitPi',
    'setUnitPt',
    'versionLabel',
  ],
  de: [
    'appVersion',
    'chatConfirmFeedback',
    'chatModePlan',
    'colName',
    'feedback',
    'feedbackSubtitle',
    'intgSkillsCatBusiness',
    'intgSkillsCatMarketing',
    'intgSkillsRead',
    'mcpMgName',
    'newWhiteboard',
    'rsName',
    'secChats',
    'setAiEndpointName',
    'setGithub',
    'setMcpPort',
    'setSecSkills',
    'versionLabel',
  ],
  es: [
    'chatModePlan',
    'intgSkillsCatLegal',
    'intgSkillsCatMarketing',
    'secChats',
    'setAiEndpoint',
    'setGrpExperimental',
    'setSecGeneral',
    'setUnitPi',
  ],
  id: [
    'appMenu',
    'chatModeLabel',
    'fileCountOne',
    'folderType',
    'intgSkillsCatData',
    'itemCountOne',
    'mcpMgEdit',
    'setAiEndpoint',
    'setAiModelId',
    'setEmail',
    'setMcpPort',
    'zcProjFolder',
  ],
  pt: [
    'appMenu',
    'intgSkillsCatMarketing',
    'itemCountOne',
    'setAiEndpoint',
    'setGrpInterface',
    'setGrpExperimental',
  ],
  it: [
    'account',
    'appMenu',
    'fileCountOne',
    'intgSkillsCatBusiness',
    'intgSkillsCatMarketing',
    'setAiEndpoint',
    'setEmail',
    'setSecAccount',
  ],
  pl: [
    'appMenu',
    'chatModePlan',
    'folderType',
    'intgSkillsCatHr',
    'intgSkillsCatMarketing',
    'setAiModelId',
    'setMcpPort',
    'zcProjFolder',
  ],
  cs: [
    'intgSkillsCatData',
    'intgSkillsCatFinance',
    'intgSkillsCatHr',
    'intgSkillsCatMarketing',
    'setAiModelId',
    'setMcpPort',
  ],
  nl: [
    'account',
    'appMenu',
    'chatCount',
    'chatCountOne',
    'chatModePlan',
    'cloudSortRecent',
    'credits',
    'feedback',
    'feedbackTypeLabel',
    'intgSkillsCatData',
    'intgSkillsCatHr',
    'intgSkillsCatMarketing',
    'intgSkillsRead',
    'itemCount',
    'itemCountOne',
    'mcpMgToolsCount',
    'navRecent',
    'newWhiteboard',
    'projCountOne',
    'rsProtocol',
    'secChats',
    'secRecent',
    'setAiModelId',
    'setAiProvider',
    'setGrpInterface',
    'setSecAccount',
    'setUnitCm',
    'setUnitIn',
    'setUnitMm',
  ],
  ms: [
    'appMenu',
    'folderType',
    'intgSkillsCatData',
    'intgSkillsImport',
    'intgSkillsImportFolder',
    'itemCountOne',
    'setAiModelId',
    'setMcpPort',
    'zcProjFolder',
  ],
  vi: ['appMenu', 'setEmail'],
  tr: ['chatModePlan', 'setAiModelId'],
  hu: ['intgSkillsCatHr', 'intgSkillsCatMarketing', 'setMcpPort'],
}

/** characters that only occur in Simplified text (each has a different Traditional form) */
const SIMPLIFIED_ONLY =
  /[设认开关闭复删编辑选择视图签页钮键盘语记录错误尝试处数库联络连储账号销验证码购买价档级类顾馈议问题应该当时间钟击双动缩还颜样线栏侧运启继续导进备这个们为来说请读写会后发实际显隐创项单变环够虽报周对无获弹触滚载]/

/** the landing prompt joins these with no separator, so scripts written with spaces need the trailing one */
const PROMPT_FRAGMENTS = [
  'welcomeOpen1',
  'welcomeOpen2',
  'welcomeOpen3',
  'welcomeOpen4',
  'welcomeAbility1',
  'welcomeAbility2',
  'welcomeAbility3',
  'welcomeAbility4',
]
const FRAGMENTS_WITHOUT_SPACES = new Set(['ja', 'zh-TW'])

/** scripts that begin a sentence with a capital letter; an ability fragment always follows a full stop */
const CASED_SCRIPTS = new Set([
  'en',
  'vi',
  'tr',
  'hu',
  'fr',
  'de',
  'es',
  'id',
  'ru',
  'pt',
  'it',
  'pl',
  'cs',
  'nl',
  'ms',
])
const ABILITY_FRAGMENTS = PROMPT_FRAGMENTS.slice(4)

/** Japanese and Traditional Chinese may equal the Simplified source character for character */
const MAY_SHARE_CHINESE_TEXT = new Set(['zh', 'zh-TW', 'ja'])

describe('home-screen strings are translated in every language', () => {
  it.each(locales)('locale %s never shows the Chinese source text', (locale) => {
    if (MAY_SHARE_CHINESE_TEXT.has(locale)) return
    const table = strings[locale] as Record<string, string>
    const leaks = Object.entries(table)
      .filter(
        ([key, value]) =>
          !SHARED_WITH_CHINESE.has(key) &&
          CJK.test(value) &&
          value === (strings.zh as Record<string, string>)[key],
      )
      .map(([key]) => key)
    expect(leaks, `${locale} falls back to Chinese for`).toEqual([])
  })

  it.each(locales)('locale %s never shows untranslated English prose', (locale) => {
    if (locale === 'zh' || locale === 'en') return
    const table = strings[locale] as Record<string, string>
    const english = strings.en as Record<string, string>
    const chinese = strings.zh as Record<string, string>
    const allowed = SAME_AS_ENGLISH[locale] ?? []
    const leaks = Object.entries(table)
      .filter(
        ([key, value]) =>
          !SAME_AS_ENGLISH_EVERYWHERE.has(key) &&
          !allowed.includes(key) &&
          value === english[key] &&
          CJK.test(chinese[key] ?? ''),
      )
      .map(([key]) => key)
    expect(
      leaks,
      `${locale} shows English for (translate it, or list it in SAME_AS_ENGLISH if it is the same word)`,
    ).toEqual([])
  })

  it('zh-TW carries no Simplified-only characters', () => {
    const leaks = Object.entries(strings['zh-TW'] as Record<string, string>)
      .filter(([key, value]) => key !== 'companyName' && SIMPLIFIED_ONLY.test(value))
      .map(([key, value]) => `${key}: ${value}`)
    expect(leaks).toEqual([])
  })

  it.each(locales)('locale %s keeps the landing prompt fragments joinable', (locale) => {
    if (locale === 'zh') return
    const table = strings[locale] as Record<string, string>
    const broken = PROMPT_FRAGMENTS.filter((key) => {
      const value = table[key] ?? ''
      return FRAGMENTS_WITHOUT_SPACES.has(locale) ? /\s$/.test(value) : !/ $/.test(value)
    })
    expect(broken, `${locale} joins the landing prompt with a wrong spacing at`).toEqual([])
  })

  it.each(locales)('locale %s starts each landing ability fragment as a sentence', (locale) => {
    if (!CASED_SCRIPTS.has(locale)) return
    const table = strings[locale] as Record<string, string>
    const lowercase = ABILITY_FRAGMENTS.filter((key) => /^[a-zà-ÿа-я]/.test(table[key] ?? ''))
    expect(lowercase, `${locale} starts a sentence with a lowercase letter at`).toEqual([])
  })
})
