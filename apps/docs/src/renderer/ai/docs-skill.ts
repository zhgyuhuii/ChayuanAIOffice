import { placeholderInstruction } from './redact'
import { redactLabelsOf } from './redact-view'
import type { Editor } from '@tiptap/core'
import { DEGRADED_PROTOCOL_SUFFIX, degradedToolLines } from '@chaoffice/agent-core'
import type { AgentSkill } from '@chaoffice/agent-core'
import { DOCS_SYSTEM_PROMPT_SLIM } from './docs-system-prompt-slim'
import { scopeToolsForIntent, slimToolDefs } from './assistant-tool-scope'
import type { AiImageSource } from '../../shared/ipc'
import {
  buildDocContext,
  buildSelectionOnlyContext,
  getSelectionScope,
  type AiTrack,
  type NumIds,
} from './protocol'
import { SCOPE_OFF_TOOLS, runScopedTool } from './selection-scope'
import { clearAiScope, setAiScope } from '../editor/ai-scope-guard'
import type { AiDocWriter } from './doc-writer'
import type { AiPageSetupAccess } from './page-setup'
import {
  AGENT_TOOLS,
  executeTool,
  markDocSeen,
  type AiCommentsAccess,
  type AiHeaderFooterAccess,
  type FrozenSelection,
  type AiDocExtras,
} from './tools'
import type { AiNotesAccess } from './note-ops'

const _IMAGE_GEN_OFF_NOTE =
  '\n\nNote: generate_image is currently unavailable (no image model configured in Settings → 生图、媒体与搜索). Do not call or promise it; use image_search for imagery.'

/**
 * One-line steering from the global default image source
 * (docs/image-source-plan.md #9 — the interactive docs counterpart of the
 * deck-level picker). 'auto' stays the model's call; 'local' has no pool in
 * interactive docs (folder pools are a deck-generation concept), so it steers
 * like 'auto'. Every line yields to an explicit per-request source ask.
 */
const IMAGE_SOURCE_DIRECTIVE: Record<AiImageSource, string> = {
  auto: '',
  local: '',
  web: '- Image source preference: web images — pick image_search first for pictures; use generate_image only when the user explicitly asks for AI-generated art.',
  model:
    '- Image source preference: AI generation — pick generate_image first for illustrations; when it is unavailable (no image model configured / failed), fall back to image_search.',
  svg: '- Image source preference: vector graphics — pick generate_svg first (offline, no login); use image_search only for real photos the user explicitly asks for.',
}

const MEDIA_ANALYSIS_OFF_NOTE =
  '\n\nNote: analyze_media is currently unavailable (no media provider: signed out of the cloud account or cloud tools off, and no media API key in Settings). You cannot see what a picture inside the document shows — tell the user that instead of guessing at its content.'

/**
 * The tool subset advertised in degraded (no-FC) mode: the reader plus the main
 * writers — enough to read context and land expanded/rewritten text. Ops-level
 * batch editing (apply_ops) and media/chart tools are withheld: a model
 * without native tool calling fumbles them, and small lists keep the suffix
 * inside a weak model's context budget.
 */
const DEGRADED_DOC_TOOL_NAMES = [
  'get_document_context',
  'read_blocks',
  'insert_content',
  'write_document',
  'replace_blocks',
  'replace_selection',
]

/**
 * The docx capability as an AgentSkill: document skeleton context, the five
 * document tools, and the local executor. Future apps register their own
 * skills (Excel / PPT) against the same agent loop.
 */
export function createDocsSkill(
  getEditor: () => Editor,
  getNumIds: () => NumIds,
  getTrack?: () => AiTrack | undefined,
  getComments?: () => AiCommentsAccess | undefined,
  getHf?: () => AiHeaderFooterAccess | undefined,
  getImageSource?: () => AiImageSource,
  /** streaming long-form writer behind write_document (panel-owned: progress chip, partial keep/discard) */
  getWriter?: () => AiDocWriter | undefined,
  getPageSetup?: () => AiPageSetupAccess | undefined,
  /** styles.xml catalog + page watermark stores (define_style / applyStyle / set_watermark) */
  getExtras?: () => AiDocExtras | undefined,
  getNotes?: () => AiNotesAccess | undefined,
  /** same as imageGenAvailable, for analyze_media (seeing pictures that are in the document) */
  mediaAnalysisAvailable?: () => boolean,
  /** the panel's "Selection only" toggle (genoffice#3161): a run with a selection sends and may change only that selection */
  selectionOnly?: () => boolean,
  /** the run's instruction text, for intent-scoped wire toolsets (see
   *  assistant-tool-scope.ts): a pure writing pass carries only the core
   *  read/write tools. Optional — absent keeps the full toolset (relay-server). */
  getInstruction?: () => string | undefined,
): AgentSkill {
  // Selection frozen per run: tools act on the range the prompt described,
  // not on wherever the user's live selection has wandered mid-run. The doc
  // snapshot bounds the freeze's validity (see FrozenSelection).
  let frozen: FrozenSelection | null = null
  /** this run is limited to the selection (set when its context is built) */
  let scoped = false
  /**
   * LOCAL 并集(上游 #544): 本地无 imageGenAvailable 参数(generate_image 门控由图源偏好
   * 与 imageGenerationAvailable 在会话体侧处理),mediaToolsOff 只收 analyze_media 门;
   * generate_image 的可用性过滤不在 docs-skill 内重复。
   */
  const mediaToolsOff = (): Set<string> => {
    const hidden = new Set<string>()
    if (mediaAnalysisAvailable?.() === false) hidden.add('analyze_media')
    return hidden
  }
  const mediaOffNote = (): string => (mediaToolsOff().size > 0 ? MEDIA_ANALYSIS_OFF_NOTE : '')
  return {
    id: 'docx',
    get systemPrompt() {
      // LOCAL 并集: 本地图源指令行(IMAGE_SOURCE_DIRECTIVE)+ 上游 #544 媒体工具可用性注记
      // + 上游 #1883 文档含 redact 占位时追加占位说明(仅在确有占位 span 时)
      const editor = getEditor()
      const labels = editor
        ? redactLabelsOf(editor.getJSON() as unknown as Parameters<typeof redactLabelsOf>[0])
        : []
      const redact = labels.length > 0 ? `\n\n${placeholderInstruction(labels)}` : ''
      const line = getImageSource ? IMAGE_SOURCE_DIRECTIVE[getImageSource()] : ''
      const base = line ? `${DOCS_SYSTEM_PROMPT_SLIM}\n${line}` : DOCS_SYSTEM_PROMPT_SLIM
      return base + mediaOffNote() + redact
    },
    get tools() {
      // 上游 #544: generate_image/analyze_media 按可用性过滤(替代静态 tools 列表)
      const hidden = mediaToolsOff()
      if (scoped) for (const name of SCOPE_OFF_TOOLS) hidden.add(name)
      const base = hidden.size === 0 ? AGENT_TOOLS : AGENT_TOOLS.filter((t) => !hidden.has(t.name))
      // LOCAL(assistant-tool-scope): B 描述/schema 瘦身(纯后处理) + A 纯写作意图
      // 只挂核心读写工具(按本轮指令文本识别;无指令访问方=全量,行为同上游)
      return slimToolDefs(scopeToolsForIntent(getInstruction?.() ?? '', base))
    },
    buildContext: () => {
      const editor = getEditor()
      markDocSeen(editor) // the context the model receives is the freshness baseline for index-addressed writes
      frozen = { scope: getSelectionScope(editor), doc: editor.state.doc }
      scoped = selectionOnly?.() === true && frozen.scope.isRange
      if (scoped) {
        setAiScope(editor, frozen.scope.startIndex, frozen.scope.endIndex)
        return buildSelectionOnlyContext(editor, frozen.scope)
      }
      clearAiScope(editor)
      return buildDocContext(
        editor,
        frozen.scope,
        getComments?.()?.list(),
        getHf?.()?.read(),
        getPageSetup?.()?.list(),
      )
    },
    executeTool: (call, signal) => {
      const editor = getEditor()
      const run = () =>
        executeTool(
          editor,
          call,
          getNumIds(),
          getTrack?.(),
          signal,
          frozen,
          getComments?.(),
          getHf?.(),
          getImageSource,
          getWriter?.(),
          getPageSetup?.(),
          getExtras?.(),
          getNotes?.(),
        )
      return scoped ? runScopedTool(editor, call, run) : run()
    },
    degradedFallback: () => {
      const hidden = mediaToolsOff()
      const lines = degradedToolLines(
        DEGRADED_DOC_TOOL_NAMES,
        AGENT_TOOLS.filter((t) => !hidden.has(t.name)),
      )
      if (lines.length === 0) return null
      return {
        systemSuffix: `${DEGRADED_PROTOCOL_SUFFIX}\n\nAvailable tools:\n${lines.join('\n')}`,
      }
    },
  }
}
