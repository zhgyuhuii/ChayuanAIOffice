// LOCAL(2026-12-05): data-catalog name lookups — dict keys derive mechanically from catalog ids
// (skeleton / palette / marker / sticker / template ids), so an entry added to theme.ts resolves
// automatically and the i18n coverage guard test fails when a derived key is missing from a dict.
// Consumer surfaces call these instead of touching `label`/`name` fields on the catalog defs.
import { strings } from './strings'
import { t, type StringKey } from './locale'

const camel = (s: string): string =>
  s.replace(/[-_.]+([a-zA-Z0-9])/g, (_, c) => c.toUpperCase()).replace(/^([a-z])/, (m) => m.toUpperCase())

/** derived key present in the zh key set? (unknown ids degrade to their camel tail, never a raw key) */
const has = (key: string): boolean => key in strings.zh

const cat = (prefix: string, tail: string): string => {
  const key = (prefix + camel(tail)) as StringKey
  return has(key) ? t(key) : camel(tail)
}

/** structure ids like org.xmind.ui.logic.right — drop the org/xmind/ui noise, keep the tail */
export const structureName = (id: string): string =>
  cat('strc', id.split('.').filter((p) => !['org', 'xmind', 'ui'].includes(p)).join('_'))
export const skeletonName = (id: string): string => cat('sk', id.replace(/^sk-/, ''))
export const shapeName = (id: string): string => cat('shp', id)
export const paletteName = (id: string): string => cat('pal', id)
export const variationName = (id: string): string => cat('var', id)
export const pitchThemeName = (id: string): string => cat('pth', id)
export const markerLabel = (id: string): string => cat('mk', id)
export const markerGroupLabel = (group: string): string => cat('mkGrp', group)
export const stickerLabel = (id: string): string => cat('stk', id.replace(/^stk-/, ''))
export const templateName = (id: string): string => cat('tplName', id.replace(/^tpl-/, ''))
export const tplCategoryLabel = (key: string): string => cat('tplCat', key)
export const tplFamilyLabel = (key: string): string => cat('tplFam', key)
