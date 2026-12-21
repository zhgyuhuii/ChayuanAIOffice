import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import {
  ChayuanAiMark,
  Dropdown,
  RibbonCollapseButton,
  RibbonEdgeScroll,
  RibbonExpandButton,
  useDismissablePopover,
  useRibbonCollapse,
} from '@chaoffice/ui'
import { useI18n } from '../i18n/locale'
import {
  MARKDOWN_THEME_IDS,
  type BuiltinMarkdownTheme,
  type MarkdownTheme,
  type UserMarkdownThemeInfo,
} from '../../shared/markdown-theme'
import type { MarkdownPageSize } from '../../shared/markdown-page'
import type { StringKey } from '../i18n/locale'
import { uiOp, type BlockType, type ListKind, type StylableMark } from '../editor/ops'
import { installRibbonFit } from './ribbon-fit'
import {
  IconBullets,
  IconCaret,
  IconHr,
  IconInlineCode,
  IconLink,
  IconNumbered,
  IconOutlineView,
  IconPageSize,
  IconPicture,
  IconCloudUpload,
  IconProperties,
  IconRedo,
  IconSave,
  IconSearch,
  IconEyeOff,
  IconSourceCode,
  IconBacklinks,
  IconBlockLink,
  IconTag,
  IconGraph,
  IconSpellcheck,
  IconTable,
  IconTaskList,
  IconUndo,
  IconPalette,
} from './icons'

interface Props {
  editor: Editor | null
  disabled: boolean
  dirty: boolean
  onSave: () => void
  onSaveAs: () => void
  /** Ask the model for a name, then open Save As with it prefilled */
  onNameWithAi: () => void
  onFind: () => void
  autoSave: boolean
  onToggleAutoSave: (on: boolean) => void
  imageEnabled: boolean
  onInsertImage: () => void
  /** open the image host configuration (chaoffice#388) */
  onImageHost: () => void
  frontmatterOpen: boolean
  onToggleFrontmatter: () => void
  /** the markdown source view, distinct from the .txt/.json `sourceMode` */
  sourceViewOpen: boolean
  onToggleSource: () => void
  outlineOpen: boolean
  onToggleOutline: () => void
  hasOutline: boolean
  backlinksOpen: boolean
  tagsOpen: boolean
  onToggleTags: () => void
  onToggleBacklinks: () => void
  onOpenGraph: () => void
  /** put a `[[Note#^id]]` for the block at the caret on the clipboard */
  onCopyBlockLink: () => void
  spellcheck: boolean
  onToggleSpellcheck: () => void
  mdTheme: MarkdownTheme
  onMarkdownTheme: (theme: MarkdownTheme) => void
  /** themes from CSS files in the themes folder (genoffice#3170) */
  userThemes?: UserMarkdownThemeInfo[]
  onOpenThemesFolder?: () => void
  mdPageSize: MarkdownPageSize
  onMarkdownPageSize: (size: MarkdownPageSize) => void
  aiOpen: boolean
  onToggleAi: () => void
  /** false while docked (the Home conversation is the chat surface then):
   *  hides the 察元AI entry, the panel's own entrance — P1 契约 */
  aiPanelAvailable?: boolean
  onAiPreset: (instruction: string) => void
  /**
   * A .txt/.json is edited as source, so every button that formats a block
   * document is hidden rather than left there to act on a document that does
   * not exist. Save, find, autosave and the AI panel still apply.
   */
  sourceMode?: boolean
  /** source mode: history lives in CodeMirror, not the TipTap editor */
  sourceHistory?: { canUndo: boolean; canRedo: boolean; undo(): void; redo(): void }
  /** withheld spans: right-click a selection to hide it from the model */
  redactEnabled: boolean
  onToggleRedact: (on: boolean) => void
}

type BlockStyle = 'paragraph' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'quote' | 'codeBlock'

const STYLE_LABEL: Record<BlockStyle, StringKey> = {
  paragraph: 'styleParagraph',
  h1: 'styleH1',
  h2: 'styleH2',
  h3: 'styleH3',
  h4: 'styleH4',
  h5: 'styleH5',
  h6: 'styleH6',
  quote: 'styleQuote',
  codeBlock: 'styleCodeBlock',
}

function applyBlockStyle(editor: Editor, style: BlockStyle): void {
  const type: BlockType =
    style === 'quote'
      ? 'blockquote'
      : style === 'paragraph' || style === 'codeBlock'
        ? style
        : 'heading'
  const level = type === 'heading' ? Number(style.slice(1)) : undefined
  uiOp(editor, { op: 'setBlockType', target: 'selection', type, ...(level ? { level } : {}) })
}

const toggleStyle = (editor: Editor | null, style: StylableMark) =>
  editor && uiOp(editor, { op: 'setStyle', target: 'selection', style, mode: 'toggle' })

const toggleList = (editor: Editor | null, list: ListKind) =>
  editor && uiOp(editor, { op: 'toggleList', target: 'selection', list })

/** doc + sparkle / pen + sparkle / lines + sparkle, same glyphs as the docs ribbon */
const MARKDOWN_THEME_LABELS: Record<Exclude<BuiltinMarkdownTheme, 'default'>, string> = {
  'notion-light': 'Notion Light',
  'notion-dark': 'Notion Dark',
  'drake-dark': 'Drake Dark',
  blubook: 'Blubook',
  nord: 'Nord',
  newsprint: 'Newsprint',
}

/** Paper theme picker: a ribbon button with a small theme list. Selecting a
 *  theme persists through the caller and re-scopes the paper via
 *  data-markdown-theme (see markdown-themes.css). */
function ThemePicker({
  mdTheme,
  disabled,
  onPick,
  userThemes = [],
  onOpenFolder,
}: {
  mdTheme: MarkdownTheme
  disabled?: boolean
  onPick: (theme: MarkdownTheme) => void
  userThemes?: UserMarkdownThemeInfo[]
  onOpenFolder?: () => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  useDismissablePopover(open, () => setOpen(false), {
    inside: () => [wrapRef.current],
  })
  return (
    <div className="md-theme-wrap" ref={wrapRef}>
      <BigBtn
        title={t('mdThemeTitle')}
        label={t('mdThemeTitle')}
        active={open}
        disabled={disabled}
        caret
        onClick={() => setOpen((v) => !v)}
      >
        <IconPalette size={BIG_ICON} />
      </BigBtn>
      {open && (
        <div className="md-theme-menu" role="menu" aria-label={t('mdThemeTitle')}>
          {(
            [
              'default',
              ...MARKDOWN_THEME_IDS.filter((id) => id !== 'default'),
            ] as BuiltinMarkdownTheme[]
          ).map((id) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={mdTheme === id}
              className={`md-theme-item${mdTheme === id ? ' on' : ''}`}
              onClick={() => {
                setOpen(false)
                if (id !== mdTheme) onPick(id)
              }}
            >
              {id === 'default' ? t('mdThemeDefault') : MARKDOWN_THEME_LABELS[id]}
              {mdTheme === id && <span className="md-theme-check">✓</span>}
            </button>
          ))}
          {userThemes.length > 0 && (
            <div className="md-theme-section" role="presentation">
              {t('mdThemeUserSection')}
            </div>
          )}
          {userThemes.map((theme) => (
            <button
              key={theme.id}
              type="button"
              role="menuitemradio"
              aria-checked={mdTheme === theme.id}
              className={`md-theme-item${mdTheme === theme.id ? ' on' : ''}`}
              onClick={() => {
                setOpen(false)
                if (theme.id !== mdTheme) onPick(theme.id)
              }}
            >
              {theme.name}
              {mdTheme === theme.id && <span className="md-theme-check">✓</span>}
            </button>
          ))}
          {onOpenFolder && (
            <>
              <div className="md-theme-sep" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="md-theme-action"
                onClick={() => {
                  setOpen(false)
                  onOpenFolder()
                }}
              >
                {t('mdThemeOpenFolder')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Page geometry (genoffice#2950): the reading width follows the picked sheet and the
    PDF export prints on it. 'auto' keeps the stock reading width. */
function PageSizePicker({
  mdPageSize,
  disabled,
  onPick,
}: {
  mdPageSize: MarkdownPageSize
  disabled?: boolean
  onPick: (size: MarkdownPageSize) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  useDismissablePopover(open, () => setOpen(false), {
    inside: () => [wrapRef.current],
  })
  const items: Array<{ id: MarkdownPageSize; label: string }> = [
    { id: 'auto', label: t('mdPageSizeAuto') },
    { id: 'a4', label: `A4 · ${t('mdPageSizePortrait')}` },
    { id: 'a4-landscape', label: `A4 · ${t('mdPageSizeLandscape')}` },
    { id: 'letter', label: `Letter · ${t('mdPageSizePortrait')}` },
    { id: 'letter-landscape', label: `Letter · ${t('mdPageSizeLandscape')}` },
  ]
  return (
    <div className="md-theme-wrap" ref={wrapRef}>
      <BigBtn
        title={t('mdPageSizeTitle')}
        label={t('mdPageSizeTitle')}
        active={open}
        disabled={disabled}
        caret
        onClick={() => setOpen((v) => !v)}
      >
        <IconPageSize size={BIG_ICON} />
      </BigBtn>
      {open && (
        <div className="md-theme-menu" role="menu" aria-label={t('mdPageSizeTitle')}>
          {items.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={mdPageSize === id}
              className={`md-theme-item${mdPageSize === id ? ' on' : ''}`}
              onClick={() => {
                setOpen(false)
                if (id !== mdPageSize) onPick(id)
              }}
            >
              {label}
              {mdPageSize === id && <span className="md-theme-check">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function IconBtn({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`rb-btn${active ? ' active' : ''}`}
      data-tip={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** glyph sizes of the two captioned forms, as on the Docs ribbon */
const BIG_ICON = 22
const SMALL_ICON = 16

/**
 * A big button: the glyph on its plate, the name under it. The suite's default
 * form for a command. `caret` marks one that opens a menu; the chevron stands
 * beside the glyph, on the same plate.
 */
function BigBtn({
  title,
  label,
  active,
  disabled,
  caret,
  onClick,
  children,
}: {
  title: string
  label: string
  active?: boolean
  disabled?: boolean
  caret?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`rb-big${active ? ' active' : ''}`}
      data-tip={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <span className="rb-big-icon">
        {children}
        {caret && <IconCaret size={8} />}
      </span>
      <span>{label}</span>
    </button>
  )
}

/**
 * A small button with its name beside the glyph, stacked two or three to a
 * column: the form the Docs, Sheets and Slides ribbons give secondary commands.
 */
function SmallBtn({
  title,
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`rb-small${active ? ' active' : ''}`}
      data-tip={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
      <span className="rb-small-label">{label}</span>
    </button>
  )
}

export function Ribbon({
  editor,
  disabled,
  dirty,
  aiOpen,
  aiPanelAvailable,
  onToggleAi,
  onSave,
  onSaveAs,
  onNameWithAi,
  onFind,
  autoSave,
  onToggleAutoSave,
  imageEnabled,
  onInsertImage,
  onImageHost,
  frontmatterOpen,
  onToggleFrontmatter,
  sourceViewOpen,
  onToggleSource,
  outlineOpen,
  onToggleOutline,
  hasOutline,
  backlinksOpen,
  tagsOpen,
  onToggleTags,
  onToggleBacklinks,
  onOpenGraph,
  onCopyBlockLink,
  spellcheck,
  onToggleSpellcheck,
  mdTheme,
  onMarkdownTheme,
  userThemes,
  onOpenThemesFolder,
  mdPageSize,
  onMarkdownPageSize,
  sourceMode = false,
  sourceHistory,
  redactEnabled,
  onToggleRedact,
}: Props) {
  const { t } = useI18n()
  const collapse = useRibbonCollapse('mdapp.ribbonCollapsed', {
    collapse: t('ribbonCollapse'),
    expand: t('ribbonExpand'),
  })
  // a narrow window takes spacing, then the big captions, before the band scrolls
  const ribbonRoot = collapse.rootRef
  useEffect(() => {
    const root = ribbonRoot.current
    return root ? installRibbonFit(root) : undefined
  }, [ribbonRoot])

  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const linkInputRef = useRef<HTMLInputElement>(null)
  const linkAnchorRef = useRef<HTMLSpanElement>(null)

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null
      const style: BlockStyle = e.isActive('codeBlock')
        ? 'codeBlock'
        : e.isActive('blockquote')
          ? 'quote'
          : e.isActive('heading')
            ? (`h${e.getAttributes('heading').level}` as BlockStyle)
            : 'paragraph'
      return {
        style,
        empty: e.isEmpty,
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        strike: e.isActive('strike'),
        highlight: e.isActive('highlight'),
        code: e.isActive('code'),
        link: e.isActive('link'),
        bullet: e.isActive('bulletList'),
        ordered: e.isActive('orderedList'),
        task: e.isActive('taskList'),
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      }
    },
  })

  useEffect(() => {
    if (linkOpen) linkInputRef.current?.focus()
  }, [linkOpen])

  useDismissablePopover(linkOpen, () => setLinkOpen(false), {
    inside: () => [linkAnchorRef.current],
  })

  // editor-shaped commands stand down while the pane hides the selection;
  // Save As never does, and Find only while the source view hides its target
  const off = disabled || sourceMode || sourceViewOpen || !editor || !state
  const findOff = disabled || sourceViewOpen

  const openLink = () => {
    if (!editor) return
    setLinkUrl(String(editor.getAttributes('link').href ?? ''))
    setLinkOpen((v) => !v)
  }

  const applyLink = () => {
    if (!editor) return
    uiOp(editor, { op: 'setLink', target: 'selection', href: linkUrl.trim() || null })
    setLinkOpen(false)
  }

  // 20px inline-row rendering, same as the docs toolbar these icons come from
  // (pinned stroke paints 1.5px at this size per the suite-wide icon rules)
  const ICON = 20

  return (
    <div className={`ribbon ${collapse.rootClass}`} ref={collapse.rootRef}>
      {/* quick-access row above the toolbar (save / undo / redo / autosave), same as the docs QAT row */}
      <div className="ribbon-tabs">
        <button
          type="button"
          className="qa-btn"
          data-tip={t('save')}
          aria-label={t('save')}
          disabled={disabled || !dirty}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSave}
        >
          <IconSave size={16} />
        </button>
        <button
          type="button"
          className="qa-btn qa-save-as"
          data-tip={t('saveAs')}
          aria-label={t('saveAs')}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSaveAs}
        >
          {t('saveAs')}
        </button>
        <button
          type="button"
          className="qa-btn qa-name-with-ai"
          data-tip={t('aiNameFile')}
          aria-label={t('aiNameFile')}
          disabled={off}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onNameWithAi}
        >
          {t('aiNameFile')}
        </button>
        <button
          type="button"
          className="qa-btn"
          data-tip={t('undo')}
          aria-label={t('undo')}
          disabled={sourceHistory ? !sourceHistory.canUndo : off || !state?.canUndo}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            sourceHistory ? sourceHistory.undo() : editor?.chain().focus().undo().run()
          }
        >
          <IconUndo size={16} />
        </button>
        <button
          type="button"
          className="qa-btn"
          data-tip={t('redo')}
          aria-label={t('redo')}
          disabled={sourceHistory ? !sourceHistory.canRedo : off || !state?.canRedo}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            sourceHistory ? sourceHistory.redo() : editor?.chain().focus().redo().run()
          }
        >
          <IconRedo size={16} />
        </button>
        <button
          type="button"
          className="qa-btn qa-find"
          data-tip={t('findTip')}
          aria-label={t('findTip')}
          disabled={findOff}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onFind}
        >
          <IconSearch size={16} />
        </button>
        <label className={`autosave-toggle${autoSave ? ' on' : ''}`} data-tip={t('autoSaveTip')}>
          <span className="autosave-knob" />
          <span className="autosave-text">{t('autoSave')}</span>
          <input
            type="checkbox"
            checked={autoSave}
            onChange={(e) => onToggleAutoSave(e.target.checked)}
          />
        </label>
        <RibbonExpandButton state={collapse} label={t('ribbonExpand')} />
      </div>

      <div className="ribbon-body" data-ribbon-body="">
        {/* ---- 察元 AI (first slot: opens/closes the conversation panel; applies
            in source mode too, like save/find/autosave) ---- */}
        {aiPanelAvailable !== false && (
          <div className="ribbon-group">
            <div className="ribbon-group-items">
              <button
                type="button"
                className={`rb-big ai-entry${aiOpen ? ' active' : ''}`}
                data-tip={t('aiOpenAssistant')}
                aria-pressed={aiOpen}
                onMouseDown={(e) => e.preventDefault()}
                onClick={onToggleAi}
              >
                <span className="rb-big-icon">
                  <ChayuanAiMark size={26} />
                </span>
                <span>察元 AI</span>
              </button>
            </div>
          </div>
        )}

        <div className="rb-sep" />

        {/* text format: the two icon rows of a Home tab's font group. Block
            level on top (the style field and the lists), inline marks under it. */}
        {!sourceMode && (
          <div className="ribbon-group">
            <div className="ribbon-group-items">
              <div className="rb-rows">
                <div className="rb-row">
                  <Dropdown
                    className="rb-style"
                    value={state?.style ?? 'paragraph'}
                    disabled={off}
                    options={(Object.keys(STYLE_LABEL) as BlockStyle[]).map((s) => ({
                      value: s,
                      label: t(STYLE_LABEL[s]),
                    }))}
                    onPick={(s) => editor && applyBlockStyle(editor, s)}
                  />
                  <IconBtn
                    title={t('bulletList')}
                    active={state?.bullet}
                    disabled={off}
                    onClick={() => toggleList(editor, 'bullet')}
                  >
                    <IconBullets size={ICON} />
                  </IconBtn>
                  <IconBtn
                    title={t('orderedList')}
                    active={state?.ordered}
                    disabled={off}
                    onClick={() => toggleList(editor, 'ordered')}
                  >
                    <IconNumbered size={ICON} />
                  </IconBtn>
                  <IconBtn
                    title={t('taskList')}
                    active={state?.task}
                    disabled={off}
                    onClick={() => toggleList(editor, 'task')}
                  >
                    <IconTaskList size={ICON} />
                  </IconBtn>
                </div>
                <div className="rb-row">
                  <IconBtn
                    title={t('bold')}
                    active={state?.bold}
                    disabled={off}
                    onClick={() => toggleStyle(editor, 'bold')}
                  >
                    <b>B</b>
                  </IconBtn>
                  <IconBtn
                    title={t('italic')}
                    active={state?.italic}
                    disabled={off}
                    onClick={() => toggleStyle(editor, 'italic')}
                  >
                    <i>I</i>
                  </IconBtn>
                  <IconBtn
                    title={t('strike')}
                    active={state?.strike}
                    disabled={off}
                    onClick={() => toggleStyle(editor, 'strike')}
                  >
                    <s>ab</s>
                  </IconBtn>
                  <IconBtn
                    title={t('highlight')}
                    active={state?.highlight}
                    disabled={off}
                    onClick={() => toggleStyle(editor, 'highlight')}
                  >
                    <mark>ab</mark>
                  </IconBtn>
                  <IconBtn
                    title={t('inlineCode')}
                    active={state?.code}
                    disabled={off}
                    onClick={() => toggleStyle(editor, 'code')}
                  >
                    <IconInlineCode size={ICON} />
                  </IconBtn>
                  <span className="rb-link-anchor" ref={linkAnchorRef}>
                    <IconBtn
                      title={t('link')}
                      active={state?.link}
                      disabled={off}
                      onClick={openLink}
                    >
                      <IconLink size={ICON} />
                    </IconBtn>
                    {linkOpen && (
                      <span className="rb-link-pop" onMouseDown={(e) => e.stopPropagation()}>
                        <input
                          ref={linkInputRef}
                          value={linkUrl}
                          placeholder={t('linkPlaceholder')}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && linkUrl.trim()) applyLink()
                            if (e.key === 'Escape') setLinkOpen(false)
                          }}
                        />
                        <button type="button" disabled={!linkUrl.trim()} onClick={applyLink}>
                          {t('linkApply')}
                        </button>
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {!sourceMode && <div className="rb-sep" />}

        {/* insert: captioned big buttons, as on the Docs, Slides and HTML bands */}
        {!sourceMode && (
          <div className="ribbon-group">
            <div className="ribbon-group-items">
              <BigBtn
                title={t('insertTable')}
                label={t('capTable')}
                disabled={off}
                onClick={() => editor && uiOp(editor, { op: 'insertTable', after: 'selection' })}
              >
                <IconTable size={BIG_ICON} />
              </BigBtn>
              <BigBtn
                title={t('insertImage')}
                label={t('capImage')}
                disabled={off || !imageEnabled}
                onClick={onInsertImage}
              >
                <IconPicture size={BIG_ICON} />
              </BigBtn>
              <BigBtn
                title={t('insertHr')}
                label={t('insertHr')}
                disabled={off}
                onClick={() =>
                  editor && uiOp(editor, { op: 'insertHorizontalRule', after: 'selection' })
                }
              >
                <IconHr size={BIG_ICON} />
              </BigBtn>
            </div>
          </div>
        )}

        {!sourceMode && <div className="rb-sep" />}

        {/* view: the source view is a mode of the whole pane (a big button, as
            on the HTML band); the outline and the properties are panes shown
            beside the page (a small pair, as Docs' navigation pane) */}
        {!sourceMode && (
          <div className="ribbon-group">
            <div className="ribbon-group-items">
              <BigBtn
                title={t('sourceView')}
                label={t('sourceView')}
                active={sourceViewOpen}
                disabled={disabled}
                onClick={onToggleSource}
              >
                <IconSourceCode size={BIG_ICON} />
              </BigBtn>
              <div className="rb-col rb-pair">
                <SmallBtn
                  title={t('outline')}
                  label={t('outline')}
                  active={outlineOpen}
                  disabled={disabled || (!hasOutline && !outlineOpen)}
                  onClick={onToggleOutline}
                >
                  <IconOutlineView size={SMALL_ICON} />
                </SmallBtn>
                <SmallBtn
                  title={t('fmProperties')}
                  label={t('fmProperties')}
                  active={frontmatterOpen}
                  disabled={disabled}
                  onClick={onToggleFrontmatter}
                >
                  <IconProperties size={SMALL_ICON} />
                </SmallBtn>
              </div>
            </div>
          </div>
        )}

        {!sourceMode && <div className="rb-sep" />}

        {/* notes: what links this note to the others */}
        {!sourceMode && (
          <div className="ribbon-group">
            <div className="ribbon-group-items">
              <div className="rb-col rb-pair">
                <SmallBtn
                  title={t('backlinks')}
                  label={t('backlinks')}
                  active={backlinksOpen}
                  disabled={disabled}
                  onClick={onToggleBacklinks}
                >
                  <IconBacklinks size={SMALL_ICON} />
                </SmallBtn>
                <SmallBtn
                  title={t('tags')}
                  label={t('tags')}
                  active={tagsOpen}
                  disabled={disabled}
                  onClick={onToggleTags}
                >
                  <IconTag size={SMALL_ICON} />
                </SmallBtn>
              </div>
              <div className="rb-col rb-pair">
                <SmallBtn
                  title={t('graph')}
                  label={t('graph')}
                  disabled={disabled}
                  onClick={onOpenGraph}
                >
                  <IconGraph size={SMALL_ICON} />
                </SmallBtn>
                <SmallBtn
                  title={t('blockLink')}
                  label={t('blockLink')}
                  disabled={off}
                  onClick={onCopyBlockLink}
                >
                  <IconBlockLink size={SMALL_ICON} />
                </SmallBtn>
              </div>
            </div>
          </div>
        )}

        {!sourceMode && <div className="rb-sep" />}

        {/* options: switches and one settings dialog, three small rows. Not the
            band's last group: its bottom row would stand in the corner the collapse
            chevron owns, where a big button's caption ends above it. */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            <div className="rb-col">
              <SmallBtn
                title={t('spellcheck')}
                label={t('spellcheck')}
                active={spellcheck}
                disabled={disabled}
                onClick={onToggleSpellcheck}
              >
                <IconSpellcheck size={SMALL_ICON} />
              </SmallBtn>
              {!sourceMode && (
                <SmallBtn
                  title={t('redactEnable')}
                  label={t('capRedact')}
                  active={redactEnabled}
                  disabled={disabled}
                  onClick={() => onToggleRedact(!redactEnabled)}
                >
                  <IconEyeOff size={SMALL_ICON} />
                </SmallBtn>
              )}
              {!sourceMode && (
                <SmallBtn
                  title={t('imageHostTitle')}
                  label={t('imageHostTitle')}
                  onClick={onImageHost}
                >
                  <IconCloudUpload size={SMALL_ICON} />
                </SmallBtn>
              )}
            </div>
          </div>
        </div>

        <div className="rb-sep" />

        {/* page: captioned drop-downs, as Theme and Paper Size on the Sheets band */}
        <div className="ribbon-group">
          <div className="ribbon-group-items">
            <ThemePicker
              mdTheme={mdTheme}
              disabled={disabled || sourceMode || sourceViewOpen}
              onPick={onMarkdownTheme}
              userThemes={userThemes}
              onOpenFolder={onOpenThemesFolder}
            />
            <PageSizePicker
              mdPageSize={mdPageSize}
              disabled={disabled || sourceMode || sourceViewOpen}
              onPick={onMarkdownPageSize}
            />
          </div>
        </div>
      </div>
      <RibbonEdgeScroll />
      <RibbonCollapseButton state={collapse} label={t('ribbonCollapse')} />
    </div>
  )
}
