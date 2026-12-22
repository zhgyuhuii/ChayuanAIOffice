import {
  captureMarkdownSource,
  roundTripMarkdownEnabled,
  serializeMarkdown,
  type MarkdownSourceSnapshot,
} from './markdown/roundtripSerializer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import bootLogo from './assets/boot-logo.png'
import {
  ImageViewer,
  aiPanelInitiallyOpen,
  useAutoSavePref,
  useAiSidebarEnabled,
  IS_MAC_PLATFORM,
  isCommandKey,
} from '@chaoffice/ui'
import {
  pollUntilReady,
  runHeadlessRendererExport,
} from '@chaoffice/electron-utils/headless-export'
import { EditorContent, useEditor } from '@tiptap/react'
import { FindPanel, type FindFocusRequest, type FindPanelStrings, type FindTarget } from '@chaoffice/ui'
import { viewError, viewFlow, type ViewRequest } from '@chaoffice/ui/view-control'
import type { Editor } from '@tiptap/core'
import { countWords } from '../../../docs/src/renderer/word-count'
import { TextSelection } from '@tiptap/pm/state'
import { exportImages } from './export/imageExport'
import { decodeImageDataUrl, toDocxImage } from './export/exportImage'
import type { StringKey } from './i18n/locale'
import { t as translate, useI18n } from './i18n/locale'
import {
  buildFrontmatterRaw,
  frontmatterInner,
  isRawSourcePath,
  parseDocText,
  rawSourceEnvelope,
  rawSourceFileText,
  stripLegacyFencedDivs,
  type DocEnvelope,
} from './markdown/docText'
import { buildSourceMap, spliceMarkdown, type SourceMap } from './markdown/sourceSplice'
import { PlainTextEditor, type PlainTextEditorHandle } from './source/PlainTextEditor'
import { buildExtensions } from './editor/extensions'
import { tiptapFindTarget } from './editor/findTarget'
import { collectOutline, type OutlineItem } from './editor/outline'
import { buildSlashItems } from './editor/slashCommand'
import type { SlashController, SlashMenuState } from './editor/slashCommand'
import { linkFragmentPosition } from './editor/linkFollow'
import { wikiTargetOf } from './editor/wikilink'
import type { WikiSuggestController, WikiSuggestState } from './editor/wikiSuggest'
import { invalidateWikiHeads } from './editor/wikiSuggest'
import { dirOf, setImageBaseDir, VIEW_IMAGE_EVENT } from './editor/localImage'
import { Ribbon } from './components/Ribbon'
import { deriveAutoFileName } from './auto-file-name'
import { modelSaveAsName, proposedSaveName } from './file-naming'
import {
  isUserMarkdownTheme,
  type MarkdownTheme,
  type UserMarkdownThemeInfo,
} from '../shared/markdown-theme'
import { applyMarkdownTheme } from './user-theme'
import { pageSizeInches, pageViewWidthPx, type MarkdownPageSize } from '../shared/markdown-page'
import { ImageHostDialog } from './components/ImageHostDialog'
import { RedactMenu } from './components/RedactMenu'
import { OutlinePane } from './components/OutlinePane'
import { SlashMenu, type SlashMenuHandle } from './components/SlashMenu'
import { WikiSuggestMenu, type WikiSuggestMenuHandle } from './components/WikiSuggestMenu'
import { BacklinksPane } from './components/BacklinksPane'
import { TagsPane } from './components/TagsPane'
import { GraphView } from './components/GraphView'
import { ToastHost } from './components/toast'
import { showToast } from './components/toast-bus'
import { TableMenu } from './components/TableMenu'
import { FrontmatterPanel } from './components/FrontmatterPanel'
import { AiAskPopover } from './components/AiAskPopover'
import { AiPanel, type AiPreset, type MarkdownAiDeps } from './ai/AiPanel'
import { DockShell, isMacStandaloneWindow } from '@chaoffice/ui'
import { EDIT_QUEUE_MAX, selectionForAnchor, type EditQueueItem } from './ai/edit-queue'
import { addQueueAnchor, clearQueueAnchors, removeQueueAnchors } from './editor/aiQueueAnchors'
import { DOCX_MAX_IMAGE_PX, exportDocxBytes } from './export/docxExport'
import { buildPrintHtml } from './export/printHtml'
import { diagramSvgToPng, renderDiagram } from './editor/diagrams'
import type { DiagramLanguage } from './editor/diagrams'
import type { ExportFormat, SaveMode } from '../shared/ipc'
import { uiOp } from './editor/ops'

type LoadStatus = 'loading' | 'ready' | 'error'
type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

const MIN_ZOOM = 50
const MAX_ZOOM = 200
const ZOOM_STEP = 10
const LINK_UNFOLLOWED_KEY = {
  unsaved: 'linkNeedsSave',
  fragment: 'linkFragmentMissing',
  missing: 'wikiLinkUnresolved',
  refused: 'linkNotOpened',
} as const

const EMPTY_ENVELOPE: DocEnvelope = {
  frontmatter: '',
  body: '',
  eol: '\n',
  trailingNewline: true,
  bom: false,
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

function imageSourcesFromEditor(editor: Editor): string[] {
  const sources: string[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'image' && typeof node.attrs.src === 'string') {
      sources.push(node.attrs.src)
    }
  })
  return sources
}

function applyImageRewrites(
  editor: Editor,
  rewrites: ReadonlyArray<{ from: string; to: string }>,
): void {
  const bySource = new Map(rewrites.map(({ from, to }) => [from, to]))
  if (bySource.size === 0) return
  let transaction = editor.state.tr
  let changed = false
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'image') return
    const replacement = bySource.get(String(node.attrs.src ?? ''))
    if (!replacement || replacement === node.attrs.src) return
    transaction = transaction.setNodeMarkup(pos, undefined, { ...node.attrs, src: replacement })
    changed = true
  })
  if (!changed) return
  transaction.setMeta('addToHistory', false).setMeta('uiOnly', true)
  editor.view.dispatch(transaction)
}

/** Measure a document image via the DOM (the editor already displays it) */
export { deriveAutoFileName } from './auto-file-name'

export default function App() {
  const { t } = useI18n()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [filePath, setFilePath] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const exportingImagesRef = useRef(false)
  const [imageExportStatus, setImageExportStatus] = useState<{
    key: StringKey
    params?: Record<string, string | number>
  } | null>(null)
  const [slashState, setSlashState] = useState<SlashMenuState | null>(null)
  const [wikiSuggestState, setWikiSuggestState] = useState<WikiSuggestState | null>(null)
  const [fmOpen, setFmOpen] = useState(false)
  // status-bar text statistics: Word's CJK counting rule (asian chars count
  // one by one, non-asian words by whitespace) shared with the docs status bar
  const [docStats, setDocStats] = useState<{ words: number; chars: number } | null>(null)
  const statsOf = (text: string) => ({
    words: countWords(text),
    chars: Array.from(text).length,
  })
  const [fmText, setFmText] = useState('')
  // Persisted so a closed AI panel stays closed on next launch (docs/slides parity)
  // panel=0 (docked boot, P1 契约): the Home conversation is the chat surface
  const DOCKED_BOOT = new URLSearchParams(window.location.search).get('panel') === '0'
  const dockedRef = useRef(DOCKED_BOOT)
  const [dockedEditor, setDockedEditor] = useState(DOCKED_BOOT)
  useEffect(() => {
    const off = window.markdownApi?.onDockedState?.((docked) => {
      dockedRef.current = docked
      setDockedEditor(docked)
      // popped out to a full tab: the editor's own panel preference returns
      if (!docked) setAiOpen(localStorage.getItem('mdapp.showAi') !== '0')
    })
    return () => off?.()
  }, [])
  const [aiOpen, setAiOpen] = useState(
    // #1951: the shell's "show the AI sidebar" switch gates the boot state too
    () => !DOCKED_BOOT && aiPanelInitiallyOpen('mdapp.showAi'),
  )
  // #1951: the sidebar switch is a soft hide; it closes the panel when off
  const aiSidebarEnabled = useAiSidebarEnabled(setAiOpen)
  const [outlineWidth, setOutlineWidth] = useState(
    () => Number(localStorage.getItem('mdapp.outlineWidth')) || undefined,
  )
  useEffect(() => {
    if (outlineWidth) localStorage.setItem('mdapp.outlineWidth', String(outlineWidth))
  }, [outlineWidth])
  const [aiPreset, setAiPreset] = useState<AiPreset | null>(null)
  const [editQueue, setEditQueue] = useState<EditQueueItem[]>([])
  const editQueueRef = useRef(editQueue)
  editQueueRef.current = editQueue
  const queueSeqRef = useRef(0)
  const [autoSave, setAutoSave] = useAutoSavePref('mdapp.autoSave', window.markdownApi)
  const [showFind, setShowFind] = useState(false)
  const [findTarget, setFindTarget] = useState<FindTarget | null>(null)
  const [findFocus, setFindFocus] = useState<FindFocusRequest>({ field: 'find', nonce: 0 })
  const [backlinksOpen, setBacklinksOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [graphOpen, setGraphOpen] = useState(false)
  const [sourceViewOpen, setSourceViewOpen] = useState(false)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [spellcheck, setSpellcheck] = useState(
    () => localStorage.getItem('mdapp.spellcheck') !== '0',
  )
  // paper theme (markdown-themes.css scopes the palette on data-markdown-theme)
  const [mdTheme, setMdTheme] = useState<MarkdownTheme>('default')
  const mdThemeRef = useRef(mdTheme)
  mdThemeRef.current = mdTheme
  /** themes the user added as CSS files (genoffice#3170), listed after the built-in ones */
  const [userThemes, setUserThemes] = useState<UserMarkdownThemeInfo[]>([])
  useEffect(() => {
    window.markdownApi
      .getMarkdownTheme?.()
      .then(setMdTheme)
      .catch(() => {})
  }, [])
  const pickMarkdownTheme = (theme: MarkdownTheme): void => {
    setMdTheme(theme)
    // the boot path applies the saved theme once; live picks apply here
    void applyMarkdownTheme(theme).then((ok) => {
      // the theme's file vanished between listing and picking: back to the default paper
      if (!ok && mdThemeRef.current === theme) pickMarkdownTheme('default')
    })
    window.markdownApi.setMarkdownTheme(theme).catch(() => {})
  }
  const pickMarkdownThemeRef = useRef(pickMarkdownTheme)
  pickMarkdownThemeRef.current = pickMarkdownTheme
  // the themes folder changed: re-list, and re-read the picked user theme so an edit shows at once
  useEffect(() => {
    const refresh = (): void => {
      void window.markdownApi
        .listUserThemes?.()
        .then((themes) => {
          setUserThemes(themes)
          const current = mdThemeRef.current
          if (!isUserMarkdownTheme(current)) return
          if (themes.some((theme) => theme.id === current)) void applyMarkdownTheme(current)
          else pickMarkdownThemeRef.current('default')
        })
        .catch(() => {})
    }
    refresh()
    return window.markdownApi.onUserThemesChanged?.(refresh)
  }, [])
  // page geometry (genoffice#2950): the view shows the picked sheet, the PDF exports on it
  const [mdPageSize, setMdPageSize] = useState<MarkdownPageSize>('auto')
  useEffect(() => {
    window.markdownApi
      .getMarkdownPageSize?.()
      .then(setMdPageSize)
      .catch(() => {})
  }, [])
  const pickMarkdownPageSize = (size: MarkdownPageSize): void => {
    setMdPageSize(size)
    window.markdownApi.setMarkdownPageSize(size).catch(() => {})
  }
  const mdPageWidthPx = pageViewWidthPx(mdPageSize)
  // off by default: it takes over the editor's right-click menu, and a reader
  // should opt into that rather than discover it
  const [redactEnabled, setRedactEnabled] = useState(
    () => localStorage.getItem('mdapp.redact') === '1',
  )
  const [viewImage, setViewImage] = useState<string | null>(null)
  useEffect(() => {
    const onEvent = (e: Event) => setViewImage((e as CustomEvent<{ src: string }>).detail.src)
    window.addEventListener(VIEW_IMAGE_EVENT, onEvent)
    const off = window.markdownApi.onViewImage((src) => setViewImage(src))
    return () => {
      window.removeEventListener(VIEW_IMAGE_EVENT, onEvent)
      off()
    }
  }, [])
  const [outlineItems, setOutlineItems] = useState<OutlineItem[]>([])
  const [zoom, setZoom] = useState(100)

  const statusRef = useRef<LoadStatus>('loading')
  const dirtyRef = useRef(false)
  const savingRef = useRef(false)
  const [roundTripEnabled] = useState(roundTripMarkdownEnabled)
  const originalSourceRef = useRef<MarkdownSourceSnapshot | undefined>(undefined)
  const envelopeRef = useRef<DocEnvelope>(EMPTY_ENVELOPE)
  const editorRef = useRef<Editor | null>(null)
  // blocks of the text on disk paired with the editor's nodes; null until a
  // file is loaded or saved, and whenever the pairing could not be established
  const sourceMapRef = useRef<SourceMap | null>(null)
  /** .txt/.json live in the raw source pane, never in the markdown editor:
   *  the text is exactly the file's, null while a markdown file is open */
  const sourceTextRef = useRef<string | null>(null)
  const [sourceText, setSourceText] = useState<string | null>(null)
  // the format affordance only exists where a formatting semantics exists:
  // the JSON grammar behind a .json buffer in the source surface
  const isJsonSource = sourceText !== null && filePath !== null && /\.json$/i.test(filePath)
  /** the source pane is a CodeMirror editor (virtualized, so multi-MB files
   *  stay editable); external buffer swaps go through this handle */
  const plainSourceRef = useRef<PlainTextEditorHandle | null>(null)
  /** what a save writes for a source-mode file: pane text with the disk
   *  envelope's BOM, EOL style and trailing-newline restored verbatim */
  const sourceFileText = (): string =>
    rawSourceFileText(envelopeRef.current ?? EMPTY_ENVELOPE, sourceTextRef.current ?? '')
  /** the body a save writes: unchanged blocks verbatim from disk, edited runs re-serialized */
  const bodyMarkdown = (current: Editor): string => {
    if (sourceTextRef.current !== null) return sourceFileText()
    const map = sourceMapRef.current
    return map ? spliceMarkdown(current, current.state.doc, map) : current.getMarkdown()
  }
  const filePathRef = useRef<string | null>(null)
  const slashMenuRef = useRef<SlashMenuHandle>(null)
  const wikiSuggestMenuRef = useRef<WikiSuggestMenuHandle>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const zoomOut = useCallback(
    () => setZoom((value) => Math.max(MIN_ZOOM, Math.round(value) - ZOOM_STEP)),
    [],
  )
  const zoomIn = useCallback(
    () => setZoom((value) => Math.min(MAX_ZOOM, Math.round(value) + ZOOM_STEP)),
    [],
  )

  const markDirty = useCallback(() => {
    if (statusRef.current !== 'ready' || dirtyRef.current) return
    dirtyRef.current = true
    setDirty(true)
    setSaveState('idle')
    window.markdownApi.setDirty(true)
  }, [])

  const [imageHostOpen, setImageHostOpen] = useState(false)

  const insertImage = useCallback(() => {
    void (async () => {
      const relPath = await window.markdownApi.pickImage()
      const current = editorRef.current
      if (relPath && current) uiOp(current, { op: 'insertImage', after: 'selection', src: relPath })
    })()
  }, [])

  /**
   * Land on the heading a wiki link pointed at. The fragment waited in main
   * for this path — the shell activates an open tab without waking anything —
   * so it is taken here, once the note is actually on screen.
   */
  const jumpToWikiFragment = useCallback((path: string): void => {
    const current = editorRef.current
    if (!current) return
    // The browser test harness stubs markdownApi without the Electron-only
    // wiki channels; a missing API here means nothing to jump to, not a
    // failed load.
    if (typeof window.markdownApi.takeWikiFragment !== 'function') return
    void window.markdownApi.takeWikiFragment(path).then((fragment) => {
      if (!fragment || filePathRef.current !== path) return
      const pos = linkFragmentPosition(current.state.doc, fragment)
      if (pos === null) return
      const selection = TextSelection.near(current.state.doc.resolve(pos))
      current.view.dispatch(current.state.tr.setSelection(selection).scrollIntoView())
      current.view.focus()
    })
  }, [])

  /**
   * Close an unresolved `[[link]]` the Obsidian way: create the note it names
   * and open it. Main decides where the file lands (beside this document, or
   * under the vault root when the target carries a directory) and never
   * overwrites; the answer carries the `#fragment`, so opening rides the same
   * path every resolved link takes and no document text has to change.
   */
  const createWikiNoteAndOpen = useCallback(
    (target: string): void => {
      // The browser test harness stubs markdownApi without the Electron-only
      // wiki channels; a missing API leaves the link as written.
      if (typeof window.markdownApi.createWikiNote !== 'function') return
      void window.markdownApi.createWikiNote({ target }).then((result) => {
        if (!result.ok) {
          showToast(translate('wikiLinkUnresolved', { target }), 'error')
          return
        }
        void window.markdownApi.rememberWikiFragment(result.path, result.fragment)
        void window.markdownApi.openSourcePath(result.path)
        // a link into the note already on screen opens no tab; jump here
        if (filePathRef.current === result.path) jumpToWikiFragment(result.path)
      })
    },
    [jumpToWikiFragment],
  )

  const extensions = useMemo(() => {
    const controller: SlashController = {
      onOpen: setSlashState,
      onUpdate: setSlashState,
      onKeyDown: (event) => slashMenuRef.current?.handleKey(event) ?? false,
      onClose: () => setSlashState(null),
    }
    const wikiSuggestController: WikiSuggestController = {
      onOpen: setWikiSuggestState,
      onUpdate: setWikiSuggestState,
      onKeyDown: (event) => wikiSuggestMenuRef.current?.handleKey(event) ?? false,
      onClose: () => setWikiSuggestState(null),
    }
    return buildExtensions({
      slashController: controller,
      slashItems: () =>
        buildSlashItems({ insertImage: filePathRef.current ? insertImage : undefined }),
      wikiSuggestController,
      wikiLink: {
        getDocumentPath: () => filePathRef.current ?? '',
        onOpen: (path, fragment) => {
          void window.markdownApi.rememberWikiFragment(path, fragment)
          const opening = window.markdownApi.openSourcePath(path)
          // a link into the note already on screen opens no tab; jump here
          if (filePathRef.current === path) jumpToWikiFragment(path)
          return opening
        },
        // the module-level `t`, not the hook's: this memo holds the closure for
        // the life of the editor, and the hook's `t` is a new function each render
        onUnresolved: (target, embed) => {
          // an embed of a missing file usually names a picture, which an empty
          // note cannot stand in for; only a link creates its note
          if (embed) {
            showToast(translate('wikiLinkUnresolved', { target }), 'error')
            return
          }
          createWikiNoteAndOpen(wikiTargetOf(target))
        },
      },
      onLinkUnfollowed: (reason, href) =>
        showToast(translate(LINK_UNFOLLOWED_KEY[reason], { href, target: href }), 'error'),
      blockLink: {
        getDocumentPath: () => filePathRef.current ?? '',
        onCopied: (link) => showToast(translate('blockLinkCopied', { link })),
        onNothing: () => showToast(translate('blockLinkNone'), 'error'),
      },
    })
  }, [createWikiNoteAndOpen, insertImage, jumpToWikiFragment])

  const editor = useEditor({
    extensions,
    content: '',
    autofocus: true,
    editorProps: { attributes: { class: 'doc-editor' } },
    // uiOnly transactions (toggle fold state) never reach the file — not dirty
    onUpdate: ({ editor: updated, transaction }) => {
      if (!transaction.getMeta('uiOnly')) markDirty()
      setOutlineItems(collectOutline(updated))
      setDocStats(statsOf(updated.getText()))
    },
  })
  editorRef.current = editor
  filePathRef.current = filePath
  const docFindTarget = useMemo(() => (editor ? tiptapFindTarget(editor) : null), [editor])

  useEffect(() => {
    setImageBaseDir(filePath ? dirOf(filePath) : null)
  }, [filePath])

  /** AI-content title (create_document / content-derived) that prefills the first-save dialog */
  const aiSuggestedNameRef = useRef<string | null>(null)
  /** text last read from or written to disk; a watcher tick that reads the same text is a touch, not an edit */
  const diskTextRef = useRef<string | null>(null)
  const overwriteRef = useRef(false)
  const [diskNotice, setDiskNoticeState] = useState<'changed' | 'conflict' | null>(null)
  const diskNoticeRef = useRef<'changed' | 'conflict' | null>(null)
  const setDiskNotice = (next: 'changed' | 'conflict' | null) => {
    diskNoticeRef.current = next
    setDiskNoticeState(next)
  }

  useEffect(() => {
    if (!editor) return
    let cancelled = false
    void (async () => {
      try {
        const path = await window.markdownApi.consumePending()
        if (cancelled) return
        if (path) {
          const raw = await window.markdownApi.readFile(path)
          if (cancelled) return
          diskTextRef.current = raw
          overwriteRef.current = false
          setDiskNotice(null)
          if (isRawSourcePath(path)) {
            // raw bytes edited as-is: a multi-MB data file never enters the
            // markdown parser (a 6.8 MB data-a.json measured 89 s in setContent
            // and 177 s building its source map) — it renders in the source pane
            const { envelope, text } = rawSourceEnvelope(raw)
            envelopeRef.current = envelope
            sourceTextRef.current = text
            setSourceText(text)
            setImageBaseDir(dirOf(path))
            setFilePath(path)
            statusRef.current = 'ready'
            setStatus('ready')
            return
          }
          const envelope = parseDocText(raw)
          envelopeRef.current = envelope
          setImageBaseDir(dirOf(path))
          // the initial load must not be undoable — Cmd+Z right after opening
          // would otherwise blank the document (and Cmd+S overwrite the file)
          const body = stripLegacyFencedDivs(envelope.body)
          editor
            .chain()
            .setMeta('addToHistory', false)
            .setContent(body, { contentType: 'markdown' })
            .run()
          sourceMapRef.current = buildSourceMap(editor, editor.state.doc, body)
          originalSourceRef.current = roundTripEnabled
            ? captureMarkdownSource(raw, envelope, editor.state.doc)
            : undefined
          setFilePath(path)
          const inner = frontmatterInner(envelope.frontmatter)
          setFmText(inner)
          if (inner) setFmOpen(true)
          // wiki links (#1977): land on the `#fragment` the link carried
          jumpToWikiFragment(path)
        } else {
          envelopeRef.current = { ...EMPTY_ENVELOPE }
          sourceTextRef.current = null
          setSourceText(null)
          // AI-authored content (create_document): set it as this untitled
          // document's initial text. The content is unsaved user work — mark
          // dirty so the close guard protects it — and the queued title only
          // prefills the first-save dialog; nothing is written until the user
          // picks a destination.
          const ai = await window.markdownApi.consumeAiContent()
          if (cancelled) return
          if (ai && ai.content.trim()) {
            const aiEnvelope = parseDocText(ai.content)
            envelopeRef.current = aiEnvelope
            editor
              .chain()
              .setMeta('addToHistory', false)
              .setContent(stripLegacyFencedDivs(aiEnvelope.body), { contentType: 'markdown' })
              .run()
            const inner = frontmatterInner(aiEnvelope.frontmatter)
            setFmText(inner)
            if (inner) setFmOpen(true)
            aiSuggestedNameRef.current = ai.suggestedName
            dirtyRef.current = true
            setDirty(true)
            window.markdownApi.setDirty(true)
          }
        }
        statusRef.current = 'ready'
        setStatus('ready')
      } catch (err) {
        console.error('[markdown] load failed:', err)
        if (!cancelled) {
          statusRef.current = 'error'
          setStatus('error')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [editor, roundTripEnabled, jumpToWikiFragment])

  const onFrontmatterChange = useCallback(
    (inner: string) => {
      setFmText(inner)
      envelopeRef.current.frontmatter = buildFrontmatterRaw(inner)
      markDirty()
    },
    [markDirty],
  )

  /** Serialize and write to disk; false when canceled/failed (caller keeps the tab open) */
  const doSave = useCallback(async (mode: SaveMode, suggestedName?: string): Promise<boolean> => {
    const current = editorRef.current
    if (!current || statusRef.current !== 'ready' || savingRef.current) return false
    if (diskNoticeRef.current && !overwriteRef.current) {
      // the user has not chosen between the two versions yet; autosave must not pick for them
      setDiskNotice('conflict')
      return false
    }
    savingRef.current = true
    setSaveState('saving')
    try {
      // edits landing while the write is in flight (AI streaming, fast typing)
      // must keep the document dirty — compare doc identity after the await
      const docAtSave = current.state.doc
      const fmAtSave = envelopeRef.current.frontmatter
      const sourceAtSave = originalSourceRef.current
      let body: string | undefined
      // raw-source save: sourceFileText already restores the disk envelope
      // (BOM/EOL/trailing newline) — routing it through serializeMarkdown too
      // would apply the envelope a second time (a double-BOM .txt regression)
      const text =
        sourceTextRef.current !== null
          ? sourceFileText()
          : serializeMarkdown(
              envelopeRef.current,
              current.state.doc,
              () => (body = bodyMarkdown(current)),
              sourceAtSave,
            )
      const imageSources = imageSourcesFromEditor(current)
      // A never-saved document is offered a name derived from its own content
      // (first heading, else first words); a name the AI proposed outright wins
      // over both. It prefills the save dialog rather than replacing it.
      const defaultName = await proposedSaveName(current, {
        filePath: filePathRef.current,
        suggestedName,
        proposedName: aiSuggestedNameRef.current ?? undefined,
      })
      const result = await window.markdownApi.save({
        text,
        imageSources,
        mode,
        suggestedName: suggestedName ?? aiSuggestedNameRef.current ?? undefined,
        overwrite: overwriteRef.current,
        ...(defaultName ? { defaultName } : {}),
      })
      if (result.ok && 'path' in result) {
        aiSuggestedNameRef.current = null
        const unchanged =
          editorRef.current?.state.doc === docAtSave && envelopeRef.current.frontmatter === fmAtSave
        // Save As can rewrite sources absent from the visual projection (e.g. HTML).
        // Never reuse a snapshot containing paths from the previous location.
        if (result.imageRewrites?.length) originalSourceRef.current = undefined
        if (result.imageRewrites?.length && editorRef.current) {
          applyImageRewrites(editorRef.current, result.imageRewrites)
        }
        // the next save splices against what is now on disk: after image
        // rewrites that is writtenText paired with the rewritten document
        if (sourceTextRef.current !== null) {
          // raw-source save: no document/source pairing to rebuild — and a
          // Save As into a markdown extension reopens through the parser
          if (!isRawSourcePath(result.path)) {
            sourceTextRef.current = null
            setSourceText(null)
            const body2 = stripLegacyFencedDivs(parseDocText(text).body)
            editorRef.current
              ?.chain()
              .setMeta('addToHistory', false)
              .setContent(body2, { contentType: 'markdown' })
              .run()
          }
        } else if (result.writtenText === undefined) {
          sourceMapRef.current = buildSourceMap(
            current,
            docAtSave,
            body ?? stripLegacyFencedDivs(parseDocText(text).body),
          )
        } else {
          sourceMapRef.current =
            unchanged && editorRef.current
              ? buildSourceMap(
                  editorRef.current,
                  editorRef.current.state.doc,
                  stripLegacyFencedDivs(parseDocText(result.writtenText).body),
                )
              : null
        }
        if (
          unchanged &&
          sourceAtSave?.source === text &&
          result.writtenText !== undefined &&
          editorRef.current
        ) {
          originalSourceRef.current = captureMarkdownSource(
            result.writtenText,
            envelopeRef.current,
            editorRef.current.state.doc,
          )
        }
        diskTextRef.current = result.writtenText ?? text
        overwriteRef.current = false
        setDiskNotice(null)
        // what this note offers `[[...#` has just changed on disk
        invalidateWikiHeads()
        setImageBaseDir(dirOf(result.path))
        setFilePath(result.path)
        if (unchanged) {
          dirtyRef.current = false
          setDirty(false)
          window.markdownApi.setDirty(false)
          setSaveState('saved')
        } else {
          // the main process cleared its dirty flag on write — re-assert it
          dirtyRef.current = true
          setDirty(true)
          window.markdownApi.setDirty(true)
          setSaveState('idle')
        }
        return true
      }
      if (!result.ok && result.conflict) setDiskNotice('conflict')
      setSaveState(result.ok ? 'idle' : 'failed')
      return false
    } catch (err) {
      console.error('[markdown] save failed:', err)
      setSaveState('failed')
      return false
    } finally {
      savingRef.current = false
    }
  }, [])

  /**
   * Ask the model to name this document, on request, then open Save As with its
   * answer prefilled (adapted: the stem rides this app's suggestedName prefill
   * path — upstream's separate defaultName plumbing lands in doSave above).
   */
  const nameWithAi = useCallback(async () => {
    const current = editorRef.current
    if (!current || statusRef.current !== 'ready' || savingRef.current) return
    const stem = await modelSaveAsName(current)
    if (!stem) return
    await doSave('saveAs', stem)
  }, [doSave])

  /** `outPath` (headless export only) skips the save dialog; resolves true when a file was written. */
  const runExport = useCallback(async (format: ExportFormat, outPath?: string) => {
    const current = editorRef.current
    if (!current || statusRef.current !== 'ready') return false
    const suggestedName =
      (filePathRef.current
        ? filePathRef.current.replace(/^.*[/\\]/, '').replace(/\.(md|markdown)$/i, '')
        : deriveAutoFileName(current)) || 'Untitled'
    if (format === 'png') {
      if (exportingImagesRef.current) return false
      exportingImagesRef.current = true
      setImageExportStatus({ key: 'appExportingImages' })
      try {
        await document.fonts.ready
        await Promise.all(
          [
            ...current.view.dom.querySelectorAll<HTMLImageElement>(
              'img[src]:not(.ProseMirror-separator)',
            ),
          ].map((image) => image.decode().catch(() => {})),
        )
        const result = await exportImages(
          buildPrintHtml(current.view.dom, suggestedName),
          suggestedName,
          (count) => setImageExportStatus({ key: 'appExportImagesProgress', params: { count } }),
        )
        if (!result.ok) throw new Error(result.error)
        if ('canceled' in result) {
          setImageExportStatus(null)
          return false
        }
        setImageExportStatus({
          key: 'appExportImagesDone',
          params: { count: result.count ?? 0, dir: result.path },
        })
        return true
      } catch (err) {
        setImageExportStatus({
          key: 'appExportImagesFailed',
          params: { error: err instanceof Error ? err.message : String(err) },
        })
        return false
      } finally {
        exportingImagesRef.current = false
      }
    }
    try {
      if (format === 'pdf') {
        const html = buildPrintHtml(current.view.dom, suggestedName)
        const sheet = pageSizeInches(mdPageSize)
        const result = await window.markdownApi.exportPdf({
          html,
          suggestedName,
          ...(outPath ? { outPath } : {}),
          ...(sheet ? { pageSize: sheet } : {}),
        })
        if (!result.ok) console.error('[markdown] pdf export failed:', result.error)
        return result.ok && !('canceled' in result)
      }
      const loadImage = async (src: string) => {
        // data: URLs bypass the IPC round trip; everything else routes through
        // toDocxImage which re-encodes non-native formats (SVG/WebP/…) as PNG
        const data = decodeImageDataUrl(src) ?? (await window.markdownApi.readImage(src))
        return data ? toDocxImage(data, DOCX_MAX_IMAGE_PX) : null
      }
      const rasterizeDiagram = async (source: string, language: DiagramLanguage) => {
        const result = await renderDiagram(language, source)
        return result.ok ? diagramSvgToPng(result.svg, DOCX_MAX_IMAGE_PX) : null
      }
      const bytes = await exportDocxBytes(current.getJSON(), loadImage, rasterizeDiagram)
      const result = await window.markdownApi.exportDocx({
        base64: bytesToBase64(bytes),
        suggestedName,
        mode: format === 'docs' ? 'openInDocs' : 'dialog',
      })
      if (!result.ok) console.error('[markdown] docx export failed:', result.error)
      return result.ok && !('canceled' in result)
    } catch (err) {
      console.error('[markdown] export failed:', err)
      return false
    }
  }, [mdPageSize])

  // Headless export mode (--headless-export): this renderer lives in a hidden
  // window whose only job is to run the File menu's PDF export against a path
  // the CLI chose, then report back so the main process can quit.
  const headlessExportStartedRef = useRef(false)
  useEffect(() => {
    if (headlessExportStartedRef.current) return
    headlessExportStartedRef.current = true
    void (async () => {
      const outPath = await window.markdownApi.consumeHeadlessExport()
      if (!outPath) return
      const report = await runHeadlessRendererExport(
        outPath,
        () =>
          pollUntilReady(() => {
            if (statusRef.current === 'error') throw new Error('the input document did not open')
            return statusRef.current === 'ready'
          }, 'no document opened'),
        (target) => runExport('pdf', target),
      )
      window.markdownApi.headlessExportDone(report)
    })()
  }, [runExport])

  /**
   * Print through the same self-contained HTML the PDF export uses, loaded into a
   * hidden same-session iframe (md-asset:// images keep resolving) — printing the
   * live page would drag the ribbon/panels along, and Electron has no built-in
   * preview to crop them out.
   */
  const printingRef = useRef(false)
  const printDoc = useCallback(async () => {
    const current = editorRef.current
    if (!current || statusRef.current !== 'ready' || printingRef.current) return
    printingRef.current = true
    const title =
      (filePathRef.current
        ? filePathRef.current.replace(/^.*[/\\]/, '').replace(/\.(md|markdown)$/i, '')
        : deriveAutoFileName(current)) || 'Untitled'
    const frame = document.createElement('iframe')
    frame.style.position = 'fixed'
    frame.style.right = '100%'
    frame.style.bottom = '100%'
    frame.style.width = '0'
    frame.style.height = '0'
    frame.style.border = '0'
    try {
      await new Promise<void>((resolve) => {
        frame.onload = () => resolve()
        frame.srcdoc = buildPrintHtml(current.view.dom, title)
        document.body.appendChild(frame)
      })
      const fdoc = frame.contentDocument
      const fwin = frame.contentWindow
      if (!fdoc || !fwin) return
      // the export path passes printToPDF margins instead; the dialog needs @page
      const pageStyle = fdoc.createElement('style')
      pageStyle.textContent = '@page { margin: 0.6in; }'
      fdoc.head.appendChild(pageStyle)
      await Promise.all([...fdoc.images].map((img) => img.decode().catch(() => {})))
      // resolve on afterprint so the frame survives until the dialog closes (cancel included)
      await new Promise<void>((resolve) => {
        fwin.addEventListener('afterprint', () => resolve())
        fwin.print()
      })
    } catch (err) {
      console.error('[markdown] print failed:', err)
    } finally {
      frame.remove()
      printingRef.current = false
    }
  }, [])

  useEffect(() => {
    const offExport = window.markdownApi.onExportRequest((format) => void runExport(format))
    const offPrint = window.markdownApi.onPrintRequest(() => void printDoc())
    return () => {
      offExport()
      offPrint()
    }
  }, [runExport, printDoc])

  /** pretty-print the JSON buffer (source mode, .json files only). A parse
   *  failure surfaces as a toast with the parser's own position message. */
  const formatSource = useCallback(() => {
    if (sourceTextRef.current === null) return
    const result = plainSourceRef.current?.format()
    if (!result || result.ok) return
    showToast(t('formatJsonFailed', { message: result.error ?? '' }), 'error')
  }, [t])

  const openFind = useCallback(
    (replace: boolean) => {
      if (statusRef.current !== 'ready') return
      // raw source drives the CodeMirror adapter; document mode drives tiptap's
      const target =
        sourceTextRef.current !== null
          ? plainSourceRef.current?.findTarget() ?? null
          : docFindTarget
      if (!target) return
      setFindTarget(target)
      setShowFind(true)
      setFindFocus((f) => ({ field: replace ? 'replace' : 'find', nonce: f.nonce + 1 }))
    },
    [docFindTarget],
  )
  const closeFind = useCallback(() => {
    setShowFind(false)
    setFindTarget(null)
  }, [])
  // switching surfaces swaps the driving editor — a panel left open would keep
  // painting the hidden one, so close it on the transition. Keyed on the MODE,
  // not the text value: every source-pane edit lands in sourceText and would
  // otherwise tear the panel down mid-replace.
  const isSourceMode = sourceText !== null
  useEffect(() => {
    setShowFind(false)
    setFindTarget(null)
  }, [isSourceMode])

  /** another program wrote the file: swap the text in, keep caret and scroll, leave undo history alone */
  const reloadFromDisk = useCallback(
    (path: string, raw: string) => {
      const current = editorRef.current
      const caret = current?.state.selection.from ?? 1
      const scrollTop = scrollRef.current?.scrollTop ?? 0
      // with the status parked the resulting update is not an edit
      statusRef.current = 'loading'
      try {
        diskTextRef.current = raw
        overwriteRef.current = false
        setDiskNotice(null)
        if (isRawSourcePath(path)) {
          const { envelope, text } = rawSourceEnvelope(raw)
          envelopeRef.current = envelope
          sourceTextRef.current = text
          setSourceText(text)
          // the pane's editor seeds from the prop on mount only — a reload
          // swaps an already-mounted buffer, so push the new bytes in
          plainSourceRef.current?.setDoc(text)
          setImageBaseDir(dirOf(path))
          setFilePath(path)
          setFmText('')
          setFmOpen(false)
        } else {
          const envelope = parseDocText(raw)
          envelopeRef.current = envelope
          const body = stripLegacyFencedDivs(envelope.body)
          current
            ?.chain()
            .setMeta('addToHistory', false)
            .setContent(body, { contentType: 'markdown' })
            .run()
          setImageBaseDir(dirOf(path))
          if (current) {
            sourceMapRef.current = buildSourceMap(current, current.state.doc, body)
            originalSourceRef.current = roundTripEnabled
              ? captureMarkdownSource(raw, envelope, current.state.doc)
              : undefined
          }
          setFilePath(path)
          const inner = frontmatterInner(envelope.frontmatter)
          setFmText(inner)
          setFmOpen(inner !== '')
        }
      } finally {
        statusRef.current = 'ready'
      }
      if (current) {
        current
          .chain()
          .setMeta('addToHistory', false)
          .setMeta('uiOnly', true)
          .setTextSelection(Math.min(caret, current.state.doc.content.size))
          .run()
      }
      requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollTop
      })
      dirtyRef.current = false
      setDirty(false)
      window.markdownApi.setDirty(false)
      setSaveState('idle')
    },
    [roundTripEnabled],
  )

  /** source-editor edits: the editor text is the document; dirty tracks the disk copy */
  const onSourcePaneChange = useCallback((text: string) => {
    sourceTextRef.current = text
    setSourceText(text)
    const dirtyNow = text !== diskTextRef.current
    if (dirtyNow !== dirtyRef.current) {
      dirtyRef.current = dirtyNow
      setDirty(dirtyNow)
      window.markdownApi.setDirty(dirtyNow)
    }
  }, [])

  // a source file lands ready to type in: the pane's editor mounts with the
  // commit that sets filePath, so this fires after its view exists. Reloading
  // in place keeps focus where it was (filePath does not change).
  useEffect(() => {
    if (sourceTextRef.current !== null) plainSourceRef.current?.focus()
  }, [filePath])

  const reloadNow = useCallback(async () => {
    const path = filePathRef.current
    if (!path) return
    try {
      window.markdownApi.ackFileChangedOnDisk()
      reloadFromDisk(path, await window.markdownApi.readFile(path))
    } catch (err) {
      console.error('[markdown] reload from disk failed:', err)
    }
  }, [reloadFromDisk])

  const keepMine = useCallback(() => {
    overwriteRef.current = true
    setDiskNotice(null)
    window.markdownApi.ackFileChangedOnDisk()
  }, [])

  const overwriteNow = useCallback(() => {
    overwriteRef.current = true
    setDiskNotice(null)
    void doSave('save')
  }, [doSave])

  useEffect(() => {
    // the watcher keeps refusing saves until the change is acknowledged; a
    // change parked behind the bar stays unacknowledged until the user decides
    const offDisk = window.markdownApi.onFileChangedOnDisk((changedPath) => {
      let awaitingUser = false
      void (async () => {
        try {
          if (changedPath !== filePathRef.current || statusRef.current !== 'ready') return
          const raw = await window.markdownApi.readFile(changedPath)
          if (changedPath !== filePathRef.current || raw === diskTextRef.current) return
          const dirtyNow = dirtyRef.current || savingRef.current
          if (dirtyNow) {
            diskTextRef.current = raw
            setDiskNotice('changed')
            awaitingUser = true
            return
          }
          reloadFromDisk(changedPath, raw)
        } catch (err) {
          console.error('[markdown] reload after external change failed:', err)
        } finally {
          if (!awaitingUser) window.markdownApi.ackFileChangedOnDisk()
        }
      })()
    })
    return () => offDisk()
  }, [reloadFromDisk])

  useEffect(() => {
    const offSave = window.markdownApi.onSaveRequest((mode) => {
      void (async () => {
        // same as the close-save path: wait out an in-flight autosave instead of
        // answering false, or an MCP save-and-close during a blur autosave fails
        while (savingRef.current) {
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        window.markdownApi.sendSaveRequestAck(await doSave(mode))
      })()
    })
    // MCP read of this open document: hand back the same serialization a save
    // would write, so unsaved edits are included. Staying silent while the
    // editor is still loading keeps the main process retrying its request
    // instead of failing on a document that is merely not ready yet.
    const offReadText = window.markdownApi.onReadTextRequest(() => {
      const current = editorRef.current
      if (!current || statusRef.current !== 'ready') return
      try {
        const text =
          sourceTextRef.current !== null
            ? sourceFileText()
            : serializeMarkdown(
                envelopeRef.current,
                current.state.doc,
                () => bodyMarkdown(current),
                originalSourceRef.current,
              )
        window.markdownApi.sendReadTextResult({ text })
      } catch (err) {
        window.markdownApi.sendReadTextResult({
          error: err instanceof Error ? err.message : String(err),
        })
      }
    })
    const offClose = window.markdownApi.onCloseSaveRequest(() => {
      void (async () => {
        // A close-save arriving during an in-flight autosave must wait for it
        // instead of failing (the old immediate `false` from `savingRef` made
        // "Save and close" silently give up during a blur autosave — the same
        // bug the docs app fixed with its save serializer).
        while (savingRef.current) {
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        // The in-flight save may have already persisted everything.
        if (!dirtyRef.current) {
          window.markdownApi.sendCloseSaveResult(true)
          return
        }
        const ok = await doSave('save')
        window.markdownApi.sendCloseSaveResult(ok)
      })()
    })
    const offRenamed = window.markdownApi.onFileRenamed((newPath) => setFilePath(newPath))
    const onKeyDown = (event: KeyboardEvent) => {
      // Alt+Shift+F (the format-document convention) works without the meta/ctrl
      // prefix, so it is checked before the modifier gate below
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        formatSource()
        return
      }
      const key = event.key.toLowerCase()
      // ⌘ on the Mac, Ctrl elsewhere; on the Mac, Word's ⌃H Replace is the one
      // Control chord (⌘H is the system Hide role)
      const macReplace = IS_MAC_PLATFORM && event.ctrlKey && !event.metaKey && key === 'h'
      if (event.altKey || !(isCommandKey(event) || macReplace)) return
      if (key === 's') {
        event.preventDefault()
        void doSave(event.shiftKey ? 'saveAs' : 'save')
      } else if (key === 'p' && !event.shiftKey) {
        event.preventDefault()
        void printDoc()
      } else if (key === 'f' && !event.shiftKey) {
        event.preventDefault()
        openFind(false)
      } else if (key === 'h' && !event.shiftKey) {
        // Word's replace shortcut: Ctrl+H on Windows/Linux, Control+H on macOS —
        // its ⌘H belongs to the system Hide role, so the menu keeps that key
        event.preventDefault()
        openFind(true)
      } else if (key === '=' || key === '+') {
        event.preventDefault()
        zoomIn()
      } else if (key === '-' || key === '_') {
        event.preventDefault()
        zoomOut()
      } else if (key === '0') {
        event.preventDefault()
        setZoom(100)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      offSave()
      offReadText()
      offClose()
      offRenamed()
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [doSave, printDoc, zoomIn, zoomOut, openFind, formatSource])

  // Chromium reports trackpad pinch as ctrl+wheel. Also support Cmd/Ctrl+scroll
  // while the pointer is over the document canvas.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      if (!(event.target as HTMLElement | null)?.closest?.('.editor-scroll')) return
      event.preventDefault()
      setZoom((value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value - event.deltaY * 0.6)))
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    // a docked boot must not clobber the user's persisted preference
    if (dockedRef.current) return
    localStorage.setItem('mdapp.showAi', aiOpen ? '1' : '0')
  }, [aiOpen])

  // autosave: every 30s and on window blur, silently persist pending changes
  // (same policy as the docs app; untitled documents are skipped — the first
  // save must go through the explicit save path that names the file)
  useEffect(() => {
    if (!autoSave || !filePath) return
    const tick = () => {
      if (!dirtyRef.current) return
      if (editorRef.current?.view.composing) return // don't interrupt IME input
      void doSave('save')
    }
    const id = window.setInterval(tick, 30_000)
    window.addEventListener('blur', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('blur', tick)
    }
  }, [autoSave, filePath, doSave])

  // ---- selection-scoped AI edit queue (anchors live in the editor as decorations) ----
  const getQueueItem = useCallback(
    (qid: string) => editQueueRef.current.find((item) => item.qid === qid),
    [],
  )
  const queueAdd = useCallback((instruction: string): void => {
    const current = editorRef.current
    if (!current) return
    const { from, to, empty } = current.state.selection
    if (empty || editQueueRef.current.length >= EDIT_QUEUE_MAX) return
    const qid = `q${++queueSeqRef.current}`
    addQueueAnchor(current, qid, from, to)
    const capturedText = current.state.doc
      .textBetween(from, to, ' ', ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80)
    setEditQueue((queue) => [...queue, { qid, instruction, capturedText }])
  }, [])
  const queueUpdate = useCallback(
    (qid: string, instruction: string): void =>
      setEditQueue((queue) => queue.map((i) => (i.qid === qid ? { ...i, instruction } : i))),
    [],
  )
  const queueRemove = useCallback((qid: string): void => {
    if (editorRef.current) removeQueueAnchors(editorRef.current, [qid])
    setEditQueue((queue) => queue.filter((i) => i.qid !== qid))
  }, [])
  const queueClear = useCallback((): void => {
    if (editorRef.current) clearQueueAnchors(editorRef.current)
    setEditQueue([])
  }, [])
  /** a submission hands its items to the run and drops them from the queue */
  const queueConsume = useCallback((qids: string[]): void => {
    if (editorRef.current) removeQueueAnchors(editorRef.current, qids)
    setEditQueue((queue) => queue.filter((i) => !qids.includes(i.qid)))
  }, [])
  const queueFocus = useCallback((qid: string): void => {
    const current = editorRef.current
    if (!current) return
    const selection = selectionForAnchor(current, qid)
    if (!selection) return
    current.view.dispatch(current.state.tr.setSelection(selection).scrollIntoView())
    current.view.focus()
  }, [])
  /** outline click: move the cursor into the heading and scroll it into view */
  const jumpToOutline = useCallback((pos: number): void => {
    const current = editorRef.current
    if (!current) return
    const selection = TextSelection.near(current.state.doc.resolve(pos))
    current.view.dispatch(current.state.tr.setSelection(selection).scrollIntoView())
    current.view.focus()
  }, [])
  const askSendNow = useCallback((text: string): void => {
    if (dockedRef.current) return
    setAiOpen(true)
    setAiPreset((prev) => ({ text, nonce: (prev?.nonce ?? 0) + 1 }))
  }, [])

  // experimental voice control hands a request to the panel from the main process
  useEffect(() => {
    const ask = (event: Event): void => {
      const text = (event as CustomEvent<unknown>).detail
      if (typeof text === 'string' && text.trim()) askSendNow(text)
    }
    window.addEventListener('chaoffice:ask-assistant', ask)
    return () => window.removeEventListener('chaoffice:ask-assistant', ask)
  }, [askSendNow])

  // voice control ("scroll down", "zoom in"): the shell evaluates this hook
  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).__chaofficeControl = (req: {
      cmd: string
      view?: ViewRequest
    }) =>
      req.cmd !== 'view' || !req.view
        ? viewError('unsupported', 'a Markdown tab only moves its view')
        : status !== 'ready'
          ? { status: 'not_ready' }
          : viewFlow(req.view, {
              // whichever of the three panes is showing: plain text, Markdown source, the page
              scroller: () =>
                sourceMode
                  ? document.querySelector<HTMLElement>('.source-editor .cm-scroller')
                  : sourceViewOpen
                    ? document.querySelector<HTMLElement>('.source-textarea')
                    : scrollRef.current,
              zoom: { now: zoom, min: MIN_ZOOM, max: MAX_ZOOM, step: ZOOM_STEP, set: setZoom },
            })
  })

  const aiDeps: MarkdownAiDeps = {
    getEditor: () => editorRef.current,
    // envelopeRef, not fmText state: a write-then-read within one AI run must
    // see the new value before React commits
    getFrontmatter: () => frontmatterInner(envelopeRef.current.frontmatter),
    setFrontmatter: (inner) => {
      onFrontmatterChange(inner)
      setFmOpen(inner.trim() !== '')
    },
    // snapshots carry body + the raw frontmatter block (structured, no
    // file-text round-trip) so a rollback also reverts set_frontmatter and
    // an untouched block restores byte-for-byte
    getSnapshot: () => ({
      body: editorRef.current ? bodyMarkdown(editorRef.current) : '',
      frontmatter: envelopeRef.current.frontmatter,
    }),
    restoreSnapshot: (snapshot) => {
      const current = editorRef.current
      if (!current) return
      envelopeRef.current.frontmatter = snapshot.frontmatter
      const inner = frontmatterInner(snapshot.frontmatter)
      setFmText(inner)
      setFmOpen(inner !== '')
      current.commands.setContent(snapshot.body, { contentType: 'markdown' })
      sourceMapRef.current = buildSourceMap(current, current.state.doc, snapshot.body)
      markDirty()
    },
    onRunDone: (mutated) => {
      // AI wrote into a never-saved document: the content stays in memory — the
      // derived name only prefills the first-save dialog (no silent write).
      if (!mutated || filePathRef.current || !editorRef.current) return
      aiSuggestedNameRef.current =
        deriveAutoFileName(editorRef.current) ?? aiSuggestedNameRef.current
    },
  }

  // .txt/.json edit their bytes directly: no wiki links, no backlinks, no graph
  const sourceMode = Boolean(filePath && /\.(txt|json)$/i.test(filePath))

  const fileName = filePath ? filePath.replace(/^.*[/\\]/, '') : null
  const statusText =
    saveState === 'saving'
      ? t('saving')
      : saveState === 'failed'
        ? t('saveFailed')
        : dirty
          ? t('unsaved')
          : saveState === 'saved'
            ? t('savedOk')
            : ''

  const findStrings: FindPanelStrings = {
    findPlaceholder: t('findPlaceholder'),
    replacePlaceholder: t('replacePlaceholder'),
    matchCase: t('matchCase'),
    wholeWord: t('wholeWord'),
    noResults: t('noResults'),
    prevMatch: t('prevMatch'),
    nextMatch: t('nextMatch'),
    closeEsc: t('closeEsc'),
    replace: t('replace'),
    replaceAll: t('replaceAll'),
  }

  if (status === 'error') {
    return (
      <div className="app">
        <div className="center-note">{t('loadError')}</div>
      </div>
    )
  }

  return (
    <div className="app">
      <DockShell
        className={`app-main${isMacStandaloneWindow() ? ' mac-standalone' : ''}`}
        style={status === 'ready' ? undefined : { display: 'none' }}
        storageKey="aimarkdown.dock"
        legacyWidthKey="markdown-ai-panel-width"
        open={aiOpen}
        onOpenChange={setAiOpen}
        panelAvailable={status === 'ready' && (aiSidebarEnabled || aiOpen)}
        labels={{
          panelTitle: t('aiPanelTitle'),
          layoutMenu: t('aiDockLayoutTitle'),
          dockLeft: t('aiDockLeft'),
          dockRight: t('aiDockRight'),
          dockBottom: t('aiDockBottom'),
          dockTop: t('aiDockTop'),
          float: t('aiDockFloat'),
          maximize: t('aiDockMaximize'),
          restore: t('aiDockRestore'),
          collapse: t('aiCollapsePanel'),
        }}
        renderPanel={(dockChrome) => (
          <AiPanel
            deps={aiDeps}
            filePath={filePath}
            preset={aiPreset}
            dockChrome={dockChrome}
            editQueue={editQueue}
            onQueueEditInstruction={queueUpdate}
            onQueueRemove={queueRemove}
            onQueueClear={queueClear}
            onQueueFocus={queueFocus}
            onQueueConsume={queueConsume}
          />
        )}
      >
        <div className="editor-col">
          {/* ribbon inside the dock body: a left/right docked AI panel spans the
              full window height, level with the ribbon's top edge */}
          <Ribbon
            editor={editor}
            disabled={status !== 'ready'}
            dirty={dirty}
            onSave={() => void doSave('save')}
            onSaveAs={() => void doSave('saveAs')}
            onNameWithAi={() => void nameWithAi()}
            onFind={() => openFind(false)}
            autoSave={autoSave}
            onToggleAutoSave={setAutoSave}
            imageEnabled={Boolean(filePath)}
            mdTheme={mdTheme}
            onMarkdownTheme={pickMarkdownTheme}
        userThemes={userThemes}
        onOpenThemesFolder={() => void window.markdownApi.openUserThemesFolder?.()}
        mdPageSize={mdPageSize}
        onMarkdownPageSize={pickMarkdownPageSize}
            onInsertImage={insertImage}
            onImageHost={() => setImageHostOpen(true)}
            frontmatterOpen={fmOpen}
            onToggleFrontmatter={() => setFmOpen((v) => !v)}
            sourceViewOpen={sourceViewOpen}
            onToggleSource={() => setSourceViewOpen((v) => !v)}
            outlineOpen={outlineOpen}
            onToggleOutline={() => setOutlineOpen((v) => !v)}
            hasOutline={outlineItems.length > 0}
            backlinksOpen={backlinksOpen}
            tagsOpen={tagsOpen}
            onToggleBacklinks={() => setBacklinksOpen((v) => !v)}
            onToggleTags={() => setTagsOpen((v) => !v)}
            onOpenGraph={() => setGraphOpen(true)}
            onCopyBlockLink={() => editor?.commands.copyBlockLink()}
            spellcheck={spellcheck}
            onToggleSpellcheck={() => setSpellcheck((v) => !v)}
            aiOpen={aiOpen}
            aiPanelAvailable={!dockedEditor}
            onToggleAi={() => setAiOpen((v) => !v)}
            onAiPreset={askSendNow}
            sourceMode={sourceMode}
            redactEnabled={redactEnabled}
            onToggleRedact={(on) => {
              setRedactEnabled(on)
              localStorage.setItem('mdapp.redact', on ? '1' : '0')
            }}
          />
          {status === 'loading' && (
            <div className="center-note">
              <img src={bootLogo} className="boot-logo" alt="" aria-hidden="true" />
              {t('loading')}
            </div>          )}
          <div className="editor-body-row">
            {outlineOpen && (
              <OutlinePane
                items={outlineItems}
                onJump={jumpToOutline}
                width={outlineWidth}
                onResize={setOutlineWidth}
              />
            )}
            {backlinksOpen && !sourceMode && (
              <BacklinksPane
                path={filePath}
                onOpen={(path) => void window.markdownApi.openSourcePath(path)}
              />
            )}
            {tagsOpen && !sourceMode && (
              <TagsPane onOpen={(path) => void window.markdownApi.openSourcePath(path)} />
            )}
            <div className="app-content">
              {diskNotice && (
                <div className="disk-notice" role="status">
                  <span>{t(diskNotice === 'changed' ? 'diskChangedMsg' : 'diskConflictMsg')}</span>
                  <button type="button" onClick={() => void reloadNow()}>
                    {t('diskReload')}
                  </button>
                  <button type="button" onClick={diskNotice === 'changed' ? keepMine : overwriteNow}>
                    {t(diskNotice === 'changed' ? 'diskKeepMine' : 'diskOverwrite')}
                  </button>
                </div>
              )}
              {showFind && findTarget && (
                <FindPanel target={findTarget} strings={findStrings} onClose={closeFind} focusRequest={findFocus} />
              )}
              <div className="editor-scroll" ref={scrollRef}>
                {sourceText !== null ? (
                  // full-bleed: a raw .txt/.json is a code surface, not a paper
                  // page — it fills the editor area edge to edge, no .doc-page
                  // width cap or margins
                  <div className="source-editor">
                    <PlainTextEditor
                      key={filePath ?? 'source'}
                      ref={plainSourceRef}
                      initialText={sourceText}
                      mode={filePath && /\.json$/i.test(filePath) ? 'json' : 'plain'}
                      onChange={onSourcePaneChange}
                      spellcheck={false}
                    />
                  </div>
                ) : (
                  <div
                  className="doc-page"
                  style={{
                    zoom: zoom / 100,
                    ...(mdPageWidthPx ? { '--md-page-width': `${mdPageWidthPx}px` } : {}),
                  }}
                >
                  {fmOpen && <FrontmatterPanel value={fmText} onChange={onFrontmatterChange} />}
                  <EditorContent editor={editor} />
                </div>
                )}
              </div>
              <footer className="status-bar">
                <div className="status-left">
                  {imageExportStatus && (
                    <span className="status-item status-export" role="status">
                      {t(imageExportStatus.key, imageExportStatus.params)}
                    </span>
                  )}
                  {fileName && <span className="status-item status-file">{fileName}</span>}
                  {fileName && docStats && (
                    <span className="status-item status-stats">
                      {t('statusWords', { n: docStats.words })} ·{' '}
                      {t('statusChars', {
                        n: docStats.chars,
                      })}
                    </span>
                  )}
                </div>
                <div className="status-right">
                  {statusText && (
                    <span className={`status-save status-${saveState}`}>{statusText}</span>
                  )}
                  {isJsonSource && (
                    <button
                      type="button"
                      className="zoom-btn status-format"
                      aria-label={t('formatJson')}
                      data-tip={`${t('formatJson')} (Alt+Shift+F)`}
                      onClick={formatSource}
                    >
                      {t('formatJson')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="zoom-btn"
                    aria-label={t('zoomOut')}
                    onClick={zoomOut}
                    disabled={zoom <= MIN_ZOOM}
                  >
                    −
                  </button>
                  <input
                    className="zoom-slider"
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={ZOOM_STEP}
                    value={Math.round(zoom)}
                    aria-label={t('zoom')}
                    onChange={(event) => setZoom(Number(event.target.value))}
                  />
                  <button
                    type="button"
                    className="zoom-btn"
                    aria-label={t('zoomIn')}
                    onClick={zoomIn}
                    disabled={zoom >= MAX_ZOOM}
                  >
                    +
                  </button>
                  <span className="zoom-value">{Math.round(zoom)}%</span>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </DockShell>
      {!sourceMode && (
        <SlashMenu ref={slashMenuRef} state={slashState} onDismiss={() => setSlashState(null)} />
      )}
      {!sourceMode && (
        <WikiSuggestMenu
          ref={wikiSuggestMenuRef}
          state={wikiSuggestState}
          onDismiss={() => setWikiSuggestState(null)}
        />
      )}
      <RedactMenu editor={editor} enabled={redactEnabled} />
      <ToastHost />
      {graphOpen && (
        <GraphView
          current={filePath}
          onClose={() => setGraphOpen(false)}
          onOpen={(path) => {
            setGraphOpen(false)
            void window.markdownApi.openSourcePath(path)
          }}
        />
      )}
      {imageHostOpen && (
        <ImageHostDialog onClose={() => setImageHostOpen(false)} onSaved={() => {}} />
      )}
      {viewImage && (
        <ImageViewer
          src={viewImage}
          labels={{
            zoomIn: t('zoomIn'),
            zoomOut: t('zoomOut'),
            actualSize: t('imageActualSize'),
            fitToWindow: t('imageFitWindow'),
            save: t('saveImageAs'),
            close: t('viewImage'),
          }}
          onClose={() => setViewImage(null)}
        />
      )}
      <TableMenu editor={editor} scrollRef={scrollRef} zoom={zoom} />
      {editor && status === 'ready' && (
        <AiAskPopover
          editor={editor}
          queueFull={editQueue.length >= EDIT_QUEUE_MAX}
          getItem={getQueueItem}
          onSendNow={askSendNow}
          onQueueAdd={queueAdd}
          onQueueUpdate={queueUpdate}
          onQueueRemove={queueRemove}
        />
      )}
    </div>
  )
}
