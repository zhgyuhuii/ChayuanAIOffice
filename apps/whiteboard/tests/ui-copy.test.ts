// LOCAL(R51): 白板用户可见文案守卫——字符串字面量与 JSX 文本里不得出现上游品牌。
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '../src')
const UPSTREAM_BRAND = /genspark|genoffice|genteam/i
/** the shared panel stylesheet, named after the kit it came from */
const KEPT = new Set(['@chaoffice/ui/genspark-panel.css'])
const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g
const JSX_TEXT = />([^<>{}]+)</g

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = join(dir, entry.name)
    if (entry.isDirectory()) files(at, out)
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(at)
  }
  return out
}

/**
 * What a user can read: string literals (the bilingual t('English', '中文')
 * helper only takes literals) and JSX text. Identifiers are not text — the
 * Genspark* components of the shared kit and the gsk* channel names are kept
 * under the brand policy; what they draw on screen is this product's own.
 */
function shownText(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const literals = [...text.matchAll(LITERAL)].map((match) => match[0].slice(1, -1))
  const nodes = [...text.matchAll(JSX_TEXT)].map((match) => match[1])
  return [...literals, ...nodes].filter((piece) => !KEPT.has(piece))
}

describe('text the whiteboard shows', () => {
  it('names no upstream brand', () => {
    const offenders = files(SRC).flatMap((file) =>
      shownText(file)
        .filter((piece) => UPSTREAM_BRAND.test(piece))
        .map((piece) => `${relative(SRC, file)}: ${piece.slice(0, 60)}`),
    )
    expect(offenders).toEqual([])
  })

  it('checks enough source to mean it', () => {
    // a guard that reads nothing passes for the wrong reason
    expect(files(SRC).length).toBeGreaterThan(10)
    expect(files(SRC).flatMap(shownText).length).toBeGreaterThan(300)
  })

  it('titles itself with this product in its manifest and its page', () => {
    const manifest = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8')) as Record<
      string,
      unknown
    >
    for (const field of ['name', 'productName', 'description', 'author']) {
      expect(String(manifest[field])).not.toMatch(UPSTREAM_BRAND)
    }
    expect(readFileSync(join(SRC, 'renderer/index.html'), 'utf8')).not.toMatch(UPSTREAM_BRAND)
  })
})
