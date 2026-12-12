#!/usr/bin/env node
// LOCAL(2026-12-12, main@58ba07ded): 用户裁定「不要任何充值、不跳转 genspark.ai、
// 统一指向 aidooo.com 购买页」。本闸只守用户可见面——翻译表里的字符串字面量都是
// 显示给用户的，其中不得出现 genspark.ai；代码里与该服务通信的 URL / host 匹配串
// 不在扫描范围（改=断功能，CLAUDE.md「Brand mapping」豁免不变）。
//
// User-facing copy never sends people to the upstream service. `genspark.ai`
// remains legitimate where code talks to it (API hosts, host allow-lists, XML
// namespaces, CDN referers). Translation tables are text a user reads, so no
// string in them may name it, and the exhausted-quota message must point at
// this product's own buy page. Upstream ships "top up at genspark.ai/pricing"
// in every locale of that message, so each sync tries to bring it back.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const UPSTREAM_HOST = /genspark\.ai/i
const BUY_PAGE = 'aidooo.com'
const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g

const git = spawnSync('git', ['ls-files'], { encoding: 'utf8' })
if (git.status !== 0) {
  console.error(git.stderr)
  process.exit(git.status ?? 1)
}
const root = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim()

/** a translation table: per-language shards under i18n/, or an inline strings/i18n table */
function isTranslationTable(file) {
  if (!/^(apps|packages)\/[^/]+\/src\//.test(file)) return false
  if (/\.(test|spec)\.|\/tests?\/|__tests__|fixture/.test(file)) return false
  if (!/\.(ts|tsx|js|mjs|json)$/.test(file)) return false
  if (file.includes('/i18n/')) return true
  return /\/(strings|i18n)[\w-]*\.(ts|tsx|js|mjs)$/.test(file)
}

function literals(text) {
  return [...text.matchAll(LITERAL)].map((match) => ({
    value: match[0].slice(1, -1),
    at: match.index ?? 0,
  }))
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length

const files = git.stdout.trim().split('\n').filter(isTranslationTable)
const violations = []
let quotaMessages = 0

for (const file of files) {
  const text = readFileSync(join(root, file), 'utf8')
  for (const { value, at } of literals(text)) {
    if (UPSTREAM_HOST.test(value)) {
      violations.push(`  ${file}:${lineOf(text, at)}: ${value.trim().slice(0, 90)}`)
    }
    // the message a user reads when the AI quota runs out (key named aiCreditsExhausted)
    const before = text.slice(Math.max(0, at - 60), at)
    if (/aiCreditsExhausted\s*:\s*\n?\s*$/.test(before)) {
      quotaMessages++
      if (!value.includes(BUY_PAGE)) {
        violations.push(
          `  ${file}:${lineOf(text, at)}: quota message without ${BUY_PAGE}: ${value.trim().slice(0, 70)}`,
        )
      }
    }
  }
}

if (violations.length > 0) {
  console.error(
    `User-facing copy refers to the upstream service (${violations.length}):\n` +
      violations.join('\n') +
      `\nTranslation tables are shown to users. Point them at ${BUY_PAGE} instead; ` +
      'URLs the code itself calls are not part of this check.',
  )
  process.exit(1)
}
console.log(
  `check-upstream-links: OK (${files.length} translation tables, ${quotaMessages} quota messages point at ${BUY_PAGE})`,
)
