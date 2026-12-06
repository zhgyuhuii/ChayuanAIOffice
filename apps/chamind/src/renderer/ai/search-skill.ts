// src/renderer/ai/search-skill.ts
// LOCAL(2026-12-04, base apps/html ai/search-skill.ts): 联网搜索 AgentSkill——
// 与 docs/sheets/slides 的 web_search 同一主进程来源。
import type { AgentSkill } from '@chaoffice/agent-core'
import { t } from '../i18n/locale'

const SEARCH_SYSTEM_PROMPT = `## Web search
- When you need up-to-date information, data, or facts beyond the mind map, use web_search; never fabricate numbers from memory.
- When search results feed the map, put the data source (a link or a source name) into the topic's notes.`

/** Web-search AgentSkill (same main-process source as docs/sheets/slides web_search). */
export function createSearchSkill(): AgentSkill {
  return {
    id: 'search',
    systemPrompt: SEARCH_SYSTEM_PROMPT,
    tools: [
      {
        name: 'web_search',
        description:
          'Search the web for textual information (references/data/facts). Use when you need up-to-date information or are unsure about a fact. Returns titles/links/snippets.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search keywords' },
            maxResults: { type: 'integer', description: 'Maximum number of results, default 6' },
          },
          required: ['query'],
        },
      },
    ],
    executeTool: async (call) => {
      if (call.name !== 'web_search') {
        return { output: `Unknown tool: ${call.name}`, isError: true, summary: call.name }
      }
      const query = String(call.input.query ?? '').trim()
      if (!query) {
        return { output: 'query must not be empty', isError: true, summary: t('aiToolWebSearch') }
      }
      const r = await window.chamindApi.webSearch(query, Number(call.input.maxResults) || 6)
      // a backend failure must not read as "no results" — the model would fabricate conclusions
      if (r.method === 'error') {
        return {
          output: `web search failed (service error, not an empty result — you may retry): ${r.error ?? 'unknown error'}`,
          isError: true,
          summary: t('aiToolWebSearch'),
        }
      }
      const lines: string[] = []
      if (r.answer) lines.push(`Direct answer: ${r.answer}\n`)
      r.results.forEach((it, i) => lines.push(`${i + 1}. ${it.title}\n   ${it.url}\n   ${it.snippet}`))
      return {
        output: lines.join('\n') || '(no results)',
        mutated: false,
        summary: t('aiToolWebSearchDone', { query, count: r.results.length }),
      }
    },
  }
}
