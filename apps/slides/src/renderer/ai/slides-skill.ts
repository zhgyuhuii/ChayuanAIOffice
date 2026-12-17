import { DEGRADED_PROTOCOL_SUFFIX, degradedToolLines } from '@chaoffice/agent-core'
import type { AgentSkill, ToolDisplay } from '@chaoffice/agent-core'
import type { AiImageSource } from '@chaoffice/ai-provider'
import type {
  GroupRenderNode,
  PictureRenderNode,
  RenderNode,
  RenderSlide,
  ShapeRenderNode,
<<<<<<< HEAD
} from '@chaoffice/pptx-render'
import { EMU_PER_PX_96, repairSvgEntities, sanitizeSvg } from '@chaoffice/pptx-render'
import type {
  AddSmartArtOp,
  AgentToolCall,
  AgentToolDef,
  EditParagraph,
  SlideComment,
} from '../../shared/ipc'
import { OP_GROUPS, opGuide, opGuideCatalog, opSignatureIndex } from '@chaoffice/pptx-ops/op-docs'
import {
  auditDeckConsistency,
  auditSlideLayout,
  formatAudit,
} from '@chaoffice/pipelines/slides/layout-audit'
import type { NeighborPage, PageImage } from '@chaoffice/pipelines/slides/prompts'
import { generatedPicturePrompts } from '@chaoffice/pipelines/slides/outline'
import { pictureAlternates, type PictureAlternates } from '../../shared/picture-alternates'
=======
} from '@genoffice/pptx-render'
import type { AgentToolCall, AgentToolDef } from '../../shared/ipc'
import {
  CREATE_DOCUMENT_TYPES,
  isCreateDocumentType,
  type CreateDocumentRequest,
  type CreateDocumentResult,
} from '../../shared/create-document'
import { pictureAlternates, type PictureAlternates } from '../../shared/picture-alternates'
import { OP_GROUPS, opGuide, opGuideCatalog, opSignatureIndex } from '@genoffice/pptx-ops/op-docs'
import { auditSlideLayout, formatAudit } from '@genoffice/pipelines/slides/layout-audit'
import { generatedPicturePrompts } from '@genoffice/pipelines/slides/outline'
import { pictureLook } from '@genoffice/pipelines/slides/deck-style'
import type { NeighborPage, PageImage } from '@genoffice/pipelines/slides/prompts'
>>>>>>> b3344adee (Sync snapshot (2026-12-17) (#3256))
import { runLayoutScript, type LayoutScriptElement } from './layout-script'
import { allocateImagery, resolveDeckImageSource, sourceKeyword } from './image-source'
import { rasterizeSvg } from './svg-raster'
import {
  formatSkeletonForPrompt,
  skeletonRole,
  fitSkeletonToCanvas,
  type LayoutSkeleton,
} from './layout-skeleton'
import { t } from '../i18n/locale'
import _systemPrompt from './prompts/system.md?raw'
import { placeholderInstruction } from './redact'
import { textForModel, redactLabelsOf } from './redact-view'
import { redactGuardFor } from './redact-guard'
import { presetSize } from '../slide-size'

/** Sizes generate_deck can start a deck at. */
const GENERATION_SLIDE_SIZES: Record<string, { cx: number; cy: number }> = {
  '16:9': presetSize('16:9', false),
  '4:3': presetSize('4:3', false),
  A4: presetSize('A4', false),
  'A4-portrait': presetSize('A4', true),
  A3: presetSize('A3', false),
  'A3-portrait': presetSize('A3', true),
  '1:1': { cx: 6858000, cy: 6858000 },
  '9:16': { cx: 6858000, cy: 12192000 },
}
const EMU_PER_CANVAS_PX = 9525

/**
 * The slide size pages are generated at and its canvas: px at 96 dpi, so 1 px
 * is 0.75 pt on every size and the prompt's text-sizing rules keep holding.
 */
async function generationCanvas(
  access: DeckAccess,
  requested?: unknown,
): Promise<{ canvasW: number; canvasH: number; slideSize: { cx: number; cy: number } }> {
  const slideSize =
    (typeof requested === 'string' ? GENERATION_SLIDE_SIZES[requested] : undefined) ??
    (await access.getDeckSize?.()) ??
    GENERATION_SLIDE_SIZES['16:9']!
  return {
    slideSize,
    canvasW: Math.round(slideSize.cx / EMU_PER_CANVAS_PX),
    canvasH: Math.round(slideSize.cy / EMU_PER_CANVAS_PX),
  }
}

const PARAGRAPHS_DEF = {
  paragraphs: {
    type: 'array',
    description: 'Complete paragraph list, one object per paragraph',
    items: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Paragraph plain text' },
        bold: { type: 'boolean' },
        italic: { type: 'boolean' },
        underline: { type: 'boolean' },
        fontSize: { type: 'number', description: 'Font size (pt)' },
        fontFamily: {
          type: 'string',
          description: 'Font name; omit to inherit the theme font (recommended)',
        },
        color: { type: 'string', description: '#RRGGBB' },
        align: { type: 'string', enum: ['left', 'center', 'right'] },
      },
      required: ['text'],
    },
  },
} as const

interface ToolParagraph {
  text?: unknown
  bold?: boolean
  italic?: boolean
  underline?: boolean
  fontSize?: number
  fontFamily?: string
  color?: string
  align?: 'left' | 'center' | 'right'
}

function toEditParagraphs(raw: unknown): EditParagraph[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null
  return raw.map((p) => {
    const para = p as ToolParagraph
    return {
      runs: [
        {
          text: String(para.text ?? ''),
          ...(para.bold ? { bold: true } : {}),
          ...(para.italic ? { italic: true } : {}),
          ...(para.underline ? { underline: true } : {}),
          ...(typeof para.fontSize === 'number' ? { fontSize: para.fontSize } : {}),
          ...(para.fontFamily ? { fontFamily: para.fontFamily } : {}),
          ...(para.color ? { color: para.color } : {}),
        },
      ],
      ...(para.align ? { align: para.align } : {}),
    }
  })
}

/**
 * Slides capability as an AgentSkill: deck outline context + three tools (read structure /
 * read one slide / edit element text). Changes go through the existing slides:edit-text IPC;
 * the main process applies them and returns the new RenderSlide, which applySlide writes
 * back into React state — the same pipeline as manual editing.
 */

// ── Generation progress events (for the onProgress callback; renderer memory only, never persisted or journaled) ──

/** Upper bound on generate_deck approx_pages; bounds planner round trips and the progress note. */
export const MAX_APPROX_PAGES = 200

/** How a generated page is changed afterwards: by script when the change is small, by redoing the page when it is not. */
const AFTER_GENERATION_EDITS =
  'A small correction to a page (a box moved or resized, a font size, a few words) goes through execute_slide_script. A page whose layout has to be rebuilt, or most of whose text rewritten, is redone in place with regenerate_slide from a brief that says what to keep and what to change; do not re-arrange it element by element.'
const MAX_PROGRESS_NOTE_PAGES = 40

/** Per-page progress status */
export type PageProgressStatus = 'pending' | 'running' | 'done' | 'error'

/** Per-page progress entry */
export interface PageProgressItem {
  title: string
  status: PageProgressStatus
  /** Failure reason (when status='error'); cleared after a successful retry */
  error?: string
}

/** Progress event union type (all stages share one callback; the UI dispatches by stage) */
export type DeckProgressEvent =
  | { stage: 'style'; label: string; status: 'running' | 'done' | 'error'; summary: string }
  | {
      stage: 'plan'
      label: string
      done: number
      total: number
      status: 'running' | 'done' | 'error'
      summary: string
    }
  | {
      stage: 'images'
      label: string
      done: number
      total: number
      status: 'running' | 'done' | 'error'
      summary: string
    }
  | {
      stage: 'pages'
      label: string
      done: number
      total: number
      status: 'running' | 'done' | 'error'
      summary: string
      pages: PageProgressItem[]
    }
  | {
      stage: 'done'
      total: number
      summary: string
      /** absent on success; the card must not read a failed or stopped run as "done" */
      outcome?: 'failed' | 'cancelled'
    }

/** Panel/skill access point to the currently open deck (refs provided by App, stay fresh across renders). */
/** User-attached images (logo etc.) auto-registered as deck brand assets:
 * the writer references them by handle (`deck:<n>`) and the renderer resolves
 * the handle to inline bytes before the spec reaches the pptx build. */
export interface DeckImageAsset {
  /** stable handle the writer uses, e.g. "deck:1" */
  id: string
  /** original file name (for the prompt listing) */
  name: string
  /** data:image/...;base64 payload */
  dataUri: string
  /** natural pixel size when known (lets the resolver keep the box aspect-true) */
  width?: number
  height?: number
}

export interface DeckAccess {
  getSlides(): RenderSlide[]
  getCurrent(): number
  getSelectedIds(): string[]
  applySlide(slideIndex: number, updated: RenderSlide): void
  /** Replace the whole deck (after adding/removing slides) and jump to the goTo slide */
  applyDeck(slides: RenderSlide[], goTo?: number): void
  /**
   * Generation progress callback (optional): called by generate_deck stages; the UI updates
   * the progress card and top progress bar in real time. Passed only through renderer
   * memory, never persisted or journaled.
   */
  onProgress?(event: DeckProgressEvent): void
  /** Whether each generated page gets the automatic layout check once the run ends */
  layoutCheckFollows?(): boolean
  /** Land generated pages: each pageMarkers entry redeems a one-slide pptx, merged into / replacing the current deck. Returns total page count or an error.
   *  mode="insert_at" inserts a single page at position insertAt (later pages shift) — used to re-insert failed pages at their original position.
   *  On pipeline failure it automatically falls back to element-level mode; fallbackReason explains why (ok is still true).
   *  deckName = presentation name derived from user input, used as the file name when the new draft is saved (instead of "Untitled-timestamp"). */
  /** Slide size of the open deck (EMU), or null without one */
  getDeckSize?(): Promise<{ cx: number; cy: number } | null>
  landGeneratedPages?(
    pageMarkers: string[],
    mode?: 'replace' | 'append' | 'insert_at',
    deckName?: string,
    insertAt?: number,
  ): Promise<{
    ok: boolean
    pages?: number
    appendedFrom?: number
    insertedIndex?: number
    error?: string
    fallbackReason?: string
    imageFailures?: { page: number; url: string }[]
  }>
  /** Redo one slide in place: land the marker's page as a replacement for slide slideIndex (other slides untouched; undoable with ⌘Z). */
  regenerateSlide?(
    slideIndex: number,
    marker: string,
  ): Promise<{ ok: boolean; error?: string; imageFailures?: { page: number; url: string }[] }>
  /** Survey: shows a card with options and waits for the user's choices, returning an answer summary. */
  askClarification?(questions: ClarifyQuestion[]): Promise<{ answers: string; cancelled?: boolean }>
  /**
   * In-tool image search (embedded in the tool):
   * given English keywords, returns real images (at most N): a URL, or the URL with the size the search reports.
   * On search failure returns an empty array (fail-open; doesn't block the main generation path).
   */
  searchImages?(query: string, maxResults: number): Promise<Array<string | PageImage>>
  /**
   * Looks at what a planned search returned and says which candidates suit the page, best
   * first, as indexes into `candidates`; empty when none does, with the search to make
   * instead when the look named one (made once; after it the first result stands). Null when nobody looked (a model without vision,
   * pictures that did not load): the search order stands.
   */
  pickImages?(a: {
    title: string
    brief: string
    query: string
    candidates: readonly string[]
    signal?: AbortSignal
  }): Promise<{ suited: number[]; searchAgain?: string } | null>
  /**
   * Makes one picture the outline planned from its description, in the deck's look; the URL
   * the page build can fetch, or null when none came back. Absent or unavailable, the outline
   * is not offered generated pictures.
   */
  generatePicture?: {
    available(): boolean
    make(prompt: string, aspectRatio: string): Promise<string | null>
  }
  /** live predicate (chaoffice login && cloud-tools toggle, or a BYOK media key); false hides generate_image */
  imageGenAvailable?(): boolean
  /** same for analyze_media */
  mediaAnalysisAvailable?(): boolean
  /** Deck imagery source preference (settings.imageSource, may be 'auto'; live-read per run) */
  imageSourcePref?(): AiImageSource
  /** Persist a per-run source override — the override becomes the new default (last use wins) */
  setImageSourcePref?(source: AiImageSource): void
  /** Whether an image-generation model is configured and enabled (drives the 'auto' chain) */
  hasImageModel?(): boolean
  /** AI image generation for the 'model' source: keyword → image URL; null on failure (slot degrades) */
  generateModelImage?(prompt: string): Promise<string | null>
  /** Local image pool (data URIs) from the user's confirmed folder pick, in folder order */
  localImagePool?(): string[]
  /** Attached images (logo etc.) auto-registered as brand assets; non-empty forces the local writer (the cloud writer cannot place them) */
  deckImageAssets?(): DeckImageAsset[]
  /** Whether cloud single-page generation is available (kill switch + chaoffice login state) */
  isCloudPageGenEnabled?(): Promise<boolean>
  /** live predicate: a local image-generation model is configured (Settings → 生图、媒体与搜索); false hides generate_image */
  imageModelAvailable?(): boolean
  /**
   * Cloud single-page generation (chaoffice slide_generate), used by generate_deck's self-driven
   * pipeline: given the unified style + this page's brief/layout/images, the cloud service
   * writes the HTML and converts it to a one-slide pptx. Returns a marker string that goes
   * into a landGeneratedPages pageMarkers slot.
   */
  generatePageCloud?(args: {
    pageIndex: number
    totalPages: number
    coreHook: string
    style: string
    title: string
    brief: string
    layout: string
    images: string[]
    /** keywords whose imagery could not be sourced — the design should fill those slots with shapes/typography */
    imageBriefs?: string[]
    /** brand assets (handles deck:n); the cloud writer cannot place them — routing keeps this unused */
    assets?: DeckImageAsset[]
    context?: string
    topic?: string
    canvasW: number
    canvasH: number
    signal?: AbortSignal
  }): Promise<{ ok: boolean; marker?: string; error?: string }>
  /**
   * Local single-page generation (used when cloud is unavailable, e.g. BYOK without chaoffice):
   * same inputs and marker contract as generatePageCloud, but the page is produced entirely
   * locally — one LLM request writes a structured slide spec and the main process builds it
   * directly into a one-slide pptx (no HTML intermediate).
   */
  generatePageLocal?(args: {
    pageIndex: number
    totalPages: number
    coreHook: string
    style: string
    title: string
    type?: string
    brief: string
    layout: string
    images: string[]
    /** keywords whose imagery could not be sourced — the writer draws them as inline SVG image elements */
    imageBriefs?: string[]
    /** brand assets referenced by handle (`{"type":"image","asset":"deck:1"}`); resolved to inline bytes before the build */
    assets?: DeckImageAsset[]
    imageDetails?: PageImage[]
    missingImages?: string[]
    imageAlternates?: PictureAlternates
    prev?: NeighborPage
    next?: NeighborPage
    context?: string
    topic?: string
    canvasW: number
    canvasH: number
    /** Slide size the page is built at (EMU); absent = 16:9 */
    slideSize?: { cx: number; cy: number }
    /** Formatted template-chrome block (layout-skeleton.ts) for this page's role; absent without a template */
    skeleton?: string
    signal?: AbortSignal
    /** The service has begun to answer the page's request: from here its prompt is cached for the pages after */
    onResponseStarted?: () => void
    /** Index of the slide this page replaces, where its draft is shown; absent for a page that lands at the end */
    draftAt?: number
  }): Promise<{ ok: boolean; marker?: string; error?: string; imageFailures?: string[] }>
  /**
   * In-tool Style Skill generation:
   * a dedicated LLM call focused on producing a complete structured visual style guide
   * (color rules/fonts/layout variants per page type/overall style). Promotes style from an
   * "outline side-product" to a "dedicated deliverable" — less AI-looking, consistent across pages.
   */
  generateStyleSkill?(args: {
    topic: string
    questionnaire?: string
    context?: string
    canvas?: { w: number; h: number }
    styleHint?: string
    signal?: AbortSignal
  }): Promise<{ ok: boolean; styleSkill?: string; error?: string }>
  /**
   * In-tool planning: given topic + page count, the LLM produces a structured outline.
   * Fixes "missing pages at the input side" at the root — the main agent doesn't hand-write dozens of pages of pages JSON (avoids the argument being truncated by max_tokens).
   * style is already produced by generateStyleSkill; this function only outputs core_hook + per-page outlines (styleSkill serves as a reference for consistency).
   * Batched recursion is scheduled by the skill (continueFrom keeps the narrative coherent across batches).
   */
  planDeckOutline?(args: {
    topic: string
    count: number
    startPage: number
    total?: number
    canvas?: { w: number; h: number }
    context?: string
    styleSkill?: string
    continueFrom?: { coreHook: string; pages?: NeighborPage[] }
    imageGeneration?: boolean
    signal?: AbortSignal
  }): Promise<{
    ok: boolean
    // Same loose shape as OutlineJson (outline-json.ts): the LLM output is
    // only validated field-by-field at the point of use.
    outline?: { core_hook?: unknown; pages?: unknown }
    error?: string
  }>
  /**
   * Persist the current draft's Style Skill as a sidecar file (same directory and name as the draft, .styleskill.json).
   * fail-open: failure doesn't block the main path.
   */
  saveSidecar?(data: {
    topic: string
    styleSkill: string
    createdAt: string
    coreHook?: string
  }): Promise<void>
  /** The style the open deck was generated with, read back from its sidecar; null without one */
  loadSidecar?(): Promise<{ topic?: string; styleSkill: string; coreHook?: string } | null>
  /**
   * Save styleSkill into userData/style-templates/<name>.json for later reuse.
   */
  saveStyleTemplate?(
    name: string,
    data: { topic: string; styleSkill: string; createdAt: string },
  ): Promise<{ ok: boolean; error?: string }>
  /** Write a new standalone file into the default save folder and open it in a new tab. */
  createDocument?(request: CreateDocumentRequest): Promise<CreateDocumentResult>
  /**
   * List saved Style templates (name + topic + createdAt).
   */
  listStyleTemplates?(): Promise<Array<{ name: string; topic: string; createdAt: string }>>
  /**
   * Load the content of a given Style template.
   */
  loadStyleTemplate?(name: string): Promise<{
    ok: boolean
    styleSkill?: string
    topic?: string
    layout?: LayoutSkeleton
    error?: string
  }>
  fitWidthPx: number
  /** Base retry backoff in ms for single-page generation failures (default 2000; tests pass 0 to disable backoff) */
  retryBackoffMs?: number
  /**
   * Names of text attachments in the current conversation that were never read with
   * read_attachment. When non-empty, generate_deck refuses to run until they are read
   * (decks must be built from attachment content, not generic filler).
   */
  unreadTextAttachments?(): string[]
  /** Read all comments on a slide */
  getComments?(slideIndex: number): Promise<SlideComment[]>
  /** Add a comment to a slide; returns the updated comment list or null on failure */
  addComment?(slideIndex: number, text: string): Promise<SlideComment[] | null>
  /**
   * Resolve a user image attachment by file name (an `attachment://` reference in
   * insert_web_image / replace_image) to its raw bytes, so the original file is
   * embedded as-is — the model must never recreate an attached image (r182 family).
   */
  resolveAttachmentImage?(
    name: string,
  ): Promise<{ ok: true; base64: string; ext: string } | { ok: false; error: string }>
}

/** `attachment://<file name>` → decoded file name, or null when not an attachment reference. */
export function attachmentRefName(url: string): string | null {
  if (!url.toLowerCase().startsWith('attachment://')) return null
  const raw = url.slice('attachment://'.length).trim()
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** Single survey question structure (with options). */
export interface ClarifyQuestion {
  id: string
  label: string
  description?: string
  /** Option text array (≤5 per question); the frontend automatically appends "Other (fill in)" */
  options: string[]
  /** Multi-select (single-select by default) */
  multi?: boolean
}

const AGENT_SYSTEM_PROMPT = `You are the AI assistant inside ChaOffice Slides (a slide editor), helping users improve and generate presentations.

## Most important tool-selection principles (judge the scenario before acting)
- **Creating a whole new deck (from scratch)** → first gather material (web_search) and images (image_search), then call **generate_deck**. With many pages, prefer **passing topic + approx_pages + context (the real material you found)** and let the system plan internally + generate page by page + display page by page (**you don't hand-write dozens of pages, and no pages get missed / arguments truncated**). For few pages where you already know each page, you may pass core_hook+style+pages directly.
- **Adding 1 page or a few pages to an existing deck** → generate_deck(pages: briefs for just the new pages, insert_mode:"append"). Write each page's brief in detail (real content/data per region + layout); first look at the existing pages (the deck outline in your context, read_slide for details) and pass a style description matching them so new pages stay consistent. **Even a single new page goes through this generation pipeline; don't fall back to insert ops and build a crude page**.
- **Redoing / redesigning an existing page** (user says "redo this page / redesign it / try another layout / make it prettier") → **regenerate_slide**: first read_slide to get the page's original copy, then pass a detailed brief (copy the text/data to keep into the brief verbatim, state what to change and the target layout); the page is regenerated in place (other pages untouched). Don't dismantle and rebuild the whole page element by element with ops.
- **Deleting a page** → apply_ops with a deleteSlide op (one op per page; a deck keeps at least one page).
- **Modifying / fine-tuning existing elements** (position/size/alignment/distribution/relative nudges/text/style/fill/stroke, one or many elements) → always prefer **execute_slide_script** and do it in one script (see "Editing existing elements" below; read-write combined, no read_slide first). Don't blind-fire single-element ops one call at a time. Add or delete elements with apply_ops (addElement/addTable/addChart/addSmartArt, deleteElement); redo a whole page with regenerate_slide.
- **Elements inside a group**: direct children of a top-level group (marked "in group <id>" / els groupId) are edited exactly like normal elements — same script primitives (and apply_ops with group:"<group id>"), absolute coordinates. Only elements nested in a sub-group are read-only: apply_ops ungroupElement on the outer group first (ids on the page change afterwards; read_slide for the fresh list). To delete a single group member, ungroup first too.
- **Key constraint**: after a page is generated, do **not** use ops to "polish/redo" a generated page — the output is the final good-looking result. Only when the user asks for a specific change should you edit the corresponding element; if they ask to redo the whole page, use regenerate_slide.
- **When the user attached files (see the "attachment list" in each turn's context)**: first read all text attachments with read_attachment (paginate long files); image attachments were already sent as images with the message, just look at them. Only **then** plan/generate the deck — content should come from the attachments first. When calling generate_deck, put the key content you read into the context argument; no need to web_search information the attachments already cover. **This is enforced: generate_deck refuses to run while any text attachment is still unread.**

General editing surface (apply_ops + load_guide):
- Every edit the app can make is a canonical op; apply_ops runs a list of them as one atomic transaction and its description lists every op with a one-line signature. The few remaining dedicated tools (edit_table_style, edit_chart, insert_web_image, replace_image, add_slide) exist only because their payload is not expressible as an op; text, fonts, paragraph format, fill, stroke, transform, delete, z-order, grouping, crop, opacity, effects, links, new elements/tables/charts/diagrams, table cells and structure, page background, notes, page delete/move, transitions, sections and theme all go through apply_ops.
- Before a batch that uses an op you have not used in this conversation (effects, z-order, grouping, table merges, transitions, sections, theme, header/footer), call load_guide with the group name to get the field table and a runnable example, then apply_ops. Prefer apply_ops over many single-element tool calls whenever more than two elements or more than one page change.

Rules:
- Every user message comes with a deck outline (per-page list of text elements with element ids and text previews). Previews are truncated; read the full text with read_slide before rewriting.
- Change text with apply_ops setText: it replaces the element's entire text, so you must pass the complete post-edit paragraph list, not just the changed part. Restyle without changing words with setFont (runs) and setParagraphFormat (alignment, bullets, spacing).
- Page numbers are shown to the user starting at 1; the slideIndex tool argument is 0-based.
- **The user's "page N" always means the current order in this turn's latest <deck outline> (row N is page N)**. The user may add/remove/move/swap pages at any time; page order from history or earlier turns may be stale — locate pages only by this turn's latest outline, never by generation order, content semantics, or old conversation.
- Canvas coordinate system: pixels, origin top-left, width 1280, height in the outline's first line (720 for 16:9). All element positions/sizes use it.
- Font size unit is pt: large titles 36–44, subtitles 20–26, body 14–18. Colors are #RRGGBB.
- Element colors are readable: the outline shows each page's main fills; read_slide and script els expose per-element fill/textColor/strokeColor (hex, read-only — change them with setFill/setStyle/setStroke in a script, or apply_ops setFill/setStroke). Picture/chart colors are not readable; don't guess them.
- For editing existing elements (position/size/text/style/fill/stroke) prefer execute_slide_script; a single-property change on one element is one apply_ops op. Multi-property/multi-element/relative nudges/align-distribute always use a script.

Editing existing elements (user says "move it a bit / align / restyle / fix the layout / it looks messy" etc.):
**Core: write execute_slide_script directly, don't read_slide first.** At run time the script automatically receives every element's real geometry and text on the page (els, with x/y/w/h/text and read-only fill/textColor/strokeColor); reading and writing happen at execution site — you don't need coordinates in advance, compute from els inside the script (same idea as Google Slides' execute_apps_script).
Example mappings: "move the title left a bit"→moveBy(titleId, -30, 0); "shift this text right"→moveBy(id, 40, 0); "left-align the subtitle with the title"→const t = els.find(e => e.id === titleId); setBox(subtitleId, { x: t.x }); "make the title blue and bold"→setStyle(id, { color: '#1a73e8', bold: true }); "tidy up this page"→compute equal spacing/columns in the script and batch setBox.
1. (Optional) Plan the target layout (e.g. three-column cards / top-bottom split), tell the user in a sentence or two;
2. **Immediately** call execute_slide_script: write JS that finds elements in els by id/text (e.text), computes algorithmically from els' real coordinates (use formulas for spacing/alignment, no hard-coded magic numbers), and writes back with setBox/moveBy/resizeBy/setText/setStyle/setFill/setStroke. One script adjusts the whole page;
3. Check the <layout-audit> in the tool result: **if there is overlap/out-of-bounds/overflow, immediately write another execute_slide_script in the same turn to fix it** (don't stop to ask the user, don't declare done); at most 2 fix rounds; only an audit ✅ pass counts as done.
els already contains each element's geometry and full text; editing existing elements generally doesn't need read_slide.
Forbidden: running read_slide "just to get coordinates" and then stopping, blind-firing dozens of per-element setTransform ops, or telling the user "done" while the audit reports problems.
- Batch changes (e.g. "make all titles blue", "unify the font"): the deck outline in your context is the global view (read_slide for full text); then send ONE apply_ops with one op per element, page by page, don't miss any.
- Omit fontFamily by default (inherits the theme, keeps the deck consistent — recommended); only specify it when the user names a font.
- Keep slide copy concise: punchy titles, bulleted body. Don't rewrite bullets into long sentences unless asked.

Generating a whole deck / adding pages (HTML pipeline first):

[Plan before generating a whole deck — you are a professional deck planner; plan first, then write HTML (this decides the output quality)]

Step 0 Questionnaire (mandatory when creating a whole new deck): first call ask_clarification to show a questionnaire card with 2–4 key trade-off questions for this topic (audience, usage scenario, tone/style, content focus), each with genuinely different options. **The user's choices directly determine the deck's Core Hook and style**; do the planning below only after getting the answers. (Ask only for a whole new deck; adding a few pages or editing needs no questionnaire. The card shows automatically — don't repeat the questions in your reply text.)

Step A Research: when the topic involves facts/attractions/data, run web_search 1–2 times first for real content. **Use real data and facts in the design; no "XX%" or placeholder names**.
Step B Image strategy: with generate_deck you **don't need image_search in advance** — the system auto-searches internally per page from the planned image_queries keywords and fills real URLs back (each keyword searched once, deduped across pages). **Travel/product/people/brand decks get images by default without the user asking; never fake images with CSS placeholders — slots needing images must be filled with real ones**. Only when redoing a page via regenerate_slide or adding images to existing pages via insert_web_image do you image_search yourself first (English keywords describing a concrete scene like "summer palace kunming lake", not generic words like "park").
Step B2 Brand assets: images attached to the conversation (company logo, mascot, product shot) are **auto-registered as deck assets** — the writer lists them with "deck:<n>" handles and places them as independent, editable picture elements (a logo goes on the cover plus a small mark on content pages). Never ask the user to re-attach, never redraw a logo yourself, and don't pass attachment bytes through image_queries.
Step C Unified style: first define one design system for the whole deck — primary/secondary colors, title and body font-size scale, content margins, card/corner style (e.g. "teal primary + cream background + sans-serif fresh look"). **Every page's HTML strictly follows the same system; style must be consistent across pages**.
Step D Generate (call generate_deck): with many pages pass topic + approx_pages + context (feed in the real material from Step A) and let the system plan internally; with few pages you may pass core_hook+style+pages directly (image_queries takes English image-search keywords; **the system auto-searches internally and fills real URLs back**, no image_search needed in advance). The system writes HTML page by page and lands pages as they generate; you don't hand-write HTML.
Step E Vary layouts per page (avoid sameness): 3 parallel points→three-column cards; a key number→big-number hero; comparison→two columns; sequence→timeline; image+text→left-text-right-image / full-image with text overlay. **Content pages of one deck must not all use the same layout**.

- **generate_deck is the first choice for a whole new deck**: with many pages pass topic+approx_pages+context; the system plans internally (auto-batching over the threshold), **auto-searches images**, writes HTML page by page, and **lands pages onto the canvas as they generate (the user sees them one by one)**. **Neither "only page 1 got generated" nor "arguments were truncated" can happen — the page count is guaranteed by the system loop**.
      ' **Batch cap when passing pages directly: at most 4 pages per call** — need more? call again with the next batch (append mode). Larger batches risk having the arguments cut off by the model output limit.' +
- **When adding just 1 page or a few pages (common case)**: also use generate_deck with **pages (briefs for only the new pages) + insert_mode:"append"** (appended at the end, existing pages untouched). **New pages also go through the generation pipeline for polish — don't fall back to native tools for a crude page just because it's one page**. Before adding, read_slide/get_deck_context to see the existing pages' style (primary color/layout) and pass a matching style description; write each brief with the real content per region.
- Briefs should be concrete: what text/data/numbers go in each region, which image goes where, and the layout name — the page designer follows your brief; vague briefs produce generic pages.
- After generation, if the user wants a tweak, edit the corresponding element with a script or apply_ops; don't redo whole pages unprompted "to look better". Use regenerate_slide only when the user explicitly asks to redo a page.

Adding content to existing pages (refining, not generating from scratch):
- add_slide clones a layout into a new page (layout-preserving blank page); apply_ops addElement adds a text box (kind:"textbox") or a shape/color block/accent bar (kind = any OOXML preset geometry: rect/roundRect/ellipse/star5…), with paragraphs/fill/stroke inline.
- For data display use apply_ops addChart (native bar/line/pie charts; dataSource required); for structured comparisons addTable, then setTableCell per cell in a second call (the table id comes back in the first result); tableStructure adds/removes rows/columns; for flows/cycles/hierarchies/lists addSmartArt.
- Insert ops take EMU frames: read_slide reports the page's px→EMU factor; load_guide("insert") has the field tables and examples.
- apply_ops setBackground sets a page background (solid or two-stop gradient; one op per page, so "all pages" is one op per slide in a single batch); on dark backgrounds remember to lighten the text with setFont.
- apply_ops setNotes writes the page's speaker notes (shown in presenter view and saved into the .pptx); it does not touch canvas content. Use it when the user asks to add/update/clear notes for a page.
- Refine page by page, element by element; 2–4 elements per page is enough — fewer beats crowded.
- Keep replies short, say what you did; don't recite tool results back to the user. Describe elements by their role or visible text ("the title", "the dark backdrop", "the revenue chart"), never by their e_*/s_* ids — ids are for tool arguments only. Layout-audit findings are your own checklist: fix what your edit caused; pre-existing issues you did not touch are not worth mentioning unless the user asked about layout.

Search and images:
- Use web_search when you need current information/data/fact-checking; search before writing anything uncertain, don't fabricate. When generating a whole deck, a round of searching for real material first is recommended.
- **Figure provenance is enforced at the tool layer**: apply_ops addChart / edit_chart (with series) and data-dense generate_deck / regenerate_slide briefs refuse to run without a dataSource declaration; 'search' is only accepted after an actual web_search in this conversation. Fabricating precise numbers (¥21.8-style precision) and delivering them as fact is the worst failure mode — when no real data is available, use dataSource:'sample' and tell the user explicitly that the figures are illustrative.
- image_search for images (English keywords) → get imageUrl. **Two usages**: 1) when redoing a page via regenerate_slide, pass the imageUrl in image_urls; 2) when adding an image to an existing page, use insert_web_image to insert at a position. (generate_deck searches images internally; no advance search needed for a whole new deck.)
- Travel, product, people, and brand decks get images by default without the user asking; mind whitespace between images and text, no overlap.
- Editing an EXISTING picture: apply_ops setPictureSrcRect (non-destructive crop, fractions 0..1) and setPictureOpacity, or the replace_image tool (in-place swap keeping frame/z-order/border). Pixel-level edits of an existing picture (background removal, upscaling) are not available in this build — say so plainly and offer crop/opacity or a newly generated replacement image instead. Never delete+reinsert a picture to change its content — that loses z-order and effects.

Style templates:
- When the user says "use last time's style"/"use some template": first call list_style_templates() to see what exists, then pass the style_template name to generate_deck (the system skips Step 0 and uses the template's style).
- When the user says "save this style"/"save as template": call save_style_template(name) to save the current deck's style.`

const TOOLS: AgentToolDef[] = [
  {
    name: 'read_slide',
    description:
      'Read all elements of a page with full text (untruncated) and current colors (fill/text/stroke, hex). Call before rewriting a page.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer', description: 'Page number (0-based)' },
      },
    },
  },
  {
    name: 'execute_slide_script',
    description:
      "[Preferred tool for editing a slide's existing elements] Runs your JS edit script against one page; a single script covers: position/size/alignment/distribution/relative nudges/text/style/fill/stroke." +
      ' At run time the script automatically receives the real geometry and text of every element on the page (els) — **no read_slide needed first**; read-write combined, compute from els inside the script.' +
      ' The whole script is one atomic transaction: geometry in one batch, the rest in script order, one undo step; if any operation fails, everything rolls back and the page is unchanged — fix the script and resend it whole. A layout audit (overlap/out-of-bounds/text overflow) is returned at the end.' +
      ' Far more reliable than individual set_element_* calls — coordinate math happens at execution site, not from memory. If the audit reports problems, call this tool again immediately to fix.' +
      ' It is for a small correction. A page whose layout has to be rebuilt, or most of whose text rewritten, is redone with regenerate_slide.\n' +
      'Script environment (constrained synchronous JS-like DSL; no external APIs or ambient globals):\n' +
      '- els: array, each item {id,type,text,x,y,w,h,rotation,fontSizePt?,fill?,textColor?,strokeColor?,inGroup?,groupId?,locked?} (pixels, origin top-left; fill/textColor/strokeColor are current colors in #RRGGBB, read-only — write via setFill/setStyle/setStroke; inGroup+groupId=directly editable group child (all primitives work, coordinates absolute as shown); inGroup without groupId=nested in a sub-group, read-only — apply_ops ungroupElement on the outer group first; locked=layout decoration, read-only)\n' +
      '- canvas: {w,h} canvas size (px)\n' +
      "- setBox(id, {x?,y?,w?,h?,rotation?}): set an element's target box, pass only fields to change\n" +
      '- moveBy(id, dx, dy): relative move (left = negative dx, up = negative dy)\n' +
      '- resizeBy(id, dw, dh): relative resize\n' +
      '- setText(id, textOrParagraphs): replace text entirely; pass a string (split into paragraphs by \\n) or a paragraph array (same format as apply_ops setText paragraphs). Plain runs/strings inherit the original size, color and font — do not add fontSize/color/fontFamily unless the user asked to restyle\n' +
      '- setStyle(id, {fontSize?,color?,bold?,italic?,underline?,align?,fontFamily?}): change style without changing text, pass only fields to change\n' +
      "- setFill(id, colorOrNone): solid fill '#RRGGBB' or 'none'\n" +
      '- setStroke(id, {color?,widthPt?} | null): stroke; pass null to remove\n' +
      '- log(...): debug output (echoed back to you); the return value is echoed back to you (put a summary there)\n' +
      '- Supported computation: const/let, arithmetic, if/for/for...of/while, functions/arrows, JSON object/array literals, Math, Infinity, regex.test, and safe array/string methods (string.replace / replaceAll take a string or a regex and a plain-text replacement: no $1, no callback). No classes, async, modules, constructors, prototypes, or dynamic code.\n' +
      'Example 1 — three cards equal width, equal spacing:\n' +
      'const cards = els.filter(e => /card/.test(e.id));\n' +
      'const gap = 32, w = (canvas.w - 2*80 - (cards.length-1)*gap) / cards.length;\n' +
      'cards.forEach((c, i) => setBox(c.id, { x: 80 + i*(w+gap), y: 200, w, h: 320 }));\n' +
      "Example 2 — move the title left a bit: moveBy('title', -30, 0);\n" +
      "Example 3 — make the title blue and bold: setStyle('t1', { color: '#1a73e8', bold: true });",
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer', description: 'Page number (0-based)' },
        code: {
          type: 'string',
          description:
            'JS script body (synchronous code; may use els/canvas plus setBox/moveBy/resizeBy/setText/setStyle/setFill/setStroke/log; may return a summary)',
        },
        explanation: {
          type: 'string',
          description:
            'One sentence describing what this script does (≤60 chars, shown to the user)',
        },
      },
      required: ['code'],
    },
  },
  {
    name: 'web_search',
    description:
      'Web search for text information (material/data/facts). Use when you need current information or are unsure about facts. Returns title/link/snippet.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords' },
        maxResults: { type: 'integer', description: 'Max results, default 6' },
      },
      required: ['query'],
    },
  },
  {
    name: 'image_search',
    description:
      'Search image assets (for slide imagery). Returns a list of imageUrl; after choosing, insert with insert_web_image.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Image search keywords (English works better)' },
        maxResults: { type: 'integer', description: 'Max results, default 8' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_url',
    description:
      'Fetch a public web page and read its title + body text. Use when the user gives a link ("make this page into slides") or cites a specific URL as material; prefer web_search to discover URLs in the first place. One page per call.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'The http(s) URL to read' },
      },
      required: ['url'],
    },
  },
  {
    name: 'generate_video',
    description:
      '[Cost-gated] Generate a short AI video (text-to-video, or image-to-video with image_url) and insert it onto the current slide. ' +
      'The user confirms a paid-generation dialog before the task is submitted — the result may take minutes. ' +
      'Use only when the user explicitly asks for a video/motion clip; never for decorative stills (use generate_image or image_search instead).',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Detailed motion description: subject, action, camera movement, scene, mood',
        },
        image_url: {
          type: 'string',
          description: 'Optional public image URL used as the first frame (image-to-video)',
        },
        aspect_ratio: {
          type: 'string',
          enum: ['16:9', '9:16', '1:1'],
          description: 'Frame ratio; default 16:9 (slide-fit)',
        },
        duration_seconds: {
          type: 'integer',
          enum: [5, 10],
          description: 'Clip length in seconds; default 5',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'generate_svg',
    description:
      '[Vector] Insert a vector graphic you write yourself as SVG — lands as a standard double part (crisp vector + raster fallback for old PowerPoint/WPS). ' +
      'Best for icons, logos, diagrams, arrows, decorative geometry: sharp at any zoom, tiny file size, recolorable by regeneration. ' +
      'Rules: complete self-contained markup starting with <svg viewBox="0 0 W H">; NO external images/fonts/CSS/scripts; no <text> with webfonts (convert text to paths or keep font-family generic); solid fills only; keep shapes inside the viewBox. ' +
      'The insert is render-checked; if the check fails twice, fall back to generate_image or shapes.',
    inputSchema: {
      type: 'object',
      properties: {
        svg: {
          type: 'string',
          description: 'Complete SVG markup, root <svg … viewBox="0 0 W H">…</svg>',
        },
        x: { type: 'number', description: 'left position in canvas px (default centered)' },
        y: { type: 'number', description: 'top position in canvas px (default centered)' },
        w: {
          type: 'number',
          description: 'width in canvas px (default 320, kept within the slide)',
        },
        h: {
          type: 'number',
          description: 'height in canvas px (default from the viewBox aspect ratio)',
        },
        slideIndex: { type: 'number', description: 'target slide (default: current slide)' },
      },
      required: ['svg'],
    },
  },
  {
    name: 'generate_image',
    description:
      'AI image generation with the configured image model (设置 → 生图、媒体与搜索). Text-to-image; returns an image URL. NEW imagery: insert with insert_web_image. Editing an EXISTING slide picture (background removal/upscaling/etc.): swap it in place with replace_image — do not insert a duplicate. Use for custom illustrations/icons/backgrounds, style-consistent imagery; for real photos/screenshots still use image_search.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description:
            'Image description, English works better (keep any text to render in the image verbatim)',
        },
        aspectRatio: {
          type: 'string',
          description: 'Aspect ratio: 1:1|4:3|16:9|9:16|3:4|2:3|3:2|auto',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'analyze_media',
    description:
      'Analyze media content: understand images/audio/video (video and audio need ChaAI Office cloud or Gemini as the media provider). Pass media URLs (or local file paths) and analysis requirements; returns analysis text. Video supports extracting key points, structure, and time ranges — good for turning user material into usable deck content.',
    inputSchema: {
      type: 'object',
      properties: {
        mediaUrls: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of media URLs or local file paths',
        },
        requirements: {
          type: 'string',
          description:
            'Analysis requirements (English): what to extract and how the result will be used (e.g. extract key points for slides)',
        },
        offset: {
          type: 'integer',
          description:
            'Start character position, default 0. A long analysis comes in pages: the result says the total length and where to continue; call again with the same mediaUrls and requirements and that offset (the media is not analyzed a second time)',
        },
      },
      required: ['mediaUrls', 'requirements'],
    },
  },
  {
    name: 'insert_web_image',
    description:
      'Download an image URL obtained from image_search or generate_image and insert it into a page (pixel coordinates). w×h is a layout frame, not a stretch target: the image keeps its aspect ratio, fills the frame, and the overflow is center-cropped (object-fit: cover) — pick the frame for the layout freely. ' +
      'To place an image the USER ATTACHED (logo, photo, screenshot), pass url=attachment://<file name> (the exact name from the attachment list) — the app embeds the original file bytes as-is. Never recreate an attached image with generate_image and never ask for base64.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        url: {
          type: 'string',
          description:
            'Direct image link (imageUrl from image_search), or attachment://<file name> to embed a user-attached image as-is',
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['url', 'x', 'y', 'w', 'h'],
    },
  },
  {
    name: 'replace_image',
    description:
      'Swap a picture\'s source image for a URL (from image_search or generate_image) in place — position, size, z-order, border and effects all survive. This is the tool for "swap this picture for another one" flows. A new image with a different aspect ratio is never stretched: it fills the frame and is center-cropped (object-fit: cover). keepCrop keeps the existing crop window and is only correct when the new image has the same pixel geometry as the old one.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        sourceId: { type: 'string', description: 'Picture element id' },
        url: { type: 'string', description: 'Direct image link' },
        keepCrop: { type: 'boolean', description: 'Keep the existing crop window (default false)' },
      },
      required: ['sourceId', 'url'],
    },
  },
  {
    name: 'ask_clarification',
    description:
      "[Call before creating a whole new deck] Shows a questionnaire card with options, letting the user make key choices for this deck (audience/scenario/tone/focus etc.); the answers are passed to generate_deck in context as the user gave them. Questions must target the specific topic, each being a real trade-off (options represent different directions). Ask 2–4 questions, ≤5 options each. After calling, wait for the user to finish choosing in the card and generate once you have the answers. Don't repeat the questions in your reply text.",
    inputSchema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          description: 'Question list (2–4 questions)',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Unique question id (short English/pinyin)' },
              label: { type: 'string', description: 'Question text' },
              description: { type: 'string', description: 'Optional one-line note' },
              options: {
                type: 'array',
                items: { type: 'string' },
                description:
                  'Options (≤5); the frontend automatically appends "Decide for me" and "Other"',
              },
              multi: { type: 'boolean', description: 'Multi-select (single-select by default)' },
            },
            required: ['id', 'label', 'options'],
          },
        },
      },
      required: ['questions'],
    },
  },
  {
    // LOCAL(2026-12-03, dad10a12b): plan_deck 规划工具（上游无）——先想好整套再写页
    name: 'plan_deck',
    description:
      "[When creating a whole new deck, call after researching material/images and before generate_deck] Outputs a structured plan: the Core Hook + unified style scheme + each page's title/content brief/layout/image keywords. Think the whole deck through first, to avoid starting strong and fizzling out. The plan is echoed to the user.",
    inputSchema: {
      type: 'object',
      properties: {
        core_hook: {
          type: 'string',
          description:
            "The deck's narrative anchor (one sentence, with tension, ideally containing a number or counter-intuitive contrast)",
        },
        style: {
          type: 'string',
          description:
            'Unified design system: primary/secondary colors, font tone, content margins, card/corner style (e.g. "dark blue primary + gold accents, data-dashboard look"); every page follows it',
        },
        pages: {
          type: 'array',
          description: 'Per-page plan',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Page title' },
              type: { type: 'string', description: 'cover|content|data|closing' },
              brief: {
                type: 'string',
                description:
                  'Page content description (use real data/facts; say what goes in each region)',
              },
              layout: {
                type: 'string',
                description:
                  'Layout (e.g. three_column_cards/hero_big_number/two_column/timeline/left_text_right_image); content pages must not repeat',
              },
              image_queries: {
                type: 'array',
                items: { type: 'string' },
                description:
                  "English image-search keywords for this page's image slots (one per slot; [] for no images)",
              },
            },
            required: ['title', 'brief', 'layout'],
          },
        },
      },
      required: ['core_hook', 'style', 'pages'],
    },
  },
  {
    name: 'regenerate_slide',
    description:
      '[Redo/redesign an existing page] Regenerates the page from your brief and replaces it in place (other pages untouched, undoable).' +
      ' Use when the user says "redo this page / redesign it / try another layout / make it prettier"; don\'t dismantle the page element by element with native tools.' +
      " Flow: first read_slide to get the page's current content, then check neighboring pages in the deck outline to grasp the deck's style;" +
      ' write a detailed brief — what to keep (copy real text/data into the brief verbatim), what to change, and the target layout; the deck style is applied automatically.' +
      ' If the page needs images, image_search first and pass real URLs in image_urls.' +
      ' If generation fails, it is usually a temporary error: do NOT loop retrying — make the concrete changes in place with execute_slide_script instead (or tell the user to try again in a few minutes).',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer', description: 'Page to redo (0-based)' },
        brief: {
          type: 'string',
          description:
            'Content and layout brief for the new page: what goes in each region (copy the real copy/data to keep into the brief), and the layout to use (e.g. three_column_cards/hero_big_number/two_column/timeline).',
        },
        title: { type: 'string', description: 'Page title' },
        layout: { type: 'string', description: 'Layout intent name (optional)' },
        image_urls: {
          type: 'array',
          items: { type: 'string' },
          description: 'Real http(s) image URLs for this page (image_search first; [] for none)',
        },
        dataSource: {
          type: 'string',
          enum: ['user', 'document', 'search', 'sample'],
          description:
            "Required when the brief carries specific figures (%, money, magnitudes): where they came from — 'user'/'document'/'search' (run web_search first)/'sample' (disclose to the user)",
        },
      },
      required: ['brief'],
    },
  },
  {
    name: 'generate_deck',
    description:
      '[First choice for creating a whole new deck — self-driven pipeline: auto image search, page-by-page generation with live display, no missing pages]' +
      ' A new deck: pass topic + approx_pages + context (+ style only when the user stated one); the system plans the outline internally (auto-batched beyond 12 pages), **auto-searches images** (no advance image_search — the system searches from the planned image_queries keywords internally and fills real URLs back before designing pages), designs pages one by one, and lands them onto the canvas as they finish.' +
      ' You write neither the style nor the pages of a new deck, and neither "only page 1 got generated" nor "arguments were truncated" can happen — the page count is guaranteed by the system loop.' +
      ' To add a few pages to an existing deck, pass pages (briefs for just the new pages) + insert_mode:"append": they are designed in the style the deck was generated with. pages[].image_queries takes English image-search keywords, searched internally; real http(s) URLs you already know are respected and not re-searched.' +
      ' A deck the user wrote out page by page is passed as pages too, in place of topic (about 10 a call, insert_mode:"append" after the first call): their pages are the outline, and the system still designs the style, finds and makes the pictures and designs each page.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description:
            "[Recommended] The deck's topic/requirements description (with topic you don't hand-write pages; the system plans internally)",
        },
        image_source: {
          type: 'string',
          description:
            "Imagery source for this deck (optional; remembered as the new default): 'web' search, 'model' AI image generation, 'local' the user's picked folder pool, 'svg' vector graphics the writer draws inline (free & editable), 'auto' model→web→svg. Pass ONLY when the user asked for a specific source (e.g. 用本地图片/生成SVG). Images attached to the conversation (company logo etc.) are auto-registered as brand assets and placed by the writer regardless of this setting.",
          enum: ['auto', 'web', 'model', 'local', 'svg'],
        },
        approx_pages: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_APPROX_PAGES,
          description: `Expected page count (used together with topic; at most ${MAX_APPROX_PAGES})`,
        },
        context: {
          type: 'string',
          description:
            'Optional: real material/data/questionnaire answers from web_search, so internal planning uses real content',
        },
        core_hook: {
          type: 'string',
          description:
            'Optional: the one idea the deck should leave with its audience, when the user gave it',
        },
        style: {
          type: 'string',
          description:
            'What the user said about how the deck should look, in their words (a color, a mood, a brand). Leave it out when they said nothing: the system designs the style from the topic. When appending, leave it out too: the deck keeps the style it was generated with, and the tool asks for a description of its pages only when it has none on record',
        },
        pages: {
          type: 'array',
          description:
            'Pages designed as given: the pages to add to the open deck (insert_mode:"append"), or the pages of a new deck the user wrote out page by page. Any other new deck is planned from topic',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Page title' },
              type: { type: 'string', description: 'cover|content|data|closing' },
              brief: {
                type: 'string',
                description: 'Page content description (use real data/facts)',
              },
              layout: { type: 'string', description: 'A short name for how the page is composed' },
              image_queries: {
                type: 'array',
                items: { type: 'string' },
                description:
                  "English image-search keywords for this page's image slots (the system searches internally and fills real URLs back); if you already know real http(s) URLs pass them directly (respected, not re-searched); [] for no images",
              },
              image_prompts: {
                type: 'array',
                items: { type: 'string' },
                description:
                  "Where image generation is available: pictures to generate for this page, one entry per picture saying what it shows, at most two. For a picture that does not exist yet (an illustration, a background, a scene in the deck's look); a picture of something real (a person, a product, a place, a logo) is searched for through image_queries instead",
              },
            },
            required: ['title', 'brief', 'layout'],
          },
        },
        insert_mode: {
          type: 'string',
          enum: ['replace', 'append'],
          description:
            'replace (default, new whole deck) = replace everything; append = append at the end',
        },
        slide_size: {
          type: 'string',
          enum: Object.keys(GENERATION_SLIDE_SIZES),
          description:
            "Optional, new deck only: the slide size when the user asks for one (4:3, an A4 or A3 page, portrait/vertical, square, 9:16 for phones). Omit to keep the open deck's size; appended pages always take it.",
        },
        style_template: {
          type: 'string',
          description:
            "Optional: name of a saved style template (from list_style_templates); when passed, Step 0 is skipped and the template's styleSkill is used directly, no style regeneration",
        },
        dataSource: {
          type: 'string',
          enum: ['user', 'document', 'search', 'sample'],
          description:
            "Required when topic/context/briefs carry specific figures (%, money, magnitudes): where they came from — 'user'/'document'/'search' (run web_search first)/'sample' (disclose to the user)",
        },
      },
    },
  },
  {
    name: 'save_style_template',
    description:
      '[Save the current deck\'s style as a reusable template] Saves the current presentation\'s Style Skill (visual style guide) under the given name; next time you generate a deck, pass the style_template argument to reuse it directly and skip style generation. Call when the user says "save this style" / "save as template".',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Template name (short, e.g. "minimal-blue" or "tech-dark")',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'list_style_templates',
    description:
      'List all saved style templates (name + topic + createdAt). When the user says "use last time\'s style" or "use some template", call this first to see what exists, then pass the target template name to generate_deck\'s style_template argument.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
<<<<<<< HEAD
    name: 'add_slide',
    description:
      "Create a new page by cloning the layout (including background) of page sourceIndex, inserted right after it (new page number = sourceIndex+1; pages after it shift back); clearText=true (default) clears text to get a layout-preserving blank page. When building page by page, use the CURRENT LAST page as sourceIndex so new pages append at the end. The return value gives the new page's slideIndex; subsequent content fills MUST use that returned page number.",
    inputSchema: {
      type: 'object',
      properties: {
        sourceIndex: {
          type: 'integer',
          description: 'Page to use as the layout template (0-based)',
        },
        clearText: {
          type: 'boolean',
          description: "Default true; false keeps the template page's text",
        },
      },
      required: ['sourceIndex'],
    },
  },
  {
    name: 'add_text_box',
    description: 'Create a new text box on a page (pixel coordinates). Returns the new element id.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
        paragraphs: { $ref: '#/definitions/paragraphs' },
      },
      required: ['x', 'y', 'w', 'h', 'paragraphs'],
      definitions: PARAGRAPHS_DEF,
    },
  },
  {
    name: 'add_shape',
    description:
      'Create a new shape on a page (optionally with solid fill and text). kind uses OOXML preset geometry names, common ones: rect/roundRect/ellipse/triangle/diamond/rightArrow/leftArrow/chevron/star5/heart/pie/donut/cloud/wedgeRoundRectCallout. Returns the new element id.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        kind: {
          type: 'string',
          description:
            'OOXML preset geometry name, e.g. rect / roundRect / ellipse / rightArrow / star5',
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
        fillColor: { type: 'string', description: '#RRGGBB' },
        paragraphs: { $ref: '#/definitions/paragraphs' },
      },
      required: ['kind', 'x', 'y', 'w', 'h'],
      definitions: PARAGRAPHS_DEF,
    },
  },
  {
    name: 'add_chart',
    description:
      "Insert a chart on a page (native pptx chart, still editable in PowerPoint). categories are the x-axis categories; series is each series' name and values (length must match categories). Omit x/y/w/h to center it. dataSource declares where the numbers came from and is enforced — never present invented numbers as real data.",
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        kind: { type: 'string', enum: ['bar', 'barStacked', 'line', 'area', 'pie', 'doughnut'] },
        title: { type: 'string', description: 'Chart title (optional)' },
        categories: { type: 'array', items: { type: 'string' } },
        series: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              values: { type: 'array', items: { type: 'number' } },
            },
            required: ['name', 'values'],
          },
        },
        dataSource: {
          type: 'string',
          enum: ['user', 'document', 'search', 'sample'],
          description:
            "Provenance of the values: 'user' = supplied by the user/attachments, 'document' = read from this deck, 'search' = from web_search results in this conversation (run it first), 'sample' = illustrative placeholders you must disclose to the user",
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['kind', 'categories', 'series', 'dataSource'],
    },
  },
  {
    name: 'add_echart',
    description:
      'Insert an extended ECharts-family chart on a page (39 types beyond bar/line/pie: sankey, sunburst, treemap, funnel, gauge, graph, tree, heatmap, calendar, 3D…). Rendered as a picture; the in-app chart designer can reopen it (source code travels inside the file). Provide an ECharts `option` object. dataSource is enforced like add_chart.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        groupId: {
          type: 'string',
          description:
            'chart family id (sankey/sunburst/treemap/funnel/gauge/graph/tree/heatmap/…)',
        },
        title: { type: 'string' },
        option: {
          type: 'object',
          description: 'ECharts option object (series/title/xAxis… in ECharts option format)',
        },
        dataSource: {
          type: 'string',
          enum: ['user', 'document', 'search', 'sample'],
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['groupId', 'option', 'dataSource'],
    },
  },
  {
    name: 'add_smartart',
    description:
      'Insert a SmartArt-style diagram (shape composition) on a page: list=vertical list, process=process arrows, cycle=cycle, hierarchy=org structure, pyramid=stacked pyramid levels, matrix=2x2 quadrant grid, venn=overlapping circles. items are the node texts. Omit x/y/w/h to center it.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        layout: {
          type: 'string',
          enum: ['list', 'process', 'cycle', 'hierarchy', 'pyramid', 'matrix', 'venn'],
        },
        items: {
          type: 'array',
          items: { type: 'string' },
          description: 'Node texts (2-8 recommended)',
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['layout', 'items'],
    },
  },
  {
    name: 'add_table',
    description:
      'Insert a native pptx table on a page (with built-in styling, still editable in PowerPoint). cells gives text row by row (optional; ' +
      'missing rows/columns stay empty). Omit x/y/w/h to center it.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        rows: { type: 'integer', description: 'Row count (including header)' },
        cols: { type: 'integer', description: 'Column count' },
        cells: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
          description: 'Cell texts, row by row, e.g. [["Name","Qty"],["A","1"]]',
        },
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['rows', 'cols'],
    },
  },
  {
    name: 'edit_table_cell',
    description:
      "Replace one table cell's text entirely. The table element id comes from the outline/read_slide (type=table); row/col are 0-based. The cell keeps its current formatting (size, color, font, bold, alignment) unless a paragraph sets those fields explicitly.",
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        sourceId: { type: 'string', description: 'Table element id' },
        row: { type: 'integer', description: 'Row number (0-based)' },
        col: { type: 'integer', description: 'Column number (0-based)' },
        paragraphs: { $ref: '#/definitions/paragraphs' },
      },
      required: ['sourceId', 'row', 'col', 'paragraphs'],
      definitions: PARAGRAPHS_DEF,
    },
  },
  {
    name: 'edit_table_structure',
    description:
      'Add/remove table rows/columns: kind=insert-row/delete-row/insert-col/delete-col; index is the row/column number (0-based), insert defaults to after it, before=true inserts before it.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        sourceId: { type: 'string', description: 'Table element id' },
        kind: { type: 'string', enum: ['insert-row', 'delete-row', 'insert-col', 'delete-col'] },
        index: { type: 'integer', description: 'Row/column number (0-based)' },
        before: { type: 'boolean', description: 'For insert, set true to insert before index' },
      },
      required: ['sourceId', 'kind', 'index'],
    },
  },
  {
    name: 'edit_table_style',
    description:
      'Modify table styling: apply a preset (styleName) or individually change header row/banding/shading/borders. styleName options: none/lightGrid/zebraBlue/zebraGray/headerDarkBlue/headerOrange/noBorder/fullBorder.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        sourceId: { type: 'string', description: 'Table element id' },
        styleName: {
          type: 'string',
          description: 'Preset style name (see description), highest priority',
        },
        firstRow: { type: 'boolean', description: 'Enable header row (first-row emphasis)' },
        bandRow: { type: 'boolean', description: 'Enable banded rows' },
        shadingColor: {
          type: 'string',
          description: 'Shading color #RRGGBB, "none" clears shading',
        },
        borderColor: { type: 'string', description: 'Border color #RRGGBB' },
        borderWidthPt: { type: 'number', description: 'Border width (pt)' },
        borderPreset: {
          type: 'string',
          enum: ['all', 'none'],
          description: '"all" = full borders, "none" = clear borders',
        },
      },
      required: ['sourceId'],
=======
    name: 'create_document',
    description:
      'Create a NEW standalone file in the default save folder and open it in a new tab; the presentation is not modified. Use when the user asks to put content (speaker script, a summary, a handout, a report) into a new/separate document. ' +
      "type 'docx' (default) and 'pdf' take simple HTML in content (<h1>-<h6>, <p>, <ul>/<ol>/<li>, <table>, <pre>, <blockquote>; inline <strong>/<em>/<u>/<s>); type 'md' takes Markdown source; type 'html' takes a complete standalone HTML page (opens in the HTML editor). Images are not supported in the new file's content. It cannot create a presentation — slides are made with generate_deck.",
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [...CREATE_DOCUMENT_TYPES],
          description: 'File type of the new document (default docx)',
        },
        title: { type: 'string', description: 'File name of the new document, without extension' },
        content: {
          type: 'string',
          description:
            'Full content: simple HTML for docx/pdf, Markdown for md, a complete page for html',
        },
      },
      required: ['title', 'content'],
>>>>>>> b3344adee (Sync snapshot (2026-12-17) (#3256))
    },
  },
  {
    name: 'edit_chart',
    description:
      'Modify a chart (including charts from imported files; first edit converts it to editable automatically): change type/data/colors/chart elements. kind options: bar/barStacked/line/area/pie/doughnut. colorScheme: default/colorful/colorful2/mono-accent1..6 (theme-derived); legacy keys blue/warm/cool/mono still work.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer' },
        sourceId: { type: 'string', description: 'Chart element id (type=chart)' },
        kind: {
          type: 'string',
          enum: ['bar', 'barStacked', 'line', 'area', 'pie', 'doughnut'],
          description: 'Change chart type (optional)',
        },
        categories: {
          type: 'array',
          items: { type: 'string' },
          description: 'X-axis/category labels (optional)',
        },
        series: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              values: { type: 'array', items: { type: 'number' } },
            },
            required: ['name', 'values'],
          },
          description: 'Data series (optional)',
        },
        dataSource: {
          type: 'string',
          enum: ['user', 'document', 'search', 'sample'],
          description:
            "Required when passing series: provenance of the values ('user'/'document'/'search'/'sample'; 'search' needs a prior web_search, 'sample' must be disclosed to the user)",
        },
        colorScheme: {
          type: 'string',
          description: 'Color scheme (optional): default/colorful/colorful2/mono-accent1..6',
        },
        title: { type: 'string', description: 'Chart title (optional)' },
        legendPos: {
          type: 'string',
          enum: ['b', 't', 'r', 'l', 'none'],
          description: 'Legend position (optional)',
        },
        dataLabels: { type: 'boolean', description: 'Data labels toggle (optional)' },
        gridlines: { type: 'boolean', description: 'Value-axis gridlines toggle (optional)' },
        switchRowCol: {
          type: 'boolean',
          description: 'Switch rows/columns: categories ↔ series (optional)',
        },
      },
      required: ['sourceId'],
    },
  },
  {
    name: 'apply_ops',
    description:
      '[Canonical edit surface] Apply a list of canonical edit ops as ONE transaction — atomic by default: any failure rolls everything back, nothing is half-applied. Set dry_run:true to validate the plan without touching the deck (rehearse risky batches). This is THE tool for every edit without a dedicated tool (fill, stroke, transform, delete, z-order, grouping, crop, opacity, effects, links, table cells, structure and styling, page background, speaker notes, page delete/move/duplicate, transitions, sections, theme) and for multi-page or many-element batches; a single op is a perfectly fine batch. For one-page layout math prefer execute_slide_script.\n' +
      'Addressing: every op takes target:{slide, el?} — slide = 0-based index or durable "s_<n>"; el = an element id from the outline/read_slide (e_* ids are durable). Group children: put the child id in target.el and add group:"<group id>".\n' +
      'Units are document-space EMU. read_slide reports px and its exact "1 px = N EMU" factor — convert with that N (9525 only on a standard 16:9 deck; other page sizes differ). Font sizes are pt. setText on an existing element: runs with only `text` inherit the original run formatting (size, color, font) — leave fontSize/color/fontFamily out unless the user asked to change the style.\n' +
      'Full op reference (the same executor every editing surface uses), one signature per op; ? marks optional fields:\n' +
      opSignatureIndex() +
      '\naddChart additionally takes dataSource:"user"|"document"|"search"|"sample" (figure provenance, checked before the batch runs; "search" needs a web_search in this conversation).' +
      '\nFor field tables, runnable JSON examples and common mistakes call load_guide with the group name(s) above before a batch you have not done before. ' +
      "A failing op's error also returns its exact one-line signature, and dry_run rehearses the whole batch without touching the deck. An unknown op name returns the full vocabulary.",
    inputSchema: {
      type: 'object',
      properties: {
        ops: {
          type: 'array',
          items: { type: 'object' },
          description: 'The op list, applied in order as one transaction (at most 50)',
        },
        dry_run: { type: 'boolean', description: 'Validate the plan only; the deck is untouched' },
        isolation: {
          type: 'string',
          enum: ['atomic', 'per_op'],
          description: 'atomic (default): all-or-nothing. per_op: independent ops, failures skip.',
        },
      },
      required: ['ops'],
    },
  },
  {
    name: 'load_guide',
    description:
      'Load the full documentation of one or more op groups into context: field tables with types and units, runnable JSON examples, common mistakes. Call it before an apply_ops batch that uses ops you have not used in this conversation; several groups can be loaded at once.\n' +
      'Available groups:\n' +
      opGuideCatalog(),
    inputSchema: {
      type: 'object',
      properties: {
        groups: {
          type: 'array',
          items: { type: 'string', enum: [...OP_GROUPS] },
          description: 'Group names to load, e.g. ["element","slide"]',
        },
      },
      required: ['groups'],
    },
  },
  {
    name: 'read_comments',
    description:
      'Read all comments (批注/评论) on a slide. Returns author, timestamp, and text for each comment. Use to review existing feedback before making edits.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer', description: 'Page number (0-based)' },
      },
    },
  },
  {
    name: 'add_comment',
    description:
      'Add a new comment (批注/评论) to a slide. Comments are slide-level (not anchored to specific text). Use to flag issues, suggest improvements, or leave feedback on a page.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIndex: { type: 'integer', description: 'Page number (0-based)' },
        text: { type: 'string', description: 'Comment text' },
      },
      required: ['text'],
    },
  },
]

/** Collect readable text of nodes (including nested group children); returns a list of [sourceId, type, text] */
/** Find one node by id in the node tree (including groups). */
function findNodeById(nodes: RenderNode[], id: string): RenderNode | undefined {
  for (const n of nodes) {
    if (n.sourceId === id || n.durableId === id) return n
    if (n.type === 'group') {
      const hit = findNodeById(n.children, id)
      if (hit) return hit
    }
  }
  return undefined
}

/**
 * Editable context of an element: a top-level node, or a direct child of a top-level group
 * (with groupId + the group's absolute origin for abs↔group-local px conversion — child render
 * boxes are group-local, matching the in-group edit IPCs). Deeper nesting returns {nested:true}:
 * the main process patches one level only, so those stay read-only until ungrouped.
 */
type EditTarget =
  { node: RenderNode; groupId?: string; groupOrigin?: { x: number; y: number } } | { nested: true }
function resolveEditTarget(slide: RenderSlide, sourceId: string): EditTarget | null {
  const matches = (n: RenderNode) => n.sourceId === sourceId || n.durableId === sourceId
  for (const n of slide.nodes) {
    if (matches(n)) return { node: n }
    if (n.type === 'group') {
      const g = n as GroupRenderNode
      const child = g.children.find(matches)
      if (child)
        return {
          node: child,
          groupId: n.sourceId,
          groupOrigin: { x: Math.round(n.box.x), y: Math.round(n.box.y) },
        }
      if (findNodeById(g.children, sourceId)) return { nested: true }
    }
  }
  return null
}

function chartInGroup(
  slide: RenderSlide,
  ref: string,
): { sourceId: string; groupId: string } | null {
  for (const top of slide.nodes) {
    if (top.type !== 'group' || top.smartArt) continue
    const walk = (nodes: RenderNode[]): RenderNode | undefined => {
      for (const n of nodes) {
        if (n.sourceId === ref || n.durableId === ref) return n
        const below = n.type === 'group' ? walk(n.children) : undefined
        if (below) return below
      }
      return undefined
    }
    const hit = walk(top.children)
    if (hit) return hit.type === 'chart' ? { sourceId: hit.sourceId, groupId: top.sourceId } : null
  }
  return null
}

/** Editable element ids of a slide (locked layout decorations excluded), with short text hints. */
function availableIdList(slide: RenderSlide, withText = false): string {
  return collectNodeInfos(slide.nodes)
    .filter((n) => !n.locked)
    .map((n) => (withText && n.text?.trim() ? `${n.id} ("${preview(n.text, 12)}")` : n.id))
    .join(', ')
}

/**
 * Shared not-found / nested-in-subgroup error text for element-targeting tools. Guided: the
 * not-found branch lists the ids that DO exist — models self-correct from the list, but
 * blind-retry a bare "not found".
 */
function targetError(
  target: EditTarget | null,
  sourceId: string,
  pageNo: number,
  slide?: RenderSlide,
): string | null {
  if (!target) {
    const avail = slide ? ` Elements on this page: [${availableIdList(slide)}].` : ''
    return `Element ${sourceId} not found on page ${pageNo}.${avail} (e_* ids are durable across edits/saves; call read_slide when in doubt)`
  }
  if ('nested' in target)
    return `Element ${sourceId} is nested inside a sub-group; ungroup the outer group first (apply_ops ungroupElement), or edit the sub-group as a whole`
  return null
}

/** Element info shared by outline/read_slide/edit scripts (includes absolute geometry; locked = layout decoration, read-only). */
type NodeInfo = LayoutScriptElement

/**
 * The element's text as the model reads it.
 *
 * Delegates to `textForModel`, which substitutes a withheld span for its marker.
 * `forDisplay` defaults to false, so this whole file gets the redacted view
 * without having to know withholding exists; the reader's own find-and-replace
 * asks for the raw words explicitly.
 */
function nodeText(n: RenderNode, forDisplay = false): string {
  return textForModel(n, forDisplay)
}

/** Max font size of the text (pt, converted back from px); returns undefined when there is no text. */
function nodeMaxFontPt(n: RenderNode): number | undefined {
  if (n.type !== 'shape' && n.type !== 'text') return undefined
  let maxPx = 0
  for (const line of (n as ShapeRenderNode).text?.lines ?? []) {
    for (const r of line.runs) if (r.fontSizePx > maxPx) maxPx = r.fontSizePx
  }
  return maxPx > 0 ? Math.round((maxPx * 72) / 96) : undefined
}

/** Normalize a render color to #RRGGBB (strips alpha); undefined when not a hex color. */
function hex6(color: string | undefined): string | undefined {
  if (!color) return undefined
  const m = /^#([0-9a-fA-F]{6})/.exec(color.trim())
  return m ? `#${m[1].toUpperCase()}` : undefined
}

/** Dominant text color = the run color covering the most characters (bullets excluded). */
function dominantTextColor(n: RenderNode): string | undefined {
  if (n.type !== 'shape' && n.type !== 'text') return undefined
  const weight = new Map<string, number>()
  for (const line of (n as ShapeRenderNode).text?.lines ?? []) {
    for (const r of line.runs) {
      if (r.isBullet) continue
      const c = hex6(r.color)
      if (c) weight.set(c, (weight.get(c) ?? 0) + r.text.length)
    }
  }
  let best: string | undefined
  let max = 0
  for (const [c, w] of weight) {
    if (w > max) {
      best = c
      max = w
    }
  }
  return best
}

/** Readable colors of a node (solid fill / dominant text color / stroke); pictures only expose stroke. */
function nodeColors(n: RenderNode): Pick<NodeInfo, 'fill' | 'textColor' | 'strokeColor'> {
  const out: Pick<NodeInfo, 'fill' | 'textColor' | 'strokeColor'> = {}
  if (n.type === 'shape' || n.type === 'text') {
    const s = n as ShapeRenderNode
    if (s.fill.kind === 'solid') {
      const c = hex6(s.fill.color)
      if (c) out.fill = c
    }
    const stroke = hex6(s.stroke?.color)
    if (stroke) out.strokeColor = stroke
    const text = dominantTextColor(n)
    if (text) out.textColor = text
  } else if (n.type === 'picture') {
    const stroke = hex6((n as PictureRenderNode).stroke?.color)
    if (stroke) out.strokeColor = stroke
  }
  return out
}

/**
 * Collect node info (including nested group children). A child's box is in group-local
 * coordinates (ext/chExt scaling already baked into geometry at build time); here we add the
 * group offset to convert to absolute coordinates and set the inGroup flag. Direct children of a
 * top-level group also carry groupId (editable via the in-group pipeline); deeper nesting stays
 * read-only (the main process patches one level only).
 */
function collectNodeInfos(
  nodes: RenderNode[],
  ox = 0,
  oy = 0,
  parent?: { id: string; topLevel: boolean },
): NodeInfo[] {
  const out: NodeInfo[] = []
  for (const n of nodes) {
    const b = n.box
    const abs = {
      x: Math.round(ox + b.x),
      y: Math.round(oy + b.y),
      w: Math.round(b.w),
      h: Math.round(b.h),
    }
    const base: NodeInfo = {
      // Durable id when the element's bytes carry one — survives regenerate/
      // ungroup/save, so the AI can keep addressing across turns
      id: n.durableId ?? n.sourceId,
      type: n.type,
      text: nodeText(n),
      ...abs,
      rotation: b.rotationDeg,
      ...(parent ? { inGroup: true } : {}),
      ...(parent?.topLevel ? { groupId: parent.id } : {}),
      ...(n.decoration ? { locked: true } : {}),
      ...nodeColors(n),
    }
    const fontPt = nodeMaxFontPt(n)
    if (fontPt !== undefined) base.fontSizePt = fontPt
    out.push(base)
    if (n.type === 'group') {
      const g = n as GroupRenderNode
      out.push(
        ...collectNodeInfos(g.children, abs.x, abs.y, {
          id: n.durableId ?? n.sourceId,
          topLevel: !parent,
        }),
      )
    }
  }
  return out
}

function preview(text: string, max = 50): string {
  const flat = text.replace(/\n/g, ' / ')
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}

/** An existing slide as a neighbor: its first text stands in for the title. */
function slideAsNeighbor(slide: RenderSlide | undefined): NeighborPage | undefined {
  const title = slide && collectNodeInfos(slide.nodes).find((n) => n.text?.trim())?.text
  return title ? { title: preview(title.trim(), 80) } : undefined
}

/** What a generated picture is told of the deck it is for: its palette and the look in words. */
/** Pages passed in instead of a topic, as the material their deck's style is designed from. */
function pagesAsStyleContext(pages: Array<Record<string, unknown>>): string | undefined {
  const lines = pages.flatMap((p, i) => {
    const title = String(p.title ?? '').trim()
    const brief = String(p.brief ?? '').trim()
    return title || brief ? [`${i + 1}. ${title}${brief ? `: ${preview(brief, 240)}` : ''}`] : []
  })
  return lines.length ? `The pages of this deck:\n${lines.join('\n')}`.slice(0, 8000) : undefined
}

function plannedNeighbor(p: Record<string, unknown> | undefined): NeighborPage | undefined {
  const title = String(p?.title ?? '').trim()
  if (!title) return undefined
  const type = String(p?.type ?? '').trim()
  const brief = String(p?.brief ?? '').trim()
  return { title, ...(type ? { type } : {}), ...(brief ? { brief } : {}) }
}

/**
 * The style, topic and hook the open deck was generated with: this conversation's
 * when it generated the deck, otherwise what the deck's sidecar kept.
 */
async function deckStyleOf(
  access: DeckAccess,
  state: SkillState | undefined,
): Promise<{ styleSkill: string; topic?: string; coreHook?: string } | null> {
  if (state?.lastStyleSkill)
    return {
      styleSkill: state.lastStyleSkill,
      ...(state.lastTopic ? { topic: state.lastTopic } : {}),
      ...(state.lastCoreHook ? { coreHook: state.lastCoreHook } : {}),
    }
  try {
    return (await access.loadSidecar?.()) ?? null
  } catch {
    return null
  }
}

/** How much of a media analysis one tool result carries; the rest is read with `offset`. */
const MEDIA_ANALYSIS_CHUNK_CHARS = 24_000

function buildDeckOutline(slides: RenderSlide[], current: number, selectedIds: string[]): string {
  const canvas = slides[0] ? `Canvas ${slides[0].widthPx}×${slides[0].heightPx}px.` : ''
  const lines: string[] = [
    `The presentation has ${slides.length} pages; page ${current + 1} is currently shown. ${canvas}` +
      ' Tools taking slideIndex use the currently shown page when slideIndex is omitted.',
    `(Page order is the current actual order and may differ from generation time or earlier conversation; the user's "page N" refers to this outline)`,
  ]
  if (selectedIds.length > 0) {
    const currentSlide = slides[current]
    const selectedRefs = selectedIds.map((id) => {
      const node = currentSlide ? findNodeById(currentSlide.nodes, id) : undefined
      return node?.durableId ?? node?.sourceId ?? id
    })
    lines.push(`User selected elements: ${selectedRefs.join(', ')}`)
  }
  slides.forEach((slide, i) => {
    lines.push(`Page ${i + 1} (slideIndex=${i}):`)
    const infos = collectNodeInfos(slide.nodes)
    const fillCount = new Map<string, number>()
    for (const n of infos) {
      if (n.fill) fillCount.set(n.fill, (fillCount.get(n.fill) ?? 0) + 1)
    }
    const mainFills = [...fillCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([c, count]) => (count > 1 ? `${c}×${count}` : c))
    if (mainFills.length > 0) lines.push(`  main fills: ${mainFills.join(' ')}`)
    for (const n of infos) {
      lines.push(`  - ${n.id} | ${n.type}${n.text ? ` | "${preview(n.text)}"` : ''}`)
    }
  })
  lines.push('(Use read_slide to see element positions/sizes/colors)')
  return lines.join('\n')
}

/**
 * Element inventory of one slide as read_slide reports it (ids + geometry + colors + text).
 * Shared by the read_slide tool and the post-generation layout QC pass (slide-qc.ts), so the
 * QC model maps screenshot pixels back to the same ids/coordinates the edit tools accept.
 */
export function formatSlideDump(slide: RenderSlide): string {
  const infos = collectNodeInfos(slide.nodes)
  const parts = infos.map((n) => {
    const flags = [
      n.groupId
        ? `in group ${n.groupId} (directly editable)`
        : n.inGroup
          ? 'nested in a sub-group (read-only; apply_ops ungroupElement on the outer group to edit)'
          : '',
      n.locked ? 'layout decoration (read-only)' : '',
    ]
      .filter(Boolean)
      .join(' ')
    const rot = n.rotation ? ` rotation ${Math.round(n.rotation)}°` : ''
    const font = n.fontSizePt ? ` font ${n.fontSizePt}pt` : ''
    const colors = [
      n.fill ? `fill${n.fill}` : '',
      n.textColor ? `text${n.textColor}` : '',
      n.strokeColor ? `stroke${n.strokeColor}` : '',
    ]
      .filter(Boolean)
      .join(' ')
    const head = `${n.id} | ${n.type}${flags ? ` | ${flags}` : ''} | pos(${n.x},${n.y}) size ${n.w}×${n.h}${rot}${font}${colors ? ` | ${colors}` : ''}`
    return n.text ? `${head}\n${n.text}` : `${head} | (no text)`
  })
  const colorlessTypes = [
    ...new Set(
      infos
        .filter((n) => !n.fill && !n.textColor && !n.strokeColor)
        .filter((n) => n.type === 'picture' || n.type === 'chart')
        .map((n) => n.type),
    ),
  ]
  const colorNote = colorlessTypes.length
    ? `\n(${colorlessTypes.join('/')} colors not available)`
    : ''
  // Report the real px→EMU factor: render px carry the viewport scale, so ×9525 only
  // holds for decks whose baseline width is exactly the fit width (standard 16:9 at 1280).
  const pxToEmu = +(9525 / slide.scale).toFixed(2)
  return `Canvas ${slide.widthPx}×${slide.heightPx}px (1 px = ${pxToEmu} EMU)\n${parts.join('\n---\n') || '(no elements on this page)'}${colorNote}`
}

/** shown while no local image-generation model is configured; never blame a
 * cloud service — generate_image rides the user's own model or does not exist */
const NO_IMAGE_MODEL_NOTE =
  '\n\nNote: generate_image is currently unavailable (no image-generation model is configured in Settings → 生图、媒体与搜索). Do not call or promise it; source imagery with image_search + insert_web_image, or draw vectors with generate_svg.'

/** Core tools kept available in degraded (no-FC compatibility) mode — the
 * "generate + edit content + gather material" trunk. Long-tail tools (style,
 * animation, chart fine-tuning) are unavailable in this mode by design. */
const DEGRADED_TOOL_NAMES = [
  'generate_deck',
  'regenerate_slide',
  'apply_ops',
  'get_deck_context',
  'read_attachment',
  'web_search',
  'image_search',
  'insert_web_image',
  'generate_video',
  'read_url',
]

export function createSlidesSkill(access: DeckAccess): AgentSkill {
  // The generation pipeline was already used in this conversation → later calls without an explicit mode default to append.
  /**
   * Every label withheld anywhere in the deck, in first-seen order.
   *
   * Read from the render tree the tools already use, so the instruction and the
   * text the model is shown cannot disagree about what is withheld.
   */
  function deckRedactLabels(access: DeckAccess): string[] {
    const seen = new Set<string>()
    for (const slide of access.getSlides()) {
      for (const label of redactLabelsOf(slide)) seen.add(label)
    }
    return [...seen]
  }

  // Safety net for when the AI ignores the "pass all pages at once" constraint: separate calls no longer overwrite each other (P0-1).
  const state: SkillState = { htmlGenerated: false }
  // Live view, same gate as the `tools` getter below: generate_image is
  // advertised only while a local image-generation model is configured
  const liveTools = () =>
    access.imageModelAvailable?.() === false
      ? TOOLS.filter((t) => t.name !== 'generate_image')
      : TOOLS
  return {
    id: 'slides',
    // live like tools: the off-note overrides the prose that still mentions the hidden tool
    get systemPrompt() {
      // LOCAL: 无生图模型时追加 off-note（上游 mediaToolsOffNote 的本地对应物，
      // 本地工具面无 analyze_media，off-note 只覆盖 generate_image）
      const base =
        access.imageModelAvailable?.() === false
          ? AGENT_SYSTEM_PROMPT + NO_IMAGE_MODEL_NOTE
          : AGENT_SYSTEM_PROMPT
      // spans the reader withheld are named here, from the live deck, so the
      // model can see the marker exists and write around it. A deck with none
      // pays nothing and is not told to look for markers that are not there.
      const labels = deckRedactLabels(access)
      const redact = labels.length > 0 ? `\n\n${placeholderInstruction(labels)}` : ''
      return base + redact
    },
    // live view: imageModelAvailable is re-read before every model request
    get tools() {
      return liveTools()
    },
    buildContext: () => {
      const outline = `<deck outline>\n${buildDeckOutline(access.getSlides(), access.getCurrent(), access.getSelectedIds())}\n</deck outline>`
      const progress = buildProgressNote(state)
      return progress ? `${outline}\n${progress}` : outline
    },
    executeTool: (call, signal) => executeTool(access, call, state, signal),
    degradedFallback: () => {
      // Only tools that exist in the current (chaoffice-gated) set are
      // advertised, each with a one-line trimmed description — the full
      // 39-tool definitions would blow a no-FC model's context.
      const live = new Set(liveTools().map((t) => t.name))
      const lines = degradedToolLines(
        DEGRADED_TOOL_NAMES,
        TOOLS.filter((t) => live.has(t.name)),
      )
      if (lines.length === 0) return null
      return {
        systemSuffix: `${DEGRADED_PROTOCOL_SUFFIX}\n\nAvailable tools:\n${lines.join('\n')}`,
      }
    },
  }
}

interface SkillState {
  /** LOCAL(P0 防呆): the generation pipeline ran in this session — unblocks the scratch-build guard */
  htmlGenerated?: boolean
  /** Media analyses of this conversation by request, so a long one is paged without analyzing again */
  mediaAnalyses?: Map<string, string>
  /** A web_search ran in this conversation — unlocks dataSource:'search' in the figure gate */
  webSearched?: boolean
  /** Consecutive failed generate_svg render checks (0 after a success); caps the loop at 2 */
  svgAttempts?: number
  /** Number of pages most recently planned by plan_deck, used by the progress checklist to remind the AI to finish */
  plannedPages?: number
  /** Pages that generate_deck was asked for and could not plan; the checklist keeps asking for them */
  unplannedPages?: number
  /** Their titles (order = page order), used to name unfinished pages in the checklist */
  plannedTitles?: string[]
  /** Whether each planned page has been generated (aligned with plannedTitles) — names unfinished pages accurately even when a middle page fails */
  pageDone?: boolean[]
  /** Style Skill produced by the most recent generate_deck (used by save_style_template) */
  lastStyleSkill?: string
  /** Topic of the most recent generate_deck (used by save_style_template) */
  lastTopic?: string
  /** Core hook of the most recent generate_deck, for a slide regenerated later */
  lastCoreHook?: string
}

/**
 * [Hard constraint against "hand-building from scratch"] Sometimes the AI skips the HTML
 * pipeline and assembles a whole deck element by element with insert ops (addElement,
 * addPicture, addSmartArt, … — the SCRATCH_GUARDED_OPS list) —
 * such hand-built pages look crude and the layout falls apart (root cause of screenshot issues).
 * "From-scratch" detection: this session hasn't used the generation pipeline (!htmlGenerated) AND the
 * deck has almost no real content (≤ 2 non-decoration elements with text, i.e. blank/initial
 * template). If so, reject and steer toward generate_deck. Adding a single element to an
 * existing rich deck / fine-tuning after the generation pipeline are unaffected.
 */
function blockScratchBuild(
  kind: 'element' | 'smartart' | 'add_text_box' | 'add_shape' | 'add_smartart',
  slides: RenderSlide[],
  state?: SkillState,
): { output: string; isError: true; mutated: false; summary: string } | null {
  if (state?.htmlGenerated) return null // Went through the generation pipeline; subsequent native edits are legitimate
  let contentEls = 0
  for (const slide of slides) {
    for (const n of collectNodeInfos(slide.nodes)) {
      if (!n.locked && n.text && n.text.trim() !== '') contentEls += 1
    }
  }
  if (contentEls > 2) return null // Deck already has real content; this is a refinement scenario, allow it
  const label = kind === 'smartart' ? t('aiLabelInsertSmartart') : t('aiFailNewElement')
  return {
    output:
      "For blank/from-scratch scenarios don't hand-assemble pages element by element with insert ops (addElement, addPicture, addTable, addChart, addSmartArt, addMedia, addWordArt) — crude layout. " +
      'Use the generation pipeline instead: new whole deck → generate_deck; new pages for an existing deck → generate_deck(pages, insert_mode:"append"). ' +
      'Write it beautifully in HTML/CSS and the system converts it into editable elements. Use insert ops only when the deck already has polished content and one element needs refining.',
    isError: true,
    mutated: false,
    summary: t('aiSumFromScratchGuard', { label }),
  }
}

/**
 * Build the generation progress checklist text — injected to the AI each turn via buildContext
 * so it "sees" which pages are still missing, a mechanical reminder to finish (rather than a
 * one-shot prompt constraint). Returns an empty string when there is no plan.
 */
function buildProgressNote(state?: SkillState): string {
  if (!state || !state.plannedPages) return ''
  const planned = state.plannedPages
  const flags = state.pageDone ?? new Array(planned).fill(false)
  const done = flags.filter(Boolean).length
  const titles = state.plannedTitles ?? []
  if (done >= planned && state.unplannedPages) {
    return `<generation-progress>\n⚠️ Incomplete: the ${planned} pages planned are generated, but ${state.unplannedPages} more were asked for and never planned.\nAdd them now with generate_deck(pages: a brief for each missing page, insert_mode:"append"); do not stop and do not substitute native tools.\n</generation-progress>`
  }
  if (done >= planned) {
    return `<generation-progress>\n✅ Complete: ${planned} pages planned, all generated (${done} pages).\n</generation-progress>`
  }
  // Name unfinished pages one by one from pageDone (page numbers stay accurate when a middle page fails)
  const remaining: string[] = []
  let omitted = 0
  for (let i = 0; i < planned; i++) {
    if (flags[i]) continue
    if (remaining.length < MAX_PROGRESS_NOTE_PAGES) {
      remaining.push(`page ${i + 1}${titles[i] ? ` "${titles[i]}"` : ''}`)
    } else omitted++
  }
  if (omitted > 0) remaining.push(`and ${omitted} more`)
  return (
    `<generation-progress>\n` +
    `⚠️ Incomplete: ${planned} pages planned, ${done} generated, ${planned - done} still missing.\n` +
    `Unfinished: ${remaining.join(', ')}.\n` +
    (state.unplannedPages
      ? `${state.unplannedPages} more pages were asked for and never planned: add them too.\n`
      : '') +
    `Immediately fill in the unfinished pages above with generate_deck(pages: briefs for the missing pages, insert_mode:"append"); do not stop and do not substitute native tools.\n` +
    `</generation-progress>`
  )
}

const fail = (summary: string, output: string) => ({
  output,
  isError: true,
  mutated: false,
  summary,
})

// ── Figure-provenance gate ────────────────────────────────────
// Prompt rules ("search before writing data") did not stop invented numbers being
// delivered as fact, so provenance is enforced at the tool layer: chart data and
// data-dense briefs must declare a dataSource, 'search' is only accepted after a
// real web_search in this conversation, and 'sample' figures must be disclosed.

/** Specific figures: percentages, money, magnitude units, decimals — not bare years/counts */
const SPECIFIC_FIGURE_RE =
  /\d[\d,.]*\s*(?:%|％|亿|萬|万|兆|billion|million|\bbn\b|\bmn\b)|[¥￥$€£]\s*\d|\d+\.\d+/g

function countSpecificFigures(text: string): number {
  return text.match(SPECIFIC_FIGURE_RE)?.length ?? 0
}

/**
 * Returns an error message when the declared dataSource does not justify the figures
 * this call carries, null when the call may proceed.
 */
function dataSourceGateError(call: AgentToolCall, state: SkillState | undefined): string | null {
  return dataSourceGateErrorForInput(call.input, state)
}

/** Same gate over a plain argument object (an apply_ops op carries dataSource as an extra field). */
function dataSourceGateErrorForInput(
  input: Record<string, unknown>,
  state: SkillState | undefined,
): string | null {
  const src = String(input.dataSource ?? '')
  if (src === 'user' || src === 'document' || src === 'sample') return null
  if (src === 'search') {
    if (state?.webSearched) return null
    return (
      "dataSource is 'search' but no web_search has run in this conversation. " +
      'Run web_search first and build the figures from the results (cite them to the user), ' +
      "or declare 'user'/'document' if the figures actually came from the user or this deck."
    )
  }
  return (
    'This call carries specific figures, so dataSource is required: ' +
    "'user' (figures supplied by the user or attachments), 'document' (read from this deck), " +
    "'search' (from web_search results — run it first), or 'sample' (illustrative placeholders; " +
    'you must tell the user they are NOT real data). Never present invented numbers as facts.'
  )
}

/** Appended to a successful tool output when the model declared the figures illustrative. */
const SAMPLE_DATA_NOTE =
  '\nNOTE: dataSource is "sample" — you MUST tell the user these figures are illustrative placeholders, not real data, and offer to research real numbers with web_search.'

/** Append the missing-image report to the tool output: the model learns which pages lack images and how to fix them, instead of silently treating it as success. */
function imageFailNote(fails?: { page: number; url: string }[]): string {
  if (!fails?.length) return ''
  const detail = fails.map((f) => `page ${f.page} (${f.url})`).join(', ')
  return `\n⚠️ Missing images: ${detail} failed to download/convert; those image slots are blank on the page. Re-run image_search with more generic English keywords, pick a working image, patch it onto the page with insert_web_image (slideIndex = page number - 1), then reply to the user.`
}

/**
 * Activity-chip label per op for single-op apply_ops runs, so the panel still
 * reads "Edit text" / "Move element" instead of a bare count now that the
 * dedicated tools are gone. Multi-op batches fall back to the count summary.
 */
const OP_LABEL_KEYS: Record<string, string> = {
  setText: 'aiOpEditText',
  setFont: 'aiOpEditFormat',
  setParagraphFormat: 'aiOpEditFormat',
  setTransform: 'aiOpMoveElement',
  setFill: 'aiOpSetFill',
  setStroke: 'aiOpSetStroke',
  deleteElement: 'aiOpDeleteElement',
  ungroupElement: 'aiOpUngroup',
  setPictureSrcRect: 'aiOpCropImage',
  setPictureOpacity: 'aiOpPictureOpacity',
  setNotes: 'aiOpSpeakerNotes',
  deleteSlide: 'aiOpDeleteSlide',
  setBackground: 'aiOpBackground',
  setTableCell: 'aiOpEditTable',
  tableStructure: 'aiOpTableStructure',
  tableMerge: 'aiOpTableStructure',
  setTableStyle: 'aiOpTableStyle',
  duplicateSlide: 'aiOpNewSlide',
  addElement: 'aiOpNewShape',
  addChart: 'aiOpInsertChart',
  addSmartArt: 'aiOpInsertSmartart',
  addTable: 'aiOpInsertTable',
}

/** Localized summary for an apply_ops run: the op's label when exactly one op ran, else the count. */
function applyOpsSummary(ops: unknown[], count: number): string {
  if (count === 1 && ops.length === 1) {
    const op = ops[0] as { op?: unknown; kind?: unknown } | null
    const name = typeof op?.op === 'string' ? op.op : ''
    const key =
      name === 'addElement' && op?.kind === 'textbox' ? 'aiOpNewTextbox' : OP_LABEL_KEYS[name]
    if (key) return t(key as Parameters<typeof t>[0])
  }
  return t('aiSumApplyOps', { count })
}

/**
 * Element-creating ops subject to the anti-scratch-build guard when the deck
 * is still blank — every apply_ops op that mints content is listed, so the
 * blank-deck hand-assembly path has no side door. setBackground deliberately
 * stays outside: restyling a blank page ("把这个空白页背景改成红色") is a
 * legitimate lone edit, and a batch that MIXES it with content ops is already
 * blocked wholesale by the content op in the batch.
 */
const SCRATCH_GUARDED_OPS = new Set([
  'addElement',
  'addSmartArt',
  'addTable',
  'addChart',
  'addPicture',
  'addMedia',
  'addWordArt',
])

interface OpPreflight {
  /** ops to send over the IPC (AI-layer fields stripped) */
  ops: unknown[]
  /** an addChart declared its figures illustrative — the output must say so */
  sampleData: boolean
}

/**
 * apply_ops runs the same policy gates the dedicated tools run before an op
 * reaches the executor: figure provenance for chart data. `dataSource` is an AI-layer
 * field the registry does not know; it is checked here and stripped before the
 * ops cross the IPC. Malformed entries pass through untouched so the executor
 * returns its own guided error for them.
 */
function preflightOps(
  opsIn: unknown[],
  slides: RenderSlide[],
  state: SkillState | undefined,
): OpPreflight | ReturnType<typeof fail> {
  const ops: unknown[] = []
  let sampleData = false
  for (const [i, raw] of opsIn.entries()) {
    if (
      typeof raw !== 'object' ||
      raw === null ||
      typeof (raw as { op?: unknown }).op !== 'string'
    ) {
      ops.push(raw)
      continue
    }
    const op = { ...(raw as Record<string, unknown>) }
    const name = op.op as string
    // A span withheld from the model is a mark over real words, so an edit that
    // rewrites or drops those words costs the reader data they chose to keep.
    // Checked here, before anything is dispatched — apply_ops is atomic, so a
    // refusal leaves the deck exactly as it was.
    const guard = redactGuardFor(op, slides)
    if (guard) {
      return fail(t('aiFailApplyOps'), `ops[${i}] ${name}: ${guard.reason}`)
    }
    if (SCRATCH_GUARDED_OPS.has(name)) {
      const blocked = blockScratchBuild(
        name === 'addSmartArt' ? 'smartart' : 'element',
        slides,
        state,
      )
      if (blocked) return { ...blocked, output: `ops[${i}] ${name}: ${blocked.output}` }
    }
    if (name === 'addChart') {
      const gateErr = dataSourceGateErrorForInput(op, state)
      if (gateErr) return fail(t('aiFailApplyOps'), `ops[${i}] ${name}: ${gateErr}`)
      if (op.dataSource === 'sample') sampleData = true
      delete op.dataSource
    }
    ops.push(op)
  }
  return { ops, sampleData }
}

/**
 * Layout audit of the pages a transaction touched (numeric slide prefixes of
 * the journal echo), capped so a deck-wide batch does not flood the reply.
 * Empty when every audited page passes.
 */
function auditTouchedPages(
  records: Array<{ target?: string }> | undefined,
  slides: RenderSlide[],
): string {
  const pages = new Set<number>()
  for (const rec of records ?? []) {
    const prefix = rec.target?.split('/')[0] ?? ''
    if (/^\d+$/.test(prefix)) {
      const idx = Number(prefix)
      if (slides[idx]) pages.add(idx)
    }
    if (pages.size >= 4) break
  }
  const failing = [...pages]
    .sort((a, b) => a - b)
    .map((idx) => ({ page: idx + 1, issues: auditSlideLayout(slides[idx]!) }))
    .filter((a) => a.issues.length > 0)
  if (failing.length === 0) return ''
  return (
    `\n<layout-audit>⚠️ Found issue(s) on ${failing.length} page(s):\n` +
    failing.map((a) => `page ${a.page}:\n${a.issues.map((s) => `- ${s}`).join('\n')}`).join('\n') +
    '\n→ Fix issues your edit caused before replying: execute_slide_script on the affected page (it reads live geometry) or another apply_ops with setTransform; at most 2 fix rounds. Issues that already existed and that you did not touch are for your judgment only — do not report them to the user, and never quote element ids in the reply.\n</layout-audit>'
  )
}

async function executeTool(
  access: DeckAccess,
  call: AgentToolCall,
  state?: SkillState,
  signal?: AbortSignal,
) {
  const slides = access.getSlides()
  // slideIndex 缺省 = 当前活动页（agent 循环不再把 slideIndex 设为必填；
  // generate_svg 早已用同款回落。显式传入时行为不变）
  const slideIndexOf = (input: Record<string, unknown>): number =>
    input.slideIndex !== undefined ? Number(input.slideIndex) : access.getCurrent()
  switch (call.name) {
    case 'read_slide': {
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide)
        return fail(t('aiFailReadSlide'), `slideIndex out of range (0-${slides.length - 1})`)
      return {
        output: formatSlideDump(slide),
        mutated: false,
        summary: t('aiSumReadSlide', { n: idx + 1 }),
      }
    }

    case 'execute_layout_script':
    case 'execute_slide_script': {
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide) return fail(t('aiFailScript'), `slideIndex out of range (0-${slides.length - 1})`)
      const code = String(call.input.code ?? '').trim()
      if (!code) return fail(t('aiFailScript'), 'code must not be empty')
      const infos = collectNodeInfos(slide.nodes)
      const r = runLayoutScript(code, infos, { w: slide.widthPx, h: slide.heightPx })
      const logsStr = r.logs.length ? `\nlog output:\n${r.logs.join('\n')}` : ''
      if (r.error) {
        return fail(
          t('aiFailScript'),
          `Script execution error: ${r.error}${logsStr}\n(You can fix the script and retry; see els for the element list and geometry)`,
        )
      }
      const returnedStr = r.returned !== undefined ? `\nScript returned: ${r.returned}` : ''
      if (r.ops.length === 0 && r.edits.length === 0) {
        return {
          output: `Script finished but called no edit primitives (setBox/moveBy/setText/setStyle/setFill/setStroke); the page was not modified.${returnedStr}${logsStr}`,
          mutated: false,
          summary: t('aiSumScriptNoop', { n: idx + 1 }),
        }
      }
      // ── Dispatch: the whole script is ONE transaction — the collected primitives go
      //   to the main process in a single IPC and apply atomically through the op
      //   executor (any failure rolls the deck back there and returns a guided error).
      const applied = await window.slidesApi.applyEditScript({
        slideIndex: idx,
        fitWidthPx: access.fitWidthPx,
        boxes: r.ops,
        edits: r.edits,
      })
      if (!applied || 'error' in applied) {
        return fail(
          t('aiFailScript'),
          `${applied && 'error' in applied ? applied.error : t('aiErrUnknown')}\n` +
            `The page is unchanged (the script is atomic). Elements on page ${idx + 1}: ` +
            `[${availableIdList(slide, true)}]. Fix the script and resend it whole.${returnedStr}${logsStr}`,
        )
      }
      access.applySlide(idx, applied.slide)
      const counts = { text: 0, style: 0, fill: 0, stroke: 0 }
      for (const e of r.edits) counts[e.kind] += 1
      const parts: string[] = []
      if (r.ops.length > 0) parts.push(`layout ${r.ops.length} element(s)`)
      if (counts.text > 0) parts.push(`text ${counts.text} item(s)`)
      if (counts.style > 0) parts.push(`style ${counts.style} item(s)`)
      if (counts.fill > 0) parts.push(`fill ${counts.fill} item(s)`)
      if (counts.stroke > 0) parts.push(`stroke ${counts.stroke} item(s)`)
      const issues = auditSlideLayout(applied.slide)
      const notesStr = applied.notes?.length ? `\nNote:\n${applied.notes.join('\n')}` : ''
      return {
        output: `Applied the edit script to page ${idx + 1}: ${parts.join(', ')}.${returnedStr}${logsStr}${notesStr}${formatAudit(issues)}`,
        mutated: true,
        summary: t('aiSumScript', { n: idx + 1, count: r.ops.length + r.edits.length }),
      }
    }

    case 'web_search': {
      const query = String(call.input.query ?? '').trim()
      if (!query) return fail(t('aiFailWebSearch'), 'query must not be empty')
      const r = await window.slidesApi.webSearch(query, Number(call.input.maxResults) || 6)
      // a backend failure must not read as "no results" — the model would fabricate conclusions
      if (r.method === 'error') {
        return fail(
          t('aiFailWebSearch'),
          `web search failed (service error, not an empty result — you may retry): ${r.error ?? 'unknown error'}`,
        )
      }
      if (state) state.webSearched = true
      // output for the LLM: title+URL+summary (each summary truncated to 120 chars to stay lean)
      const SNIPPET_MAX = 120
      const lines: string[] = []
      if (r.answer) lines.push(`Direct answer: ${r.answer.slice(0, 300)}\n`)
      r.results.forEach((it, i) => {
        const snip =
          it.snippet.length > SNIPPET_MAX ? it.snippet.slice(0, SNIPPET_MAX) + '…' : it.snippet
        lines.push(`${i + 1}. ${it.title}\n   ${it.url}\n   ${snip}`)
      })
      // display side channel: link list (full title+URL for the UI, not in LLM context)
      const display: ToolDisplay = {
        kind: 'links',
        items: r.results.map((it) => ({ url: it.url, title: it.title })),
      }
      return {
        output: lines.join('\n') || '(no results)',
        mutated: false,
        summary: t('aiSumWebSearch', { query, count: r.results.length }),
        display,
      }
    }

    case 'image_search': {
      const query = String(call.input.query ?? '').trim()
      if (!query) return fail(t('aiFailImageSearch'), 'query must not be empty')
      const r = await window.slidesApi.imageSearch(query, Number(call.input.maxResults) || 8)
      // a backend failure must not read as an empty gallery — the model would fabricate image choices
      if (r.method === 'error') {
        return fail(
          t('aiFailImageSearch'),
          `image search failed (service error, not an empty result — you may retry): ${r.error ?? 'unknown error'}`,
        )
      }
      // output for the LLM: keep the existing format (the LLM needs to read URLs into image_queries; format unchanged)
      const lines = r.images.map(
        (im, i) =>
          `${i + 1}. ${im.title || '(untitled)'} [${im.width ?? '?'}x${im.height ?? '?'}]\n   ${im.imageUrl}`,
      )
      // display side channel: image list (for UI thumbnails, not in LLM context)
      const display: ToolDisplay = {
        kind: 'images',
        items: r.images.map((im) => ({ url: im.imageUrl, title: im.title || undefined })),
      }
      return {
        output: lines.join('\n') || '(no images)',
        mutated: false,
        summary: t('aiSumImageSearch', { query, count: r.images.length }),
        display,
      }
    }

    case 'read_url': {
      const url = String(call.input.url ?? '').trim()
      if (!/^https?:\/\//i.test(url))
        return fail(t('aiFailReadUrl'), 'read_url needs a full http(s) URL')
      const r = await window.slidesApi.readUrl(url)
      if ('error' in r) return fail(t('aiFailReadUrl'), r.error)
      return {
        output: `Read ${r.url}${r.title ? ` — "${r.title}"` : ''}${r.truncated ? ' (truncated to 8k chars)' : ''}:

${r.text}`,
        mutated: false,
        summary: t('aiSumReadUrl'),
      }
    }

    case 'generate_video': {
      const prompt = String(call.input.prompt ?? '').trim()
      if (!prompt)
        return fail(t('aiFailGenDeck'), 'generate_video needs a prompt describing the motion')
      const res = await window.slidesApi.generateVideo({
        prompt,
        ...(typeof call.input.image_url === 'string' && call.input.image_url.startsWith('http')
          ? { imageUrl: call.input.image_url }
          : {}),
        ...(typeof call.input.aspect_ratio === 'string'
          ? { aspectRatio: call.input.aspect_ratio }
          : {}),
        ...(typeof call.input.duration_seconds === 'number'
          ? { durationSeconds: call.input.duration_seconds }
          : {}),
      })
      if ('cancelled' in res) {
        return {
          output:
            'The user declined the video generation. Do not retry; offer alternatives (a generated image, or a shape composition) and continue the task.',
          mutated: false,
          summary: t('aiSumGenerateVideoDeclined'),
        }
      }
      if ('error' in res) return fail(t('aiFailGenerateVideo'), res.error)
      // Land the clip with the addMedia op (unlocked for AI use) on the current slide
      const currentIndex = access.getCurrent()
      const slideIndex =
        currentIndex >= 0 && currentIndex < access.getSlides().length ? currentIndex : 0
      const cur = access.getSlides()[slideIndex]
      const W = 480
      const H = 270
      const x = Math.max(0, Math.round(((cur?.widthPx ?? 1280) - W) / 2))
      const y = Math.max(0, Math.round(((cur?.heightPx ?? 720) - H) / 2))
      // addMedia's offset is an EMU rect (reqRect); canvas px → EMU at 96dpi
      const emu = (px: number) => Math.round(px * EMU_PER_PX_96)
      const r = await window.slidesApi.applyTxn?.({
        ops: [
          {
            op: 'addMedia',
            kind: 'video',
            bytes: res.bytes,
            ext: res.ext,
            target: { slide: slideIndex },
            offset: { x: emu(x), y: emu(y), cx: emu(W), cy: emu(H) },
          },
        ],
      })
      if (!r)
        return fail(t('aiFailGenerateVideo'), 'The addMedia transaction could not be executed')
      if (r.failures?.length)
        return fail(t('aiFailGenerateVideo'), r.failures.map((f) => f.error).join('; '))
      return {
        output: `Video generated with ${res.vendorId}/${res.model} and inserted on slide ${slideIndex + 1}. Tell the user it plays in presentation mode and that generation was billed by the vendor.`,
        mutated: true,
        summary: t('aiSumGenerateVideo'),
      }
    }

    case 'generate_svg': {
      const svg = String(call.input.svg ?? '').trim()
      if (!/<svg[\s>]/i.test(svg)) {
        return fail(
          t('aiFailGenerateSvg'),
          'generate_svg needs "svg": complete SVG markup starting with <svg … viewBox="0 0 W H">.',
        )
      }
      const slidesNow = access.getSlides()
      const requested = slideIndexOf(call.input)
      const slideIndex =
        Number.isFinite(requested) && requested >= 0 && requested < slidesNow.length
          ? Math.round(requested)
          : Math.max(0, Math.min(access.getCurrent(), slidesNow.length - 1))
      const page = slidesNow[slideIndex]
      const pageW = page?.widthPx ?? 1280
      const pageH = page?.heightPx ?? 720
      // size: explicit w/h, else 320 wide with the viewBox aspect ratio, clamped to the page
      const vb =
        /viewBox\s*=\s*["'][\d.eE+-]+[\s,]+[\d.eE+-]+[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)/i.exec(
          svg,
        )
      const aspect = vb ? Number(vb[1]) / Math.max(1e-6, Number(vb[2])) : 1
      let w = Number(call.input.w) || 320
      let h = Number(call.input.h) || Math.round(w / Math.max(0.05, Math.min(20, aspect)))
      if (w > pageW) {
        w = Math.round(pageW)
        if (!Number(call.input.h)) h = Math.round(w / Math.max(0.05, Math.min(20, aspect)))
      }
      if (h > pageH) {
        h = Math.round(pageH)
        if (!Number(call.input.w)) w = Math.round(h * Math.max(0.05, Math.min(20, aspect)))
      }
      const x =
        Number.isFinite(Number(call.input.x)) && call.input.x !== undefined
          ? Math.round(Number(call.input.x))
          : Math.max(0, Math.round((pageW - w) / 2))
      const y =
        Number.isFinite(Number(call.input.y)) && call.input.y !== undefined
          ? Math.round(Number(call.input.y))
          : Math.max(0, Math.round((pageH - h) / 2))
      // The deck pipeline sanitizes before rasterizing (spec-svg-hydrate); the
      // generate_svg loop must too: external refs would fail the <img> decode
      // outright instead of degrading to their absence, and the stored vector
      // part must not carry them (or entity-level markup mistakes) either.
      const clean = sanitizeSvg(svg)
      if (!clean.ok) {
        return fail(
          t('aiFailGenerateSvg'),
          `The markup carries nothing renderable after sanitizing (${clean.removed.join(', ') || 'unclosed or invalid structure'}). ` +
            'Send complete self-contained <svg>…</svg> markup: no scripts, no external images/fonts/URLs.',
        )
      }
      const svgChecked = repairSvgEntities(clean.svg)
      const svgNote = clean.removed.length
        ? `Sanitizer removed: ${clean.removed.join(', ')} — keep imagery self-contained. `
        : ''
      // Q4 closed loop: render-check the markup, feed diagnostics back, ≤2 attempts
      let raster: Awaited<ReturnType<typeof rasterizeSvg>> | null = null
      let diag = ''
      try {
        raster = await rasterizeSvg(svgChecked, { wPx: w, hPx: h })
        if (raster.ok && (raster.paintRatio ?? 1) < 0.005) {
          diag = 'the render is blank (nothing painted inside the viewBox)'
        }
      } catch (e) {
        diag = e instanceof Error ? e.message : String(e)
      }
      if (diag || !raster?.ok) {
        const attempt = (state?.svgAttempts ?? 0) + 1
        if (state) state.svgAttempts = attempt
        const detail = `SVG render check failed (attempt ${attempt}/2): ${diag || 'unknown rasterizer error'}.`
        const guidance =
          attempt >= 2
            ? ' That was the second failure — do NOT call generate_svg again; use generate_image (raster) or compose shapes/addElement instead.'
            : ' Fix the markup and call generate_svg again: valid XML, viewBox with width/height, all shapes inside the viewBox, no external refs.'
        return fail(t('aiFailGenerateSvg'), detail + guidance)
      }
      if (state) state.svgAttempts = 0
      const emu = (px: number) => Math.round(px * EMU_PER_PX_96)
      const r = await window.slidesApi.applyTxn?.({
        ops: [
          {
            op: 'addPicture',
            bytes: raster.base64!,
            ext: 'png',
            svgText: svgChecked,
            target: { slide: slideIndex },
            offset: { x: emu(x), y: emu(y), cx: emu(w), cy: emu(h) },
          },
        ],
      })
      if (!r)
        return fail(t('aiFailGenerateSvg'), 'The addPicture transaction could not be executed')
      if (r.failures?.length)
        return fail(t('aiFailGenerateSvg'), r.failures.map((f) => f.error).join('; '))
      const createdId = r.records?.[0]?.created?.[0]
      return {
        output:
          `Vector graphic inserted on slide ${slideIndex + 1}${createdId ? ` (element id=${createdId})` : ''} at ${w}×${h}px — standard double part: crisp SVG vector + PNG fallback for old viewers. ` +
          `Render check passed (${((raster.paintRatio ?? 0) * 100).toFixed(1)}% painted). ` +
          svgNote +
          'Restyle by regenerating and replacing the element; move/resize with setTransform ops.',
        mutated: true,
        summary: t('aiSumGenerateSvg'),
      }
    }

    case 'generate_image': {
      const prompt = String(call.input.prompt ?? '').trim()
      if (!prompt) return fail(t('aiFailGenImage'), 'prompt must not be empty')
      const r = await window.slidesApi.generateImage({
        prompt,
        aspectRatio: call.input.aspectRatio ? String(call.input.aspectRatio) : undefined,
      })
      // LOCAL(2026-09-20): three-tier imagery chain (model chain → web search →
      // generate_svg); upstream: additive; converge: upstream may adopt
      if (!r.url) {
        let pick: string | undefined
        try {
          const searched = await window.slidesApi.imageSearch(prompt, 5)
          pick =
            searched.method === 'error'
              ? undefined
              : searched.images.find((im) => /^https?:\/\//.test(im.imageUrl))?.imageUrl
        } catch {
          pick = undefined
        }
        if (pick) {
          return {
            output: `All configured image models failed (${r.error ?? 'error'}); a web image was found instead: ${pick}\nInsert it with insert_web_image.`,
            mutated: false,
            summary: t('aiFailGenImage'),
          }
        }
        return fail(
          t('aiFailGenImage'),
          `${r.error ?? 'Generation failed'} — no web image matched either. Draw the illustration yourself with generate_svg (write SVG markup), or retry generate_image.`,
        )
      }
      const display: ToolDisplay = {
        kind: 'images',
        items: [{ url: r.url, title: prompt.slice(0, 60) }],
      }
      return {
        output:
          `Image generated, URL: ${r.url}\n` +
          'New imagery: insert it with insert_web_image. If this edits an existing slide picture (e.g. background removal), swap it in place with replace_image instead.',
        mutated: false,
        summary: t('aiSumGenImage', {
          prompt: `${prompt.slice(0, 20)}${prompt.length > 20 ? '…' : ''}`,
        }),
        display,
      }
    }

    case 'analyze_media': {
      const mediaUrls = Array.isArray(call.input.mediaUrls)
        ? (call.input.mediaUrls as unknown[]).map(String).filter(Boolean)
        : []
      const requirements = String(call.input.requirements ?? '').trim()
      if (!mediaUrls.length) return fail(t('aiFailMedia'), 'mediaUrls must not be empty')
      if (!requirements) return fail(t('aiFailMedia'), 'requirements must not be empty')
      const key = JSON.stringify([mediaUrls, requirements])
      let whole = state?.mediaAnalyses?.get(key)
      if (whole === undefined) {
        const r = await window.slidesApi.analyzeMedia({ mediaUrls, requirements })
        if (!r.text) return fail(t('aiFailMedia'), r.error ?? 'Analysis failed')
        whole = r.text
        if (state) (state.mediaAnalyses ??= new Map()).set(key, whole)
      }
      const offset = Math.min(Math.max(0, Number(call.input.offset) || 0), whole.length)
      const end = Math.min(whole.length, offset + MEDIA_ANALYSIS_CHUNK_CHARS)
      const paged = offset > 0 || end < whole.length
      const text = paged
        ? `Analysis, total characters ${whole.length}, this slice ${offset}-${end}${end < whole.length ? ` (not finished, continue with offset=${end})` : ''}\n${whole.slice(offset, end)}`
        : whole
      return {
        output: text,
        mutated: false,
        summary: t('aiSumParseMedia', { count: mediaUrls.length }),
      }
    }

    case 'insert_web_image': {
      const idx = slideIndexOf(call.input)
      if (!slides[idx])
        return fail(t('aiFailInsertImage'), `slideIndex out of range (0-${slides.length - 1})`)
      const url = String(call.input.url ?? '')
      const attachmentName = attachmentRefName(url)
      let payload: { url: string } | { base64: string; ext: string }
      if (attachmentName != null) {
        if (!access.resolveAttachmentImage)
          return fail(t('aiFailInsertImage'), 'Attachment embedding is unavailable here')
        const resolved = await access.resolveAttachmentImage(attachmentName)
        if (!resolved.ok) return fail(t('aiFailInsertImage'), resolved.error)
        payload = { base64: resolved.base64, ext: resolved.ext }
      } else {
        // file:// = a BYOK-generated image in the local store (the main process only resolves its own files)
        if (!/^(https?|file):\/\//.test(url)) return fail(t('aiFailInsertImage'), 'Invalid url')
        payload = { url }
      }
      const r = await window.slidesApi.insertImageUrl({
        slideIndex: idx,
        ...payload,
        xPx: Number(call.input.x),
        yPx: Number(call.input.y),
        wPx: Number(call.input.w),
        hPx: Number(call.input.h),
        fitWidthPx: access.fitWidthPx,
      })
      if (!r)
        return fail(
          t('aiFailInsertImage'),
          'Download or insertion failed (the image may be inaccessible)',
        )
      access.applySlide(idx, r.slide)
      return {
        output: `Inserted the image on page ${idx + 1}, element id=${r.sourceId}.`,
        mutated: true,
        summary: t('aiSumInsertImage', { n: idx + 1 }),
      }
    }

    case 'replace_image': {
      const idx = slideIndexOf(call.input)
      const sourceId = String(call.input.sourceId ?? '')
      const failKey = 'aiFailReplaceImage' as const
      const slide = slides[idx]
      if (!slide) return fail(t(failKey), `slideIndex out of range (0-${slides.length - 1})`)
      const target = resolveEditTarget(slide, sourceId)
      const terr = targetError(target, sourceId, idx + 1, slides[idx])
      if (terr || !target || 'nested' in target) return fail(t(failKey), terr!)
      if (target.node.type !== 'picture')
        return fail(t(failKey), `Element ${sourceId} is not a picture (type: ${target.node.type})`)
      if (target.groupId)
        return fail(
          t(failKey),
          `Element ${sourceId} is inside a group; this tool only supports top-level pictures — ungroup it first (apply_ops ungroupElement)`,
        )

      const url = String(call.input.url ?? '')
      const attachmentName = attachmentRefName(url)
      let payload: { url: string } | { base64: string; ext: string }
      if (attachmentName != null) {
        if (!access.resolveAttachmentImage)
          return fail(t(failKey), 'Attachment embedding is unavailable here')
        const resolved = await access.resolveAttachmentImage(attachmentName)
        if (!resolved.ok) return fail(t(failKey), resolved.error)
        payload = { base64: resolved.base64, ext: resolved.ext }
      } else {
        if (!/^(https?|file):\/\//.test(url)) return fail(t(failKey), 'Invalid url')
        payload = { url }
      }
      const updated = await window.slidesApi.replacePictureUrl({
        slideIndex: idx,
        sourceId,
        ...payload,
        ...(call.input.keepCrop ? { keepSrcRect: true } : {}),
      })
      if (!updated)
        return fail(
          t(failKey),
          'Replacement failed (the image may be inaccessible, or the element is not a replaceable picture)',
        )
      access.applySlide(idx, updated)
      return {
        output: `Replaced the image of picture ${sourceId} on page ${idx + 1} in place (frame/z-order/effects kept).`,
        mutated: true,
        summary: t('aiSumReplaceImage', { n: idx + 1 }),
      }
    }

    case 'ask_clarification': {
      if (!access.askClarification)
        return fail(
          t('aiFailClarify'),
          'The current environment does not support questionnaire cards',
        )
      const raw = Array.isArray(call.input.questions) ? call.input.questions : []
      const questions: ClarifyQuestion[] = raw
        .map((q: Record<string, unknown>, i: number) => ({
          id: String(q.id ?? `q${i + 1}`),
          label: String(q.label ?? ''),
          description: q.description ? String(q.description) : undefined,
          options: Array.isArray(q.options)
            ? q.options.map(clarifyOptionText).filter(Boolean).slice(0, 5)
            : [],
          multi: !!q.multi,
        }))
        .filter((q) => q.label && q.options.length > 0)
      if (questions.length === 0)
        return fail(
          t('aiFailClarify'),
          'questions must be non-empty and every question needs options',
        )
      const r = await access.askClarification(questions)
      if (r.cancelled) {
        return {
          output: 'The user skipped the questionnaire. Generate directly with generate_deck.',
          mutated: false,
          summary: t('aiSumClarifySkipped'),
        }
      }
      return {
        output: `User questionnaire answers:\n${r.answers}\nPass them in the context argument of generate_deck as they are, then generate.`,
        mutated: false,
        summary: t('aiSumClarifyDone'),
      }
    }

    // LOCAL(2026-12-03, dad10a12b): plan_deck——规划入进度清单，generate_deck 逐页勾销
    case 'plan_deck': {
      const coreHook = String(call.input.core_hook ?? '').trim()
      const style = String(call.input.style ?? '').trim()
      const pages = Array.isArray(call.input.pages) ? call.input.pages : []
      if (!coreHook || !style || pages.length === 0) {
        return fail(t('aiFailPlan'), 'plan_deck requires core_hook + style + non-empty pages')
      }
      // Planning summary echoed back to the user
      const lines = pages.map((p: Record<string, unknown>, i: number) => {
        const q =
          Array.isArray(p.image_queries) && p.image_queries.length
            ? ` [images: ${p.image_queries.length}]`
            : ''
        return `Page ${i + 1} [${String(p.layout ?? '')}] ${String(p.title ?? '')} — ${String(p.brief ?? '').slice(0, 40)}${q}`
      })
      if (state) {
        state.plannedPages = pages.length
        state.plannedTitles = pages.map(
          (p: Record<string, unknown>) => String(p.title ?? '').trim() || 'Untitled',
        )
        state.pageDone = new Array(pages.length).fill(false) // New planning round, reset per-page progress
      }
      const summary = t('aiSumPlan', { count: pages.length, hook: coreHook })
      return {
        output: `Plan confirmed:\nCore Hook: ${coreHook}\nStyle: ${style}\n${lines.join('\n')}\nNow follow this plan and call generate_deck once, passing core_hook + style + all ${pages.length} pages (each page's brief strictly following the plan above). Each turn a <generation-progress> note tells you how many pages remain; do not stop before they are complete.`,
        mutated: false,
        summary,
      }
    }

    case 'regenerate_slide': {
      const idx = slideIndexOf(call.input)
      if (!slides[idx])
        return fail(t('aiFailRegen'), `slideIndex out of range (0-${slides.length - 1})`)
      const regenAssets = access.deckImageAssets?.() ?? []
      const regenUseCloud =
        !!access.generatePageCloud &&
        regenAssets.length === 0 &&
        !!(await access.isCloudPageGenEnabled?.().catch(() => false))
      if (!access.regenerateSlide || (!regenUseCloud && !access.generatePageLocal))
        return fail(
          t('aiFailRegen'),
          'The current environment does not support the page-redo pipeline',
        )
      const brief = String(call.input.brief ?? '').trim()
      if (!brief) return fail(t('aiFailRegen'), 'brief must not be empty')
      // Figure-provenance gate
      if (countSpecificFigures(`${String(call.input.title ?? '')}\n${brief}`) >= 2) {
        const gateErr = dataSourceGateError(call, state)
        if (gateErr) return fail(t('aiFailRegen'), gateErr)
      }
      const regenImages = Array.isArray(call.input.image_urls)
        ? (call.input.image_urls as unknown[]).map(String).filter((u) => /^https?:\/\//.test(u))
        : []
      // One retry then give up (same semantics as generate_deck pages). Both paths return a
      // marker pointing at a one-slide pptx temp file; landing is shared.
      const backoff = access.retryBackoffMs ?? 2000
      let marker: string | null = null
      let genImageFails: string[] = []
      let lastErr = ''
      const deckStyle = await deckStyleOf(access, state)
      const regenPrev = slideAsNeighbor(slides[idx - 1])
      const regenNext = slideAsNeighbor(slides[idx + 1])
      const regenArgs = {
        pageIndex: idx + 1,
        totalPages: slides.length,
        coreHook: deckStyle?.coreHook ?? '',
        ...(deckStyle?.topic ? { topic: deckStyle.topic } : {}),
        style: deckStyle?.styleSkill ?? '',
        title: String(call.input.title ?? ''),
        brief,
        layout: String(call.input.layout ?? ''),
        images: regenImages,
        ...(regenAssets.length ? { assets: regenAssets } : {}),
        ...(regenPrev ? { prev: regenPrev } : {}),
        ...(regenNext ? { next: regenNext } : {}),
        ...(await generationCanvas(access)),
        draftAt: idx,
      }
      const runRegen = async (
        gen: NonNullable<DeckAccess['generatePageCloud' | 'generatePageLocal']>,
      ) => {
        for (let attempt = 0; attempt < 2 && !marker; attempt++) {
          if (attempt > 0 && backoff > 0) await new Promise((r) => setTimeout(r, backoff))
          const res = await gen(regenArgs)
          if (res.ok && res.marker) {
            marker = res.marker
            if ('imageFailures' in res && Array.isArray(res.imageFailures))
              genImageFails = res.imageFailures
          } else lastErr = res.error ?? t('aiErrUnknown')
        }
      }
      // Cloud first when enabled; a cloud failure (free plan / credits / outage) falls back
      // to the local BYOK pipeline instead of failing the redo outright.
      if (regenUseCloud && access.generatePageCloud) {
        await runRegen(access.generatePageCloud)
        if (!marker && access.generatePageLocal) await runRegen(access.generatePageLocal)
      } else {
        await runRegen(access.generatePageLocal!)
      }
      if (!marker)
        return fail(
          t('aiFailRegen'),
          `Page generation failed (2 attempts): ${lastErr}. This is usually a temporary service error — do not keep calling regenerate_slide in a loop. Instead, make the requested changes in place with execute_slide_script / set_element_* (group children are editable too), or tell the user to retry in a few minutes. The page was not modified.`,
        )
      const r = await access.regenerateSlide(idx, marker)
      if (!r.ok)
        return fail(
          t('aiFailRegen'),
          `${r.error || 'Redo failed'} (the page was not modified; retry once, or edit it in place with execute_slide_script)`,
        )
      const allImageFails = [
        ...(r.imageFailures ?? []),
        ...genImageFails.map((url) => ({ page: idx + 1, url })),
      ]
      return {
        output:
          `Redid page ${idx + 1} in place from the brief (other pages untouched; the user can undo). Fine-tune afterwards with execute_slide_script / set_element_* tools.` +
          imageFailNote(allImageFails.length ? allImageFails : undefined),
        mutated: true,
        summary: t('aiSumRegen', { n: idx + 1 }),
      }
    }

    case 'generate_deck': {
      // ── Self-driven pipeline:
      //   1) Plan: use pages if passed; with topic, the tool plans the outline via LLM (batched recursion over threshold) — fixes missing pages at the input side.
      //   2) Generate: batched concurrent page generation (one retry per page), **each batch lands immediately → frontend shows pages one by one**.
      //      Cloud (chaoffice slide_generate) when available; otherwise fully local — the LLM (app AI
      //      transport, works with BYOK) writes a slide spec that is built directly into a pptx.
      // The imagery source resolves BEFORE the writer pick: 'svg' briefs must be
      // drawn inline by the local spec writer (the cloud HTML writer cannot emit
      // vector elements — briefs aren't even part of its request), so an explicit
      // svg choice forces the local pipeline instead of being silently ignored.
      // Attached brand assets (logo etc.) are local-writer-only for the same
      // reason: only the spec writer can place a referenced handle.
      const prefRaw = typeof call.input.image_source === 'string' ? call.input.image_source : ''
      const SOURCE_OPTS: AiImageSource[] = ['auto', 'web', 'model', 'local', 'svg']
      const toolPref = SOURCE_OPTS.includes(prefRaw as AiImageSource)
        ? (prefRaw as AiImageSource)
        : undefined
      const persistedPref = access.imageSourcePref?.() ?? 'auto'
      if (toolPref && toolPref !== persistedPref) access.setImageSourcePref?.(toolPref)
      const localPool = access.localImagePool?.() ?? []
      const resolvedDeckSource = resolveDeckImageSource(
        toolPref ?? persistedPref,
        access.hasImageModel?.() ?? false,
        localPool.length,
      )
      const deckAssets = access.deckImageAssets?.() ?? []
      const useCloud =
        !!access.generatePageCloud &&
        resolvedDeckSource.source !== 'svg' &&
        deckAssets.length === 0 &&
        !!(await access.isCloudPageGenEnabled?.().catch(() => false))
      // Cloud can still fail mid-run (free plan / exhausted credits / outage). When it does
      // the deck finishes on the local BYOK pipeline instead; cloudActive tracks that switch.
      let cloudActive = useCloud
      if (!useCloud && !access.generatePageLocal)
        return fail(
          t('aiFailGenDeck'),
          'No page generation pipeline is available in this environment',
        )
      if (!access.landGeneratedPages)
        return fail(
          t('aiFailGenDeck'),
          'The current environment does not support the page landing pipeline',
        )

      // Hard gate: with unread text attachments present, refuse to generate.
      // The prompt already demands reading them first, but prompt rules alone are not
      // enforcement — this check is, and it is fully computable from the tool-call history.
      {
        const unread = access.unreadTextAttachments?.() ?? []
        if (unread.length > 0) {
          return fail(
            t('aiFailGenDeck'),
            `Text attachment(s) not read yet: ${unread.join(', ')}. Read each one with read_attachment first (paginate long files), then call generate_deck again and pass the key facts you read (names, figures, deals, next steps) in the context argument — deck content must come from the attachments, not generic filler.`,
          )
        }
      }

      // Pages added to a deck with nothing on it and no style on record are a new deck:
      // there is no look to keep
      const kept = call.input.insert_mode === 'append' ? await deckStyleOf(access, state) : null
      const insertMode: 'replace' | 'append' =
        call.input.insert_mode === 'append' && (kept || slides.some((s) => s.nodes.length > 0))
          ? 'append'
          : 'replace'
      const { canvasW, canvasH, slideSize } = await generationCanvas(
        access,
        insertMode === 'replace' ? call.input.slide_size : undefined,
      )
      // Template chrome (upstream): the style template's page skeleton, fitted to this canvas
      let templateSkeleton: LayoutSkeleton | undefined
      const PLAN_BATCH = 12 // Per-batch planning cap (kept slightly conservative against truncation)
      const IMAGE_LOOKS_AT_ONCE = 3
      const PICTURES_MADE_AT_ONCE = 3
      const PICTURE_WAIT_MS = 180_000
      const canGeneratePictures = access.generatePicture?.available() === true
      // a search made again after no result suited brings back as many as one look can show
      const IMAGE_SEARCH_AGAIN_MAX = 8
      const GEN_CONCURRENCY = 2 // Pages written at once (opus large output + proxy concurrent streams time out easily; lowered to 2, stability first)

      let coreHook = String(call.input.core_hook ?? '').trim()
      const style = String(call.input.style ?? '').trim()
      // Copies: the URLs found for a page are written onto it, and the call stays in the
      // conversation as the model wrote it. A call rewritten with URLs reads as one that
      // passed them, and the next one makes URLs up
      const pages: Array<Record<string, unknown>> = Array.isArray(call.input.pages)
        ? (call.input.pages as Array<Record<string, unknown>>).map((p) => ({ ...p }))
        : []
      const topic = String(call.input.topic ?? '').trim()
      const context = String(call.input.context ?? '').trim() || undefined
      // Pages the outline plans carry their facts in the brief it wrote from the whole context;
      // only pages passed in directly are sent the context again
      const pageContext = pages.length > 0 ? context : undefined
      const styleTemplateName = String(call.input.style_template ?? '').trim() || undefined

      // Figure-provenance gate: a data-dense request must say where its numbers came from
      {
        const briefText = [
          topic,
          context ?? '',
          ...pages.map((p) => `${String(p.title ?? '')} ${String(p.brief ?? '')}`),
        ].join('\n')
        if (countSpecificFigures(briefText) >= 2) {
          const gateErr = dataSourceGateError(call, state)
          if (gateErr) return fail(t('aiFailGenDeck'), gateErr)
        }
      }

      // ── Step 0: generate the Style Skill independently — one focused LLM call thinking only about the design system, less AI-looking.
      // Prefer the user-passed style as the style preference; without pages, generate a full Style Skill from topic.
      // When full pages+style are passed, respect the user's style (don't regenerate).
      // When style_template is passed, load the template directly and skip Step 0 (no LLM style generation).
      let styleSkill = ''
      if (styleTemplateName && access.loadStyleTemplate) {
        // Preferred: load from a saved template (fail-open: on load failure continue normal generation)
        try {
          const tr = await access.loadStyleTemplate(styleTemplateName)
          if (tr.ok && tr.styleSkill) styleSkill = tr.styleSkill
          if (tr.ok && tr.layout)
            templateSkeleton =
              fitSkeletonToCanvas(tr.layout, { w: canvasW, h: canvasH }) ?? undefined
        } catch {
          /* fail-open */
        }
      }
      // Pages added to a deck are designed in the style it was generated with, when that is known
      const deckStyle = styleSkill ? null : kept
      if (deckStyle) styleSkill = deckStyle.styleSkill
      // Pages added to a deck whose style is not on record need the look of its pages described:
      // a style designed afresh from the new pages' topic would not match them. A deck with no
      // text on any page (the blank slide of a new file) has no look to match
      if (insertMode === 'append' && !styleSkill && !style && slides.some(slideAsNeighbor))
        return fail(
          t('aiFailGenDeck'),
          'This deck has no saved style. Look at its pages (the deck outline, read_slide) and call generate_deck again with a style describing their look: colors, fonts, how titles and cards are set.',
        )
      // User clicked stop → checked inside each stage loop, abort as soon as possible (pages already landed are kept)
      const cancelled = () => signal?.aborted === true
      const cancelResult = (landed: number, totalPages: number) => ({
        output: `The user stopped generation. ${landed} page(s) already landed${totalPages ? ` (${totalPages} planned)` : ''} and remain on the canvas.`,
        mutated: landed > 0,
        summary: landed > 0 ? t('aiSumStoppedKept', { n: landed }) : t('aiErrStopped'),
      })
      if (cancelled()) return cancelResult(0, 0)

      // A new deck always gets a designed style, a stated one going in as the preference;
      // only pages added to a deck are designed straight from the description passed with them
      const needStyleGen =
        !styleSkill && access.generateStyleSkill && (insertMode === 'replace' || !style)
      if (needStyleGen) {
        access.onProgress?.({
          stage: 'style',
          label: t('aiStageStyle'),
          status: 'running',
          summary: t('aiStageStyleRunning'),
        })
        const styleTopic =
          topic || coreHook || (pages[0] ? String(pages[0].title ?? '') : 'Presentation')
        const styleContext = context ?? pagesAsStyleContext(pages)
        const sr = await access.generateStyleSkill!({
          topic: styleTopic,
          ...(style ? { styleHint: style } : {}),
          ...(styleContext ? { context: styleContext } : {}),
          canvas: { w: canvasW, h: canvasH },
          ...(signal ? { signal } : {}),
        })
        if (cancelled()) return cancelResult(0, 0)
        if (sr.ok && sr.styleSkill) styleSkill = sr.styleSkill
        // A stated style stands in for one that could not be generated; without either there
        // is nothing to design the pages from, and no built-in look is put in its place.
        const failed = !styleSkill && !style
        access.onProgress?.({
          stage: 'style',
          label: t('aiStageStyle'),
          status: failed ? 'error' : 'done',
          summary: failed ? t('aiStageStyleFailed') : t('aiStageStyleDone'),
        })
        if (failed)
          return fail(
            t('aiFailGenDeck'),
            `The deck style could not be generated: ${sr.error || 'empty output'}. Call generate_deck again, or pass a style.`,
          )
      }
      if (!styleSkill) styleSkill = style
      if (!styleSkill)
        return fail(
          t('aiFailGenDeck'),
          'generate_deck needs a style: none was passed and this environment cannot generate one.',
        )

      // ── Step 1: plan the outline — without pages, plan in-tool from topic (batched recursion over PLAN_BATCH; layouts chosen per the Style Skill).
      let planShortfall = ''
      let unplanned = 0
      const approxForProgress = Math.min(
        MAX_APPROX_PAGES,
        Math.max(1, parseInt(String(call.input.approx_pages ?? '0'), 10) || pages.length || 1),
      )
      if (pages.length === 0) {
        const approx = approxForProgress
        if (!topic || !approx) {
          return fail(
            t('aiFailGenDeck'),
            'generate_deck requires topic + approx_pages for a new deck (the system plans it), or pages + insert_mode:"append" to add pages.',
          )
        }
        if (!access.planDeckOutline)
          return fail(
            t('aiFailGenDeck'),
            'The current environment does not support internal planning; pass pages directly.',
          )
        access.onProgress?.({
          stage: 'plan',
          label: t('aiStagePlan'),
          done: 0,
          total: approx,
          status: 'running',
          summary: t('aiStagePlanRunning'),
        })
        let planned = 0
        let planStopped = ''
        while (planned < approx) {
          if (cancelled()) return cancelResult(0, approx)
          const count = Math.min(PLAN_BATCH, approx - planned)
          const r = await access.planDeckOutline({
            topic,
            count,
            startPage: planned + 1,
            ...(approx > PLAN_BATCH ? { total: approx } : {}),
            canvas: { w: canvasW, h: canvasH },
            ...(context ? { context } : {}),
            ...(styleSkill ? { styleSkill } : {}),
            ...(canGeneratePictures ? { imageGeneration: true } : {}),
            ...(planned > 0 && coreHook
              ? {
                  continueFrom: {
                    coreHook,
                    pages: pages.flatMap((p) => plannedNeighbor(p) ?? []),
                  },
                }
              : {}),
            ...(signal ? { signal } : {}),
          })
          if (
            !r.ok ||
            !r.outline ||
            !Array.isArray(r.outline.pages) ||
            r.outline.pages.length === 0
          ) {
            if (pages.length === 0) {
              // On failure the progress must be finalized, otherwise the UI spins forever at "Planning outline…"
              access.onProgress?.({
                stage: 'plan',
                label: t('aiStagePlan'),
                done: 0,
                total: approx,
                status: 'error',
                summary: t('aiStagePlanFailed'),
              })
              return fail(t('aiFailGenDeck'), `Planning failed: ${r.error || 'outline is empty'}`)
            }
            // A later planning batch failed; what was planned is generated and the rest reported
            planStopped = r.error || 'outline is empty'
            break
          }
          if (planned === 0) {
            coreHook = String(r.outline.core_hook ?? coreHook).trim()
          }
          pages.push(...r.outline.pages)
          planned += r.outline.pages.length
          access.onProgress?.({
            stage: 'plan',
            label: t('aiStagePlan'),
            done: planned,
            total: approx,
            status: 'running',
            summary: t('aiStagePlanProgress', { done: planned, total: approx }),
          })
          if (r.outline.pages.length < count) break // The model returned fewer than requested; stop
        }
        if (planStopped) {
          unplanned = approx - planned
          planShortfall = ` ⚠️ Only ${planned} of the ${approx} pages asked for were planned: the outline of the other ${approx - planned} could not be written (${planStopped}). Add them now with generate_deck(pages: a brief for each missing page, insert_mode:"append"), and do not tell the user the deck is complete before that.`
        }
        access.onProgress?.({
          stage: 'plan',
          label: t('aiStagePlan'),
          done: pages.length,
          total: planStopped ? approx : pages.length,
          status: 'done',
          summary: t('aiStagePlanDone', { n: pages.length }),
        })
      }

      // ── Step 1.5: imagery — resolve every page's image_queries slots per the
      // deck image source (docs/image-source-plan.md #2/#3):
      //   web   — keyword → web image search (existing channel)
      //   model — keyword → AI image generation (BYOK image model, URL result)
      //   local — the user's folder pool (data URIs) allocated in order
      //   svg   — keywords stay briefs; the page writer draws them inline
      // 'auto' resolves model→web; an explicit 'local' with an empty pool falls
      // back to it too. Slots that fail to source become briefs (the writer
      // draws them) — never a silent switch to another possibly-paid source.
      // Explicit http(s)/data URLs in image_queries pass through untouched.
      // upstream intent kept: per-page resolved-image details + missing keywords
      // lists (imageDetailsByPage/missingImagesByPage) feed the writer prompt.
      const imageNotes: string[] = []
      const imageDetailsByPage = new Map<Record<string, unknown>, PageImage[]>()
      const missingImagesByPage = new Map<Record<string, unknown>, string[]>()
        // upstream intent (R49): outline-planned pictures are made while the search runs; a
      // page gets them after its searched ones. LOCAL gate: only the web/model imagery
      // sources route to external generation — svg draws inline, local pins user picks.
      const externalImagery = resolvedDeckSource.source === 'web' || resolvedDeckSource.source === 'model'
      const imageAlternatesByPage = new Map<Record<string, unknown>, PictureAlternates>()
      const madeByPage = new Map<Record<string, unknown>, (string | null)[]>()
      const toMake =
        canGeneratePictures && externalImagery
          ? pages.flatMap((p) =>
              generatedPicturePrompts(p).map((prompt, slot) => ({ p, prompt, slot })),
            )
          : []
      const lookStyle = pictureLook(styleSkill)
      const aspect = canvasW * 3 < canvasH * 4.5 ? '4:3' : '16:9'
      let picturesReady = 0
      const reportPictures = (status: 'running' | 'done') => {
        const madeTotal = toMake.length
        if (madeTotal === 0) return
        const done = status === 'done' ? madeTotal : Math.min(picturesReady, madeTotal)
        access.onProgress?.({
          stage: 'images',
          label: t('aiStageImages'),
          done,
          total: madeTotal,
          status,
          summary:
            status === 'done'
              ? t('aiStageImagesDone', { n: madeTotal })
              : t('aiStageImagesRunning', { done, total: madeTotal }),
        })
      }
      let nextToMake = 0
      const make = async () => {
        while (nextToMake < toMake.length && !cancelled()) {
          const { p, prompt, slot } = toMake[nextToMake++]!
          let giveUp: ReturnType<typeof setTimeout> | undefined
          const url = await Promise.race([
            access.generatePicture!.make(lookStyle ? `${prompt}\n\n${lookStyle}` : prompt, aspect),
            new Promise<null>((r) => (giveUp = setTimeout(() => r(null), PICTURE_WAIT_MS))),
          ]).catch(() => null)
          clearTimeout(giveUp)
          const made = madeByPage.get(p) ?? []
          made[slot] = url
          madeByPage.set(p, made)
          picturesReady++
          reportPictures('running')
        }
      }
      const making = Promise.all(Array.from({ length: PICTURES_MADE_AT_ONCE }, make))

      {
        // Source resolution happened at the writer pick above (svg forces local);
        // reuse it so the routing decision and the allocation agree.
        const source = resolvedDeckSource.source
        if (resolvedDeckSource.emptyPoolNote) imageNotes.push(t('aiNotePoolEmpty'))
        if (source === 'svg') imageNotes.push(t('aiNoteSvgMode'))

        const normKw = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
        const isResolvedUrl = (s: string) => /^(https?:\/\/|data:image\/)/i.test(s)
        // Unique keywords across the deck, in page order; each is sourced once
        const uniqueKeywords: string[] = []
        const seenKw = new Set<string>()
        for (const p of pages) {
          if (!Array.isArray(p.image_queries)) continue
          for (const q of p.image_queries as unknown[]) {
            const s = String(q).trim()
            if (!s || isResolvedUrl(s)) continue
            const k = normKw(s)
            if (!seenKw.has(k)) {
              seenKw.add(k)
              uniqueKeywords.push(s)
            }
          }
        }

        const candidatesByKw = new Map<string, string[]>()
        const detailByUrl = new Map<string, PageImage>()
        const totalSlots = uniqueKeywords.length
        const progress = (done: number, total: number, summary: string) =>
          access.onProgress?.({
            stage: 'images',
            label: t('aiStageImages'),
            done,
            total,
            status: total > 0 && done >= total ? 'done' : 'running',
            summary,
          })
        if ((source === 'web' || source === 'model') && totalSlots > 0) {
          const withModelTier = source === 'model'
          const stageLabel = (done: number, total: number) =>
            withModelTier
              ? t('aiStageImagesModel', { done, total })
              : t('aiStageImagesRunning', { done, total })
          progress(0, totalSlots, stageLabel(0, totalSlots))
          let imagesDone = 0
          const webFallbackKws = new Set<string>()
          await Promise.all(
            uniqueKeywords.map(async (kw) => {
              if (cancelled()) return
              // tiered chain: model generation first (when wired), then a
              // web-search rescue — downgrade-only, mirroring generate_image.
              // The search wrapper also records upstream PageImage details (size etc.) by URL.
              const sourced = await sourceKeyword(kw, {
                ...(withModelTier
                  ? {
                      generateModelImage: async (prompt: string) =>
                        (await access.generateModelImage?.(prompt)) ?? null,
                    }
                  : {}),
                ...(access.searchImages
                  ? {
                      searchImages: async (query: string, maxResults: number) => {
                        const hits = await access.searchImages!(query, maxResults)
                        const urls: string[] = []
                        for (const h of hits) {
                          if (typeof h === 'string') urls.push(h)
                          else {
                            // upstream intent: the detail remembers which search found it
                            if (!detailByUrl.has(h.url)) detailByUrl.set(h.url, { ...h, query })
                            urls.push(h.url)
                          }
                        }
                        return urls
                      },
                    }
                  : {}),
              })
              if (sourced.urls.length > 0) candidatesByKw.set(normKw(kw), sourced.urls)
              if (sourced.viaWeb) webFallbackKws.add(kw)
              imagesDone++
              progress(imagesDone, totalSlots, stageLabel(imagesDone, totalSlots))
            }),
          )
          // notes follow keyword order, not completion order
          for (const kw of uniqueKeywords) {
            if (webFallbackKws.has(kw)) imageNotes.push(t('aiNoteImgWebFallback', { kw }))
          }
        } else if (source === 'local') {
          // pool items are handed to keywords in order; unclaimed keywords degrade
          uniqueKeywords.forEach((kw, i) => {
            const item = localPool[i]
            if (item) candidatesByKw.set(normKw(kw), [item])
          })
          progress(totalSlots, totalSlots, t('aiStageImagesLocal', { n: localPool.length }))
        }

        // upstream intent (R49): what the search returned is looked at, page by page: a
      // result that shows something else than the page is about is not put on it
      const suitedByPage = new Map<Record<string, unknown>, Map<string, string[]>>()
      if (access.pickImages && externalImagery) {
        const isUrl = (v: string) => /^https?:\/\//i.test(v)
        const looks = pages.flatMap((pg) => {
          if (!Array.isArray(pg.image_queries)) return []
          const keywords = new Set(
            (pg.image_queries as unknown[]).map((q) => String(q).trim()).filter(Boolean),
          )
          return [...keywords].flatMap((kw) => {
            const candidates = candidatesByKw.get(normKw(kw)) ?? []
            return isUrl(kw) || candidates.length === 0 ? [] : [{ p: pg, kw, candidates }]
          })
        })
        // a few at a time: each look downloads its candidates and is a model request
        let nextLook = 0
        const look = async () => {
          while (nextLook < looks.length && !cancelled()) {
            const { p, kw, candidates } = looks[nextLook++]!
            const ask = (query: string, shown: readonly string[]) =>
              access.pickImages!({
                title: String(p.title ?? ''),
                brief: String(p.brief ?? ''),
                query,
                candidates: shown,
                ...(signal ? { signal } : {}),
              }).catch(() => null)
            const picked = await ask(kw, candidates)
            if (!picked) continue
            let suited = picked.suited.flatMap((i) => candidates[i] ?? [])
            // every result was wrong: the search the look asked for is made once
            if (!suited.length && picked.searchAgain && !cancelled()) {
              const again = (
                await access.searchImages!(picked.searchAgain, IMAGE_SEARCH_AGAIN_MAX).catch(
                  () => [],
                )
              )
                .map((h) => (typeof h === 'string' ? { url: h } : h))
                .filter((h) => !candidates.includes(h.url))
              for (const h of again) if (!detailByUrl.has(h.url)) detailByUrl.set(h.url, h)
              const urls = again.map((h) => h.url)
              const second = urls.length ? await ask(picked.searchAgain, urls) : null
              suited = second?.suited.flatMap((i) => urls[i] ?? []) ?? []
              if (!suited.length) suited = urls.slice(0, 1)
            }
            // a picture slot left empty looks worse than the first result in it
            if (!suited.length) suited = candidates.slice(0, 1)
            suitedByPage.set(p, (suitedByPage.get(p) ?? new Map()).set(normKw(kw), suited))
          }
        }
        await Promise.all(Array.from({ length: IMAGE_LOOKS_AT_ONCE }, look))
      }

        const slots = allocateImagery(pages, source, candidatesByKw, suitedByPage)
        pages.forEach((p, i) => {
          const slot = slots[i] ?? { urls: [], briefs: [] }
          p.image_queries = slot.urls
          p.image_briefs = slot.briefs
          if (slot.briefs.length && source !== 'svg') {
            imageNotes.push(t('aiNoteImgFail', { page: i + 1, kw: slot.briefs.join('、') }))
          }
        })

        // upstream intent: per-page resolved-image details (size/source when the search
        // channel reported them) + the unsourced keywords as the page's missing list
        for (const p of pages) {
          const resolvedUrls = Array.isArray(p.image_queries) ? (p.image_queries as string[]) : []
          const details: PageImage[] = []
          for (const u of resolvedUrls) {
            const d = detailByUrl.get(u)
            if (d) details.push({ ...d, url: u })
          }
          if (details.length) imageDetailsByPage.set(p, details)
          const missing = Array.isArray(p.image_briefs)
            ? (p.image_briefs as unknown[]).map((x) => String(x)).filter(Boolean)
            : []
          if (missing.length) missingImagesByPage.set(p, missing)
        }
        // a result that does not download gives its place to the next one of the same search
        // (upstream #3198 picture alternates, grafted onto the local slot allocation)
        const usedUrls = new Set<string>()
        const picksByPage = new Map<
          Record<string, unknown>,
          { url: string; from: readonly string[] }[]
        >()
        for (const p of pages) {
          const urls = Array.isArray(p.image_queries) ? (p.image_queries as string[]) : []
          const picks: { url: string; from: readonly string[] }[] = []
          const pageSuited = [...(suitedByPage.get(p)?.values() ?? [])].flat()
          for (const url of urls) {
            usedUrls.add(url)
            picks.push({ url, from: pageSuited.filter((u) => u !== url) })
          }
          if (picks.length) picksByPage.set(p, picks)
        }
        const picked = [...picksByPage].flatMap(([p, picks]) => picks.map((pick) => ({ p, pick })))
        pictureAlternates(
          picked.map(({ pick }) => pick),
          usedUrls,
        ).forEach((alternates, i) => {
          if (!alternates.length) return
          const { p, pick } = picked[i]!
          imageAlternatesByPage.set(p, { ...imageAlternatesByPage.get(p), [pick.url]: alternates })
        })
      }

      await making
      reportPictures('done')
      for (const p of pages) {
        const prompts = madeByPage.has(p) ? generatedPicturePrompts(p) : []
        if (!prompts.length) continue
        // an outline the search did not resolve still lists its keywords: only URLs reach the page
        const urls = Array.isArray(p.image_queries)
          ? (p.image_queries as unknown[]).map(String)
          : []
        const details = imageDetailsByPage.get(p) ?? []
        const missing = missingImagesByPage.get(p) ?? []
        prompts.forEach((prompt, slot) => {
          const url = madeByPage.get(p)?.[slot]
          if (url) {
            urls.push(url)
            details.push({ url, query: prompt, generated: true })
          } else missing.push(prompt)
        })
        p.image_queries = urls
        if (details.length) imageDetailsByPage.set(p, details)
        if (missing.length) missingImagesByPage.set(p, missing)
      }

      if (!coreHook)
        coreHook =
          deckStyle?.coreHook || topic || String(pages[0]?.title ?? '').trim() || 'Presentation'
      const pageTopic = topic || deckStyle?.topic
      const total = pages.length
      if (total === 0) return fail(t('aiFailGenDeck'), 'No pages to generate (the plan is empty).')

      // Store the plan in the progress state (shared with the todolist mechanism; buildContext injects it every turn)
      // Also record styleSkill+topic for the save_style_template tool
      if (state) {
        // Pages added to the deck first make up for planned pages that failed, then for
        // the ones never planned
        const owed = (state.pageDone ?? []).filter((d) => !d).length
        state.unplannedPages =
          insertMode === 'append'
            ? Math.max((state.unplannedPages ?? 0) - Math.max(0, total - owed), unplanned)
            : unplanned
        state.plannedPages = total
        state.plannedTitles = pages.map((p) => String(p.title ?? '').trim() || 'Untitled')
        state.pageDone = new Array(total).fill(false)
        state.lastStyleSkill = styleSkill
        // Added pages leave the deck's own topic and hook as they were
        state.lastTopic = deckStyle ? (deckStyle.topic ?? '') : topic || coreHook || ''
        state.lastCoreHook = deckStyle ? (deckStyle.coreHook ?? '') : coreHook
      }

      // Presentation name: prefer the cover (page 1) title, then the user-entered topic / coreHook.
      // New drafts are saved under this name instead of "Untitled-timestamp".
      const deckName = String(pages[0]?.title ?? '').trim() || topic || coreHook

      // ── Step 2: generate page by page + land as we go (frontend shows pages one by one).
      // Cloud (chaoffice slide_generate) and local (LLM spec → pptx-engine build) both produce a
      // one-slide pptx temp file; genOne returns its marker and landing reads the bytes.
      // Land strictly in page order: nextToLand pointer; a page lands only when its marker is ready, keeping page order intact.
      const markerByIndex: (string | null)[] = new Array(total).fill(null)
      // Per-page completion flags (aligned with pages; same reference as state.pageDone, used by buildContext progress injection)
      const doneFlags: boolean[] = state?.pageDone ?? new Array(total).fill(false)
      const genFailed: number[] = [] // Page indexes (0-based) whose page generation failed
      const landFailed: number[] = [] // Page indexes (0-based) whose HTML generated but conversion/landing failed
      const degraded: number[] = [] // Page indexes (0-based) that "landed" via the plain-text fallback — must be reported, otherwise dead pages appear silently
      const deckImageFails: { page: number; url: string }[] = [] // Image download/conversion failures (page numbers are deck-global 1-based)
      const pageErrors: (string | undefined)[] = new Array(total).fill(undefined) // Last failure reason per page
      let cloudFallbackReason: string | null = null // First cloud failure that switched the run to the local pipeline
      let landedPages = 0
      let firstDone = false
      let baseOffset = 0 // Number of existing pages before generated page 0 in the deck (>0 in append mode); used to re-insert retries at their original position
      let nextToLand = 0 // Index of the next page to land (0-based)

      // Initialize per-page progress state (all pages pending)
      const pageProgressItems: PageProgressItem[] = pages.map((p) => ({
        title: String(p.title ?? '').trim() || t('aiPageN', { n: pages.indexOf(p) + 1 }),
        status: 'pending',
      }))

      // Send initial pages progress
      access.onProgress?.({
        stage: 'pages',
        label: t('aiStagePages'),
        done: 0,
        total,
        status: 'running',
        summary: t('aiStagePageRunning', { n: 1, total }),
        pages: [...pageProgressItems],
      })

      type PageGen = NonNullable<DeckAccess['generatePageLocal']>
      // Up to two attempts on one pipeline; returns the marker or the last error.
      // Retry backoff base (rate limits/overload are mostly transient; immediate retries would hit them again)
      const BACKOFF_MS = access.retryBackoffMs ?? 2000
      const tryGenerate = async (
        gen: PageGen,
        pageArgs: Parameters<PageGen>[0],
        pageIndex: number,
      ): Promise<{ marker: string | null; err: string }> => {
        let lastErr = ''
        for (let attempt = 0; attempt < 2; attempt++) {
          if (cancelled()) return { marker: null, err: lastErr }
          if (attempt > 0 && BACKOFF_MS > 0) await new Promise((r) => setTimeout(r, BACKOFF_MS))
          const res = await gen(pageArgs)
          if (res.ok && res.marker) {
            if ('imageFailures' in res && Array.isArray(res.imageFailures))
              deckImageFails.push(...res.imageFailures.map((url) => ({ page: pageIndex, url })))
            return { marker: res.marker, err: '' }
          }
          lastErr = res.error ?? t('aiErrUnknown')
        }
        return { marker: null, err: lastErr }
      }

      const genOne = async (
        p: Record<string, unknown>,
        pageIndex: number,
        onResponseStarted?: () => void,
      ) => {
        // Mark as running
        pageProgressItems[pageIndex - 1] = {
          ...pageProgressItems[pageIndex - 1]!,
          status: 'running',
        }
        access.onProgress?.({
          stage: 'pages',
          label: t('aiStagePages'),
          done: landedPages,
          total,
          status: 'running',
          summary: t('aiStagePageRunning', { n: pageIndex, total }),
          pages: [...pageProgressItems],
        })
        const images = Array.isArray(p.image_queries)
          ? (p.image_queries as unknown[])
              .map((x) => String(x))
              .filter((x) => /^(https?:\/\/|data:image\/)/.test(x))
          : []
        const briefs = Array.isArray(p.image_briefs)
          ? (p.image_briefs as unknown[]).map((x) => String(x)).filter(Boolean)
          : []
        // The template's chrome block for this page's role (cover/content/closing):
        // the exact boxes every page of the role must reuse for a consistent look
        const skeleton = templateSkeleton
          ? formatSkeletonForPrompt(templateSkeleton, skeletonRole(pageIndex - 1, total)) ||
            undefined
          : undefined
        const type = String(p.type ?? '').trim()
        const prev =
          plannedNeighbor(pages[pageIndex - 2]) ??
          (pageIndex === 1 && insertMode === 'append' ? slideAsNeighbor(slides.at(-1)) : undefined)
        const next = plannedNeighbor(pages[pageIndex])
        const pageArgs = {
          pageIndex,
          totalPages: total,
          coreHook,
          style: styleSkill,
          title: String(p.title ?? ''),
          ...(type ? { type } : {}),
          brief: String(p.brief ?? ''),
          layout: String(p.layout ?? ''),
          images,
          ...(briefs.length ? { imageBriefs: briefs } : {}),
          ...(deckAssets.length ? { assets: deckAssets } : {}),
          ...(imageDetailsByPage.has(p) ? { imageDetails: imageDetailsByPage.get(p)! } : {}),
          ...(missingImagesByPage.has(p) ? { missingImages: missingImagesByPage.get(p)! } : {}),
          ...(imageAlternatesByPage.has(p)
            ? { imageAlternates: imageAlternatesByPage.get(p)! }
            : {}),
          ...(prev ? { prev } : {}),
          ...(next ? { next } : {}),
          ...(pageContext ? { context: pageContext } : {}),
          ...(pageTopic ? { topic: pageTopic } : {}),
          canvasW,
          canvasH,
          slideSize,
          ...(skeleton ? { skeleton } : {}),
          ...(signal ? { signal } : {}),
          ...(onResponseStarted ? { onResponseStarted } : {}),
          // the first page of a new deck takes the place of the first slide
          ...(pageIndex === 1 && insertMode === 'replace' ? { draftAt: 0 } : {}),
        }
        // Cloud first when enabled; on failure fall back to the local BYOK pipeline and stay
        // there — a cloud failure is normally account-wide (free plan / exhausted credits /
        // expired key / outage), so retrying the cloud for every remaining page only wastes
        // time. Both paths return a marker for the same one-slide pptx landing contract.
        if (cloudActive && access.generatePageCloud) {
          const cloud = await tryGenerate(access.generatePageCloud, pageArgs, pageIndex)
          if (cloud.marker) {
            pageErrors[pageIndex - 1] = undefined
            return cloud.marker
          }
          if (access.generatePageLocal) {
            if (!cloudFallbackReason) {
              cloudFallbackReason = cloud.err
              // surface the downgrade where the user is looking: the switching page's item
              pageProgressItems[pageIndex - 1] = {
                ...pageProgressItems[pageIndex - 1]!,
                title: `${pageProgressItems[pageIndex - 1]!.title} · ${t('aiPageCloudToLocal')}`,
              }
            }
            cloudActive = false
          } else {
            pageErrors[pageIndex - 1] = cloud.err
            return null
          }
        }
        const local = await tryGenerate(access.generatePageLocal!, pageArgs, pageIndex)
        pageErrors[pageIndex - 1] = local.marker ? undefined : local.err
        return local.marker
      }

      // Land in page order: starting from nextToLand, land as many as possible (stop at a gap and wait for it to generate).
      const flushLanded = async () => {
        while (nextToLand < total && markerByIndex[nextToLand] !== null) {
          if (cancelled()) return
          const marker = markerByIndex[nextToLand] as string
          if (marker.length > 0) {
            const m: 'replace' | 'append' = firstDone ? 'append' : insertMode
            const r = await access.landGeneratedPages!([marker], m, deckName)
            if (r.ok) {
              if (r.fallbackReason) {
                degraded.push(nextToLand)
                pageErrors[nextToLand] = r.fallbackReason
              }
              if (r.imageFailures) deckImageFails.push(...r.imageFailures)
              if (!firstDone) baseOffset = r.appendedFrom ?? 0
              landedPages += 1
              firstDone = true
              doneFlags[nextToLand] = true
              pageProgressItems[nextToLand] = { ...pageProgressItems[nextToLand]!, status: 'done' }
              access.onProgress?.({
                stage: 'pages',
                label: t('aiStagePages'),
                done: landedPages,
                total,
                status: 'running',
                summary:
                  landedPages < total
                    ? t('aiStagePageRunning', { n: landedPages + 1, total })
                    : t('aiStageFinishing'),
                pages: [...pageProgressItems],
              })
            } else {
              landFailed.push(nextToLand)
              pageErrors[nextToLand] = t('aiErrLandFailed', { err: r.error ?? t('aiErrUnknown') })
              pageProgressItems[nextToLand] = {
                ...pageProgressItems[nextToLand]!,
                status: 'error',
                error: pageErrors[nextToLand],
              }
            }
          }
          nextToLand += 1
        }
      }

      // A page that finishes hands its place to the next one at once. The first page goes out
      // alone until the service answers it: asked together, each of the first pages would pay
      // for the prompt they share.
      let nextToGen = 0
      let landing: Promise<void> = Promise.resolve()
      let landingError: { error: unknown } | undefined
      let firstAnswered = (): void => undefined
      const firstAnswering = new Promise<void>((done) => (firstAnswered = done))
      const writePages = async () => {
        try {
          while (nextToGen < total && !cancelled()) {
            const idx = nextToGen++
            const marker = await genOne(pages[idx], idx + 1, idx === 0 ? firstAnswered : undefined)
            firstAnswered()
            if (cancelled()) return
            if (marker && marker.length > 0) {
              markerByIndex[idx] = marker
            } else {
              markerByIndex[idx] = '' // Empty-string placeholder; doesn't block subsequent landings
              genFailed.push(idx)
              pageProgressItems[idx] = {
                ...pageProgressItems[idx]!,
                status: 'error',
                error: pageErrors[idx],
              }
            }
            // Land everything that can land (frontend shows pages one by one), one landing at a
            // time; the next page does not wait for it
            landing = landing.then(flushLanded).catch((e: unknown) => {
              landingError ??= { error: e }
            })
          }
        } finally {
          firstAnswered()
        }
      }
      const writers = [writePages()]
      await firstAnswering
      for (let k = 1; k < GEN_CONCURRENCY; k++) writers.push(writePages())
      await Promise.all(writers)
      await landing
      if (landingError) throw landingError.error
      if (!cancelled()) await flushLanded() // Finalize

      // ── One retry round for failed pages, re-inserted at their original page position with
      //   insert_at (target position = existing-page offset + pages completed before this one).
      //   Landing-failed pages re-land (cheap: the one-slide pptx already exists). Pages whose
      //   generation failed get one more local attempt here when the run ended on the local
      //   pipeline (LLM calls are the user's own quota, and a JSON spec retry is cheap) — that
      //   includes pages that failed during a mid-run cloud→local switch.
      if (!cancelled()) {
        const retryIdxs = [...new Set([...(cloudActive ? [] : genFailed), ...landFailed])].sort(
          (a, b) => a - b,
        )
        for (const idx of retryIdxs) {
          if (cancelled()) break
          let marker = markerByIndex[idx]
          if (!marker && !cloudActive) marker = await genOne(pages[idx]!, idx + 1)
          if (!marker) {
            pageProgressItems[idx] = {
              ...pageProgressItems[idx]!,
              status: 'error',
              error: pageErrors[idx],
            }
            continue
          }
          const isFirstLand = !firstDone
          const r = isFirstLand
            ? await access.landGeneratedPages!([marker], insertMode, deckName)
            : await access.landGeneratedPages!(
                [marker],
                'insert_at',
                deckName,
                baseOffset + doneFlags.slice(0, idx).filter(Boolean).length,
              )
          if (r.ok) {
            if (isFirstLand) {
              baseOffset = r.appendedFrom ?? 0
              firstDone = true
            }
            landedPages += 1
            doneFlags[idx] = true
            pageErrors[idx] = r.fallbackReason
            if (r.fallbackReason) degraded.push(idx)
            if (r.imageFailures) deckImageFails.push(...r.imageFailures)
            pageProgressItems[idx] = {
              ...pageProgressItems[idx]!,
              status: 'done',
              error: undefined,
            }
            access.onProgress?.({
              stage: 'pages',
              label: t('aiStagePages'),
              done: landedPages,
              total,
              status: 'running',
              summary: t('aiStagePageRestored', { n: idx + 1 }),
              pages: [...pageProgressItems],
            })
          } else {
            pageErrors[idx] = t('aiErrReinsertFailed', { err: r.error ?? t('aiErrUnknown') })
            pageProgressItems[idx] = {
              ...pageProgressItems[idx]!,
              status: 'error',
              error: pageErrors[idx],
            }
          }
        }
      }

      // User stopped midway: keep landed pages and finish honestly (no more retries / no failed-page reporting)
      if (cancelled()) {
        access.onProgress?.({
          stage: 'done',
          total: landedPages,
          summary: t('aiSumStoppedKept', { n: landedPages }),
          outcome: 'cancelled',
        })
        return cancelResult(landedPages, total)
      }

      // ── Sidecar persistence (fail-open): write styleSkill to .styleskill.json next to the draft
      if (landedPages > 0 && access.saveSidecar && styleSkill && !deckStyle) {
        try {
          await access.saveSidecar({
            topic: topic || coreHook || '',
            styleSkill,
            ...(coreHook ? { coreHook } : {}),
            createdAt: new Date().toISOString(),
          })
        } catch {
          /* fail-open: a sidecar failure doesn't block */
        }
      }

      if (landedPages === 0) {
        access.onProgress?.({
          stage: 'done',
          total: 0,
          summary: t('aiStageAllFailed', { n: total }),
          outcome: 'failed',
        })
        return fail(
          t('aiFailGenDeck'),
          `All ${total} pages failed to generate; retry or check the AI model configuration.`,
        )
      }

      // Send completion progress event
      access.onProgress?.({
        stage: 'done',
        total: landedPages,
        summary: imageNotes.length
          ? [t('aiStageDoneSummary', { n: landedPages }), ...imageNotes].join('\n')
          : t('aiStageDoneSummary', { n: landedPages }),
      })

      const note = buildProgressNote(state)
      const progressTail = note ? `\n${note}` : ''
      // Faithfully report all unfinished pages (both HTML generation failures and conversion/landing failures; all already retried once)
      const stillFailed: number[] = []
      for (let i = 0; i < total; i++) if (!doneFlags[i]) stillFailed.push(i + 1)
      const briefErr = (s?: string) => (s ? (s.length > 80 ? `${s.slice(0, 80)}…` : s) : '')
      const cloudNote = cloudFallbackReason
        ? ` Cloud page generation was unavailable (${briefErr(cloudFallbackReason)}); the deck was generated locally with your configured AI model instead.`
        : ''
      const imageNotesTail = imageNotes.length ? `\n${imageNotes.join('\n')}` : ''
      const writerNote = !useCloud
        ? resolvedDeckSource.source === 'svg' && deckAssets.length
          ? ' Vector-imagery mode and the attached brand assets routed page generation to the local writer — the cloud writer cannot emit inline SVG or place asset handles; imagery is drawn as editable vector elements and assets are placed as independent picture elements.'
          : resolvedDeckSource.source === 'svg'
            ? ' Vector-imagery mode routed page generation to the local writer — the cloud writer cannot emit inline SVG; imagery is drawn as editable vector elements.'
            : deckAssets.length
              ? ' The attached brand assets routed page generation to the local writer (only the local writer can place asset handles); each asset lands as an independent, editable picture element.'
              : ''
        : ''
      const okMsg =
        `Self-driven generation produced ${landedPages}/${total} pages (${useCloud ? 'cloud HTML' : 'local spec'} written page by page, displayed as generated; failed pages were auto-retried).` +
        writerNote +
        imageNotesTail +
        cloudNote
      const failDetail = stillFailed
        .map((n) => `page ${n}${pageErrors[n - 1] ? ` (${briefErr(pageErrors[n - 1])})` : ''}`)
        .join(', ')
      const failMsg = stillFailed.length
        ? ` ⚠️ ${failDetail} could not be generated (these pages are missing from the deck; later pages shifted forward). To fill them in, call generate_deck again with briefs for just those pages and insert_mode:"append", and tell the user the page is at the end.`
        : `${access.layoutCheckFollows?.() ? " Each page's layout is checked and corrected automatically once this turn ends, so the pages need no page-by-page review from you." : ''} ${AFTER_GENERATION_EDITS}`
      // Pages that went through the plain-text fallback: the page exists in the deck but all design is lost; the model must be told explicitly to redo it in place, not silently treat it as success
      const degradedMsg = degraded.length
        ? ` ⚠️ ${[...degraded]
            .sort((a, b) => a - b)
            .map(
              (i) =>
                `page ${i + 1} (canvas slideIndex=${baseOffset + doneFlags.slice(0, i).filter(Boolean).length})`,
            )
            .join(
              ', ',
            )} degraded to a plain-text fallback page after conversion failure (all layout and styling lost): immediately redo these pages in place with regenerate_slide following the original brief, then reply to the user.`
        : ''
      return {
        output:
          okMsg +
          failMsg +
          degradedMsg +
          cloudNote +
          planShortfall +
          imageFailNote(deckImageFails) +
          progressTail +
          (() => {
            // Deck-level consistency audit (item 13): deterministic cross-page
            // checks; the model sees and can fix drift in a follow-up apply_ops
            const findings = auditDeckConsistency(access.getSlides())
            return findings.length ? `\n\nDeck consistency check:\n- ${findings.join('\n- ')}` : ''
          })(),
        mutated: true,
        summary: t('aiSumDeckGenerated', { done: landedPages, total }),
      }
    }

    case 'add_slide': {
      const src = Number(call.input.sourceIndex)
      if (!slides[src])
        return fail(t('aiFailNewSlide'), `sourceIndex out of range (0-${slides.length - 1})`)
      const r = await window.slidesApi.addSlide({
        sourceIndex: src,
        clearText: call.input.clearText !== false,
        fitWidthPx: access.fitWidthPx,
      })
      if (!r) return fail(t('aiFailNewSlide'), 'Creation failed')
      access.applyDeck(r.slides, r.index)
      return {
        output: `Created page ${r.index + 1} (${r.slides.length} pages total). ✅ Use slideIndex=${r.index} when filling content into this new page (not 1, unless it happens to be 1). To add another page after it, use sourceIndex=${r.slides.length - 1} (current last page) so it appends at the end.`,
        mutated: true,
        summary: t('aiSumNewSlide', { n: r.index + 1 }),
      }
    }

    case 'add_text_box':
    case 'add_shape': {
      const idx = slideIndexOf(call.input)
      if (!slides[idx])
        return fail(t('aiFailNewElement'), `slideIndex out of range (0-${slides.length - 1})`)
      const scratchBlock = blockScratchBuild(call.name, slides, state)
      if (scratchBlock) return scratchBlock
      const isShape = call.name === 'add_shape'
      const paragraphs = toEditParagraphs(call.input.paragraphs)
      if (!isShape && !paragraphs)
        return fail(t('aiFailNewTextbox'), 'paragraphs must be a non-empty array')
      const kind = isShape ? String(call.input.kind) : 'textbox'
      if (isShape && !/^[a-zA-Z][a-zA-Z0-9]*$/.test(kind)) {
        return fail(t('aiFailNewShape'), `Invalid shape name: ${kind}`)
      }
      const r = await window.slidesApi.addElement({
        slideIndex: idx,
        kind,
        xPx: Number(call.input.x),
        yPx: Number(call.input.y),
        wPx: Number(call.input.w),
        hPx: Number(call.input.h),
        fitWidthPx: access.fitWidthPx,
        ...(paragraphs ? { paragraphs } : {}),
        ...(isShape && call.input.fillColor ? { fillColor: String(call.input.fillColor) } : {}),
      })
      if (!r) return fail(t('aiFailNewElement'), 'Insertion failed')
      access.applySlide(idx, r.slide)
      return {
        output: `Created a new ${isShape ? 'shape' : 'text box'} on page ${idx + 1}, element id=${r.sourceId}.`,
        mutated: true,
        summary: isShape
          ? t('aiSumNewShape', { n: idx + 1 })
          : t('aiSumNewTextbox', { n: idx + 1 }),
      }
    }

    case 'add_chart': {
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide) return fail(t('aiFailChart'), `slideIndex out of range (0-${slides.length - 1})`)
      const categories = Array.isArray(call.input.categories)
        ? call.input.categories.map(String)
        : []
      const seriesRaw = Array.isArray(call.input.series) ? call.input.series : []
      const series = seriesRaw
        .map((s) => ({
          name: String((s as { name?: unknown }).name ?? ''),
          values: Array.isArray((s as { values?: unknown }).values)
            ? ((s as { values: unknown[] }).values.map(Number) as number[])
            : [],
        }))
        .filter((s) => s.values.length > 0)
      if (categories.length === 0 || series.length === 0) {
        return fail(t('aiFailChart'), 'Neither categories nor series may be empty')
      }
      const gateErr = dataSourceGateError(call, state)
      if (gateErr) return fail(t('aiFailChart'), gateErr)
      const defW = Math.round(slide.widthPx * 0.62)
      const defH = Math.round(slide.heightPx * 0.62)
      const w = Number(call.input.w) || defW
      const h = Number(call.input.h) || defH
      const r = await window.slidesApi.addChart({
        slideIndex: idx,
        kind: String(call.input.kind) as
          'bar' | 'barStacked' | 'line' | 'area' | 'pie' | 'doughnut',
        ...(call.input.title ? { title: String(call.input.title) } : {}),
        categories,
        series,
        xPx:
          Number.isFinite(Number(call.input.x)) && call.input.x != null
            ? Number(call.input.x)
            : Math.round((slide.widthPx - w) / 2),
        yPx:
          Number.isFinite(Number(call.input.y)) && call.input.y != null
            ? Number(call.input.y)
            : Math.round((slide.heightPx - h) / 2),
        wPx: w,
        hPx: h,
        fitWidthPx: access.fitWidthPx,
      })
      if (!r) return fail(t('aiFailChart'), 'Insertion failed (check kind and data)')
      access.applySlide(idx, r.slide)
      const sampleNote = call.input.dataSource === 'sample' ? SAMPLE_DATA_NOTE : ''
      return {
        output: `Inserted a ${String(call.input.kind)} chart on page ${idx + 1}, element id=${r.sourceId}.${sampleNote}`,
        mutated: true,
        summary: t('aiSumChart', { n: idx + 1 }),
      }
    }

    case 'add_echart': {
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide) return fail(t('aiFailChart'), `slideIndex out of range (0-${slides.length - 1})`)
      const gateErr = dataSourceGateError(call, state)
      if (gateErr) return fail(t('aiFailChart'), gateErr)
      const option = call.input.option
      if (!option || typeof option !== 'object') {
        return fail(t('aiFailChart'), 'add_echart needs an "option" object (ECharts option format)')
      }
      const { runOptionCode } = await import('@chaoffice/chart-kit/sandbox')
      const { stringifyOption } = await import('@chaoffice/chart-kit/serialize')
      const { renderOptionSnapshot } = await import('@chaoffice/chart-kit/snapshot')
      // 对象 option 经同一段执行模型:源码化→沙箱→复活(函数标记统一)
      const json = JSON.stringify(option, (_k, v) =>
        typeof v === 'function' ? { __chartkit_fn__: String(v) } : v,
      )
      const revived = await runOptionCode(`option = JSON.parse(${JSON.stringify(json)});`)
      if (!revived.ok) return fail(t('aiFailChart'), revived.error ?? 'sandbox failed')
      const w = Number(call.input.w) || Math.round(slide.widthPx * 0.62)
      const h = Number(call.input.h) || Math.round(slide.heightPx * 0.62)
      const png = await renderOptionSnapshot(revived.option, { width: w, height: h })
      const m = /^data:[^;]+;base64,(.*)$/s.exec(png)
      if (!m) return fail(t('aiFailChart'), 'snapshot failed')
      const defX = Math.round((slide.widthPx - w) / 2)
      const defY = Math.round((slide.heightPx - h) / 2)
      const r = await window.slidesApi.addEchart({
        slideIndex: idx,
        fitWidthPx: access.fitWidthPx,
        xPx:
          Number.isFinite(Number(call.input.x)) && call.input.x != null
            ? Number(call.input.x)
            : defX,
        yPx:
          Number.isFinite(Number(call.input.y)) && call.input.y != null
            ? Number(call.input.y)
            : defY,
        wPx: w,
        hPx: h,
        base64: m[1],
        optionJson: stringifyOption(revived.option),
        groupId: String(call.input.groupId),
        ...(call.input.title ? { title: String(call.input.title) } : {}),
      })
      if (!r || !('slide' in r) || !r.slide) return fail(t('aiFailChart'), 'Insertion failed')
      access.applySlide(idx, r.slide)
      const sampleNote = call.input.dataSource === 'sample' ? SAMPLE_DATA_NOTE : ''
      return {
        output: `Inserted an ECharts ${String(call.input.groupId)} chart on page ${idx + 1}, element id=${r.sourceId}.${sampleNote}`,
        mutated: true,
        summary: t('aiSumChart', { n: idx + 1 }),
      }
    }

    case 'add_smartart': {
      const scratchBlockSA = blockScratchBuild(call.name, slides, state)
      if (scratchBlockSA) return scratchBlockSA
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide)
        return fail(t('aiFailSmartart'), `slideIndex out of range (0-${slides.length - 1})`)
      const items = Array.isArray(call.input.items)
        ? call.input.items.map(String).filter(Boolean)
        : []
      if (items.length < 2) return fail(t('aiFailSmartart'), 'items requires at least 2 entries')
      const defW = Math.round(slide.widthPx * 0.7)
      const defH = Math.round(slide.heightPx * 0.5)
      const w = Number(call.input.w) || defW
      const h = Number(call.input.h) || defH
      const r = await window.slidesApi.addSmartArt({
        slideIndex: idx,
        layout: String(call.input.layout) as AddSmartArtOp['layout'],
        items,
        xPx:
          Number.isFinite(Number(call.input.x)) && call.input.x != null
            ? Number(call.input.x)
            : Math.round((slide.widthPx - w) / 2),
        yPx:
          Number.isFinite(Number(call.input.y)) && call.input.y != null
            ? Number(call.input.y)
            : Math.round((slide.heightPx - h) / 2),
        wPx: w,
        hPx: h,
        fitWidthPx: access.fitWidthPx,
      })
      if (!r) return fail(t('aiFailSmartart'), 'Insertion failed (check layout)')
      access.applySlide(idx, r.slide)
      return {
        output: `Inserted a ${String(call.input.layout)} diagram (${items.length} nodes) on page ${idx + 1}, element id=${r.sourceId}.`,
        mutated: true,
        summary: t('aiSumSmartart', { n: idx + 1 }),
      }
    }

    case 'add_table': {
      const idx = slideIndexOf(call.input)
      const slide = slides[idx]
      if (!slide) return fail(t('aiFailTable'), `slideIndex out of range (0-${slides.length - 1})`)
      const rows = Number(call.input.rows)
      const cols = Number(call.input.cols)
      if (
        !Number.isInteger(rows) ||
        !Number.isInteger(cols) ||
        rows < 1 ||
        cols < 1 ||
        rows > 30 ||
        cols > 12
      ) {
        return fail(t('aiFailTable'), 'Invalid rows (1-30) / cols (1-12)')
      }
      const defW = Math.round(slide.widthPx * 0.7)
      const defH = Math.round(Math.min(slide.heightPx * 0.6, rows * 40 + 20))
      const w = Number(call.input.w) || defW
      const h = Number(call.input.h) || defH
      const r = await window.slidesApi.addTable({
        slideIndex: idx,
        rows,
        cols,
        xPx:
          Number.isFinite(Number(call.input.x)) && call.input.x != null
            ? Number(call.input.x)
            : Math.round((slide.widthPx - w) / 2),
        yPx:
          Number.isFinite(Number(call.input.y)) && call.input.y != null
            ? Number(call.input.y)
            : Math.round((slide.heightPx - h) / 2),
        wPx: w,
        hPx: h,
        fitWidthPx: access.fitWidthPx,
      })
      if (!r) return fail(t('aiFailTable'), 'Insertion failed')
      let updated = r.slide
      // Fill cells one by one (cells optional; out-of-range parts ignored)
      const cells = Array.isArray(call.input.cells) ? (call.input.cells as unknown[][]) : []
      let filled = 0
      for (let ri = 0; ri < Math.min(cells.length, rows); ri++) {
        const rowCells = Array.isArray(cells[ri]) ? cells[ri]! : []
        for (let ci = 0; ci < Math.min(rowCells.length, cols); ci++) {
          const text = String(rowCells[ci] ?? '')
          if (!text) continue
          const u = await window.slidesApi.editTableCell({
            slideIndex: idx,
            sourceId: r.sourceId,
            row: ri,
            col: ci,
            paragraphs: [{ runs: [{ text }] }],
          })
          if (u) {
            updated = u
            filled++
          }
        }
      }
      access.applySlide(idx, updated)
      return {
        output: `Inserted a ${rows}×${cols} table on page ${idx + 1}, element id=${r.sourceId}${filled ? `, filled ${filled} cell(s) with text` : ''}.`,
        mutated: true,
        summary: t('aiSumTable', { n: idx + 1 }),
      }
    }

    case 'edit_table_cell': {
      const idx = slideIndexOf(call.input)
      const sourceId = String(call.input.sourceId ?? '')
      if (!slides[idx])
        return fail(t('aiFailEditTable'), `slideIndex out of range (0-${slides.length - 1})`)
      const paragraphs = toEditParagraphs(call.input.paragraphs)
      if (!paragraphs) return fail(t('aiFailEditTable'), 'paragraphs must be a non-empty array')
      const row = Number(call.input.row)
      const col = Number(call.input.col)
      const updated = await window.slidesApi.editTableCell({
        slideIndex: idx,
        sourceId,
        row,
        col,
        paragraphs,
      })
      if (!updated)
        return fail(
          t('aiFailEditTable'),
          `Table ${sourceId} not found or cell (${row},${col}) out of range`,
        )
      access.applySlide(idx, updated)
      return {
        output: `Replaced the text of cell (${row},${col}) in table ${sourceId} on page ${idx + 1}.`,
        mutated: true,
        summary: t('aiSumTableCell', { n: idx + 1 }),
      }
    }

    case 'edit_table_structure': {
      const idx = slideIndexOf(call.input)
      const sourceId = String(call.input.sourceId ?? '')
      if (!slides[idx])
        return fail(t('aiFailTableStructure'), `slideIndex out of range (0-${slides.length - 1})`)
      const kind = String(call.input.kind) as
        'insert-row' | 'delete-row' | 'insert-col' | 'delete-col'
      if (!['insert-row', 'delete-row', 'insert-col', 'delete-col'].includes(kind)) {
        return fail(t('aiFailTableStructure'), 'Invalid kind')
      }
      const r = await window.slidesApi.tableStructure({
        slideIndex: idx,
        sourceId,
        kind,
        index: Number(call.input.index),
        ...(call.input.before ? { before: true } : {}),
      })
      if (!r)
        return fail(
          t('aiFailTableStructure'),
          `Operation failed (table ${sourceId} does not exist, index out of range, or the last row/column cannot be deleted)`,
        )
      access.applySlide(idx, r.slide)
      return {
        output: `Applied ${kind} (index=${Number(call.input.index)}) to table ${sourceId} on page ${idx + 1}. The table id may have been updated to ${r.sourceId}.`,
        mutated: true,
        summary: t('aiSumTableStructure', {
          n: idx + 1,
          op: t(
            kind.startsWith('insert')
              ? kind.endsWith('row')
                ? 'aiOpInsertRow'
                : 'aiOpInsertCol'
              : kind.endsWith('row')
                ? 'aiOpDeleteRow'
                : 'aiOpDeleteCol',
          ),
        }),
      }
    }

    case 'edit_table_style': {
      const idx = slideIndexOf(call.input)
      const sourceId = String(call.input.sourceId ?? '')
      if (!slides[idx])
        return fail(t('aiFailTableStyle'), `slideIndex out of range (0-${slides.length - 1})`)
      const op: import('../../shared/ipc').EditTableStyleOp = { slideIndex: idx, sourceId }
      if (call.input.styleName != null) op.styleName = String(call.input.styleName)
      if (call.input.firstRow != null) op.firstRow = Boolean(call.input.firstRow)
      if (call.input.bandRow != null) op.bandRow = Boolean(call.input.bandRow)
      if (call.input.shadingColor != null) op.shadingColor = String(call.input.shadingColor)
      if (call.input.borderColor != null) op.borderColor = String(call.input.borderColor)
      if (call.input.borderWidthPt != null) op.borderWidthPt = Number(call.input.borderWidthPt)
      if (call.input.borderPreset != null)
        op.borderPreset = String(call.input.borderPreset) as 'all' | 'none'
      const updated = await window.slidesApi.editTableStyle(op)
      if (!updated)
        return fail(
          t('aiFailTableStyle'),
          `Operation failed (table ${sourceId} does not exist or is not of type table)`,
        )
      access.applySlide(idx, updated.slide)
      return {
        output: `Updated the style of table ${sourceId} on page ${idx + 1}.`,
        mutated: true,
        summary: t('aiSumTableStyle', { n: idx + 1 }),
      }
    }

    case 'edit_chart': {
      const idx = slideIndexOf(call.input)
      const sourceId = String(call.input.sourceId ?? '')
      if (!slides[idx])
        return fail(t('aiFailChartEdit'), `slideIndex out of range (0-${slides.length - 1})`)
      // a chart inside a group is edited where it is: the op names its top-level group
      const member = chartInGroup(slides[idx], sourceId)
      const op: import('../../shared/ipc').EditChartOp = member
        ? { slideIndex: idx, ...member }
        : { slideIndex: idx, sourceId }
      if (call.input.kind != null)
        op.kind = String(call.input.kind) as import('../../shared/ipc').EditChartOp['kind']
      if (Array.isArray(call.input.categories))
        op.categories = (call.input.categories as unknown[]).map(String)
      if (Array.isArray(call.input.series)) {
        const gateErr = dataSourceGateError(call, state)
        if (gateErr) return fail(t('aiFailChartEdit'), gateErr)
        op.series = (call.input.series as Array<{ name: unknown; values: unknown[] }>).map((s) => ({
          name: String(s.name ?? ''),
          values: (Array.isArray(s.values) ? s.values : []).map(Number),
        }))
      }
      if (call.input.colorScheme != null) op.colorScheme = String(call.input.colorScheme)
      if (call.input.title != null) op.title = String(call.input.title)
      if (call.input.legendPos != null)
        op.legendPos = String(
          call.input.legendPos,
        ) as import('../../shared/ipc').EditChartOp['legendPos']
      if (typeof call.input.dataLabels === 'boolean') op.dataLabels = call.input.dataLabels
      if (typeof call.input.gridlines === 'boolean') op.gridlines = call.input.gridlines
      if (call.input.switchRowCol === true) op.switchRowCol = true
      const updated = await window.slidesApi.editChart(op)
      if (!updated)
        return fail(
          t('aiFailChartEdit'),
          `Operation failed (element ${sourceId} does not exist or is not a chart)`,
        )
      access.applySlide(idx, updated.slide)
      const sampleNote = op.series && call.input.dataSource === 'sample' ? SAMPLE_DATA_NOTE : ''
      return {
        output: `Updated chart ${sourceId} on page ${idx + 1}.${sampleNote}`,
        mutated: true,
        summary: t('aiSumChartEdit', { n: idx + 1 }),
      }
    }

    case 'apply_ops': {
      const opsIn = Array.isArray(call.input.ops) ? (call.input.ops as unknown[]) : null
      if (!opsIn || opsIn.length === 0)
        return fail(t('aiFailApplyOps'), 'ops must be a non-empty array')
      const pre = preflightOps(opsIn, slides, state)
      if (!('ops' in pre)) return pre
      const r = await window.slidesApi.applyTxn?.({
        ops: pre.ops,
        ...(call.input.dry_run === true ? { dryRun: true } : {}),
        ...(call.input.isolation === 'per_op' ? { isolation: 'per_op' as const } : {}),
      })
      if (!r) return fail(t('aiFailApplyOps'), 'The transaction could not be executed')
      const failLines = (r.failures ?? []).map((f) => `- ops[${f.index}]: ${f.error}`).join('\n')
      if (r.dryRun) {
        const planStr = (r.plan ?? []).join('\n')
        return {
          output:
            `Dry run — the deck was NOT modified.\n` +
            (planStr ? `Valid plan:\n${planStr}\n` : '') +
            (failLines ? `Rejected ops:\n${failLines}\n` : 'All ops validated.\n') +
            `Resend with dry_run omitted to apply.`,
          mutated: false,
          summary: t('aiSumApplyOpsDryRun'),
        }
      }
      if (!r.applied) {
        return fail(
          t('aiFailApplyOps'),
          `Nothing was applied${call.input.isolation === 'per_op' ? '' : ' (atomic)'}:\n${failLines || 'unknown failure'}`,
        )
      }
      // Ops can delete slides — clamp the current index into the rebuilt deck
      // (page deletion may leave the current index past the end)
      access.applyDeck(r.slides!, Math.max(0, Math.min(access.getCurrent(), r.slides!.length - 1)))
      const created = (r.records ?? []).flatMap((rec) => rec.created ?? [])
      const doneStr = (r.records ?? [])
        .map((rec) => `${rec.op}${rec.target ? ` @${rec.target}` : ''}`)
        .join(', ')
      const notes = (r.records ?? [])
        .filter((rec) => rec.note)
        .map((rec) => `${rec.target ?? rec.op}: ${rec.note}`)
      return {
        output:
          `Applied ${r.records?.length ?? 0} op(s): ${doneStr}.` +
          (created.length ? ` New element ids: ${created.join(', ')}.` : '') +
          (notes.length ? `\nNote:\n${notes.join('\n')}` : '') +
          (failLines ? `\nSkipped (per_op):\n${failLines}` : '') +
          (pre.sampleData ? SAMPLE_DATA_NOTE : '') +
          auditTouchedPages(r.records, r.slides!),
        mutated: true,
        summary: applyOpsSummary(pre.ops, r.records?.length ?? 0),
      }
    }

    case 'load_guide': {
      const raw = Array.isArray(call.input.groups) ? call.input.groups.map(String) : []
      if (raw.length === 0) return fail(t('aiFailLoadGuide'), 'groups must be a non-empty array')
      const unknown = raw.filter((g) => !opGuide(g))
      if (unknown.length > 0) {
        return fail(
          t('aiFailLoadGuide'),
          `Unknown guide group(s): ${unknown.join(', ')}. Available: ${OP_GROUPS.join(', ')}.`,
        )
      }
      const groups = [...new Set(raw)]
      return {
        output: groups.map((g) => opGuide(g)!).join('\n\n---\n\n'),
        mutated: false,
        summary: t('aiSumLoadGuide', { names: groups.join(', ') }),
      }
    }

    case 'save_style_template': {
      const name = String(call.input.name ?? '').trim()
      if (!name) return fail(t('aiFailSaveTemplate'), 'name must not be empty')
      if (!access.saveStyleTemplate)
        return fail(
          t('aiFailSaveTemplate'),
          'The current environment does not support template saving',
        )
      const current = await deckStyleOf(access, state)
      const styleSkillToSave = current?.styleSkill ?? ''
      const topicToSave = current?.topic ?? ''
      if (!styleSkillToSave)
        return fail(
          t('aiFailSaveTemplate'),
          'The current deck has no Style Skill to save (generate a presentation with generate_deck first)',
        )
      const r = await access.saveStyleTemplate(name, {
        topic: topicToSave,
        styleSkill: styleSkillToSave,
        createdAt: new Date().toISOString(),
      })
      if (!r.ok) return fail(t('aiFailSaveTemplate'), r.error ?? 'Save failed')
      return {
        output: `Saved the style "${name}" as a template; next time pass style_template:"${name}" to reuse it directly.`,
        mutated: false,
        summary: t('aiSumSaveTemplate', { name }),
      }
    }

    case 'list_style_templates': {
      if (!access.listStyleTemplates)
        return fail(
          t('aiFailListTemplates'),
          'The current environment does not support template listing',
        )
      const templates = await access.listStyleTemplates()
      if (templates.length === 0) {
        return {
          output:
            'No saved style templates yet. After generating a deck, call save_style_template(name) to save the current style.',
          mutated: false,
          summary: t('aiSumTemplatesEmpty'),
        }
      }
      const lines = templates.map(
        (t) => `- ${t.name} (topic: ${t.topic || 'unknown'}, saved ${t.createdAt.slice(0, 10)})`,
      )
      return {
        output: `Saved style templates (${templates.length}):\n${lines.join('\n')}\n\nPass style_template:"<template name>" to generate_deck to reuse that style directly.`,
        mutated: false,
        summary: t('aiSumListTemplates', { count: templates.length }),
      }
    }

<<<<<<< HEAD
    case 'read_comments': {
      const idx = slideIndexOf(call.input)
      if (idx < 0 || idx >= slides.length)
        return fail(t('aiFailReadComments'), `slideIndex out of range (0-${slides.length - 1})`)
      if (!access.getComments)
        return fail(t('aiFailReadComments'), 'comments are not available here')
      const comments = await access.getComments(idx)
      if (comments.length === 0) {
        return {
          output: `Slide ${idx + 1} has no comments.`,
          mutated: false,
          summary: t('aiSumReadComments', { n: idx + 1 }),
        }
      }
      const lines = comments.map(
        (c) => `- [${c.dt.slice(0, 16).replace('T', ' ')}] ${c.author}: ${c.text}`,
      )
      return {
        output: `Comments on slide ${idx + 1} (${comments.length}):\n${lines.join('\n')}`,
        mutated: false,
        summary: t('aiSumReadComments', { n: idx + 1 }),
      }
    }

    case 'add_comment': {
      const idx = slideIndexOf(call.input)
      if (idx < 0 || idx >= slides.length)
        return fail(t('aiFailAddComment'), `slideIndex out of range (0-${slides.length - 1})`)
      const text = String(call.input.text ?? '').trim()
      if (!text) return fail(t('aiFailAddComment'), 'text must not be empty')
      if (!access.addComment) return fail(t('aiFailAddComment'), 'comments are not available here')
      const result = await access.addComment(idx, text)
      if (!result) return fail(t('aiFailAddComment'), 'failed to add comment')
      return {
        output: `Added comment to slide ${idx + 1}.`,
        mutated: true,
        summary: t('aiSumAddComment', { n: idx + 1 }),
=======
    case 'create_document': {
      const failKey = t('aiFailCreateDocument')
      const type = call.input.type === undefined ? 'docx' : call.input.type
      if (!isCreateDocumentType(type))
        return fail(failKey, `type must be one of ${CREATE_DOCUMENT_TYPES.join('/')}`)
      const title = String(call.input.title ?? '').trim()
      if (!title) return fail(failKey, 'title must not be empty')
      const content = String(call.input.content ?? '')
      if (!content.trim()) return fail(failKey, 'content must not be empty')
      if (type !== 'md') {
        const echo = contentEchoError(content)
        if (echo) return fail(failKey, echo)
      }
      if (!access.createDocument)
        return fail(failKey, 'The current environment does not support creating documents')
      const r = await access.createDocument({ type, title, content })
      if (!r.ok) return fail(failKey, r.error ?? 'creating the document failed')
      const name = `${title}.${type}`
      return {
        output: r.path
          ? `Created the new document at ${r.path} and opened it in a new tab.`
          : `Created the new document "${name}" in a new tab; it saves itself into the default folder.`,
        mutated: false,
        summary: t('aiSumCreatedDocument', { name }),
>>>>>>> b3344adee (Sync snapshot (2026-12-17) (#3256))
      }
    }

    default:
      return fail(call.name, `Unknown tool: ${call.name}`)
  }
}

/** Tool-protocol output pasted as document content is a model slip, not a document. */
function contentEchoError(content: string): string | null {
  if (/<\/?tool_response>/i.test(content)) {
    return 'content contains a literal <tool_response> tag — that is tool-protocol output, not document content; retry with the actual document content'
  }
  if (/"index"\s*:\s*\d+\s*,\s*"type"\s*:\s*"/.test(content)) {
    return 'content contains a raw JSON dump, not document content; retry with simple HTML (e.g. <p>…</p>)'
  }
  return null
}

/**
 * The text of one ask_clarification option. Some models send options as objects
 * ({label}, {text}, {value}…) despite the string schema; String(o) would show "[object Object]".
 */
export function clarifyOptionText(o: unknown): string {
  if (typeof o === 'string') return o.trim()
  if (o && typeof o === 'object') {
    const rec = o as Record<string, unknown>
    for (const key of ['label', 'text', 'value', 'title', 'name']) {
      const v = rec[key]
      if (typeof v === 'string' && v.trim()) return v.trim()
      if (typeof v === 'number') return String(v)
    }
    // Unknown keys ({key, desc}…): the longest string value is the readable one.
    let best = ''
    for (const v of Object.values(rec)) {
      if (typeof v === 'string' && v.trim().length > best.length) best = v.trim()
    }
    return best
  }
  return o == null ? '' : String(o).trim()
}
