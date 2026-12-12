// LOCAL(R51): MathType 式公式编辑器——符号（运算符/关系/箭头/希腊字母）、模板、
// 常用公式三个页签，下方是 LaTeX 源码与实时预览。它是画布上的浮层（绝对定位，
// left/top 由 formulaEditorStyle 内联给出），公式对象本身边改边预览（草稿由 App
// 持有，取消即回滚）。面板上的每个按钮画的是该条目的引擎渲染图。
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { Icon } from '../icons'
import { findSlot, insertSnippet, naturalSize } from './edit'
import { useFormula, type FormulaBox } from './mathjax'
import {
  FORMULA_PRESETS,
  palettePreview,
  STRUCTURE_SECTIONS,
  SYMBOL_SECTIONS,
  type FormulaPreset,
  type PaletteItem,
  type PaletteSection,
} from './palettes'
import { FormulaSvg } from './FormulaSvg'

type Translate = (en: string, cn: string) => string
type Tab = 'symbols' | 'templates' | 'common'
const TABS: ReadonlyArray<{ id: Tab; name: [string, string] }> = [
  { id: 'symbols', name: ['Symbols', '符号'] },
  { id: 'templates', name: ['Templates', '模板'] },
  { id: 'common', name: ['Common formulas', '常用公式'] },
]
/** the font size the palette tiles are drawn at, in px */
const TILE_FONT = 21
/** the room a rendered item has inside one tile (see .formula-key in formula.css) */
const TILE_ROOM = { width: 64, height: 28 }
/** an item wider than one cell takes two (grid-column: span 2) */
const CELL = 36

function PaletteKey({
  item,
  onPick,
  t,
}: {
  item: PaletteItem
  onPick: (latex: string) => void
  t: Translate
}) {
  // the tile shows the item as the engine draws it; the text glyph only until then
  const result = useFormula(palettePreview(item.latex))
  const raw = result?.viewBox
  const shown = raw ? tileSize(raw) : null
  const label = t(item.name[0], item.name[1])
  return (
    <button
      type="button"
      className={`formula-key${shown && shown.width > CELL - 4 ? ' is-wide' : ''}`}
      title={`${label}  ${item.latex}`}
      aria-label={`${label} (${item.latex})`}
      onClick={() => onPick(item.latex)}
    >
      {shown && result?.body ? (
        <FormulaSvg formula={result} width={shown.width} height={shown.height} />
      ) : (
        item.glyph
      )}
    </button>
  )
}

/** the item's box on a tile: scaled down to fit, never blown up */
function tileSize(viewBox: FormulaBox) {
  const scale = Math.min(
    1,
    TILE_ROOM.width / ((viewBox.width / 1000) * TILE_FONT),
    TILE_ROOM.height / ((viewBox.height / 1000) * TILE_FONT),
  )
  return {
    width: Math.max(8, ((viewBox.width / 1000) * TILE_FONT * scale) | 0),
    height: Math.max(8, ((viewBox.height / 1000) * TILE_FONT * scale) | 0),
  }
}

function PaletteGrid({
  section,
  onPick,
  t,
}: {
  section: PaletteSection
  onPick: (latex: string) => void
  t: Translate
}) {
  return (
    <div className="formula-group">
      <div className="formula-group-name">{t(section.name[0], section.name[1])}</div>
      <div className="formula-grid">
        {section.items.map((item) => (
          <PaletteKey key={item.latex} item={item} onPick={onPick} t={t} />
        ))}
      </div>
    </div>
  )
}

function PresetButton({
  preset,
  onPick,
  t,
}: {
  preset: FormulaPreset
  onPick: (latex: string) => void
  t: Translate
}) {
  const result = useFormula(preset.latex)
  // the preview is scaled to fit a fixed tile
  const raw = result?.viewBox
  const scale = raw
    ? Math.min(1.5, 36 / ((raw.height / 1000) * 20), 176 / ((raw.width / 1000) * 20))
    : 1
  return (
    <button
      type="button"
      className="formula-preset"
      title={`${t(preset.name[0], preset.name[1])}  ${preset.latex}`}
      aria-label={t(preset.name[0], preset.name[1])}
      onClick={() => onPick(preset.latex)}
    >
      {raw && result.body ? (
        <FormulaSvg
          formula={result}
          width={Math.max(18, ((raw.width / 1000) * 20 * scale) | 0)}
          height={Math.max(14, ((raw.height / 1000) * 20 * scale) | 0)}
        />
      ) : (
        <span className="formula-preset-name">{t(preset.name[0], preset.name[1])}</span>
      )}
    </button>
  )
}

export function FormulaEditor({
  latex,
  style,
  t,
  onChange,
  onSize,
  onApply,
  onCancel,
  onDelete,
}: {
  /** live LaTeX of the formula being edited */
  latex: string
  style?: CSSProperties
  t: Translate
  onChange(latex: string): void
  /** the formula's natural box for the current LaTeX */
  onSize(width: number, height: number): void
  onApply(): void
  onCancel(): void
  onDelete(): void
}) {
  // an engine failure remembered for this LaTeX is not final in here: ask again
  const result = useFormula(latex, true)
  const input = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<Tab>('symbols')
  // kept in a ref so the size effect only re-runs when a new conversion lands
  const sizing = useRef(onSize)
  sizing.current = onSize
  useEffect(() => {
    if (result?.viewBox) {
      const size = naturalSize(result.viewBox)
      sizing.current(size.width, size.height)
    }
  }, [result])
  useEffect(() => {
    input.current?.focus()
  }, [])
  // where the caret belongs once the text of the last palette pick is in the field
  const [pendingCaret, setPendingCaret] = useState<{ start: number; end: number } | null>(null)
  // placed right after the commit, on the same tick: a frame callback never fires
  // while the tab is hidden, and the caret would stay at the end of the text
  useLayoutEffect(() => {
    if (!pendingCaret) return
    input.current?.focus()
    input.current?.setSelectionRange(pendingCaret.start, pendingCaret.end)
  }, [latex, pendingCaret])

  function insert(snippet: string) {
    const field = input.current
    const next = insertSnippet(
      latex,
      field
        ? { start: field.selectionStart, end: field.selectionEnd }
        : { start: latex.length, end: latex.length },
      snippet,
    )
    onChange(next.latex)
    setPendingCaret(next.caret)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      return
    }
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      if (!result?.error) onApply()
      return
    }
    // Tab walks to the next empty slot of a template, like MathType's slot cycling
    if (
      event.key === 'Tab' &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const field = event.currentTarget
      const at = findSlot(latex, field.selectionEnd)
      if (at >= 0) {
        event.preventDefault()
        field.setSelectionRange(at + 1, at + 1)
      }
    }
  }

  // preview box: the formula at a readable scale, never wider than the editor
  const raw = result?.viewBox
  const previewScale = raw
    ? Math.min(1.6, 64 / ((raw.height / 1000) * 20), 360 / ((raw.width / 1000) * 20))
    : 1
  const empty = !latex.trim()
  const title = t('Insert formula', '插入公式')

  return (
    <section className="panel formula-editor chrome" role="dialog" aria-label={title} style={style}>
      <div className="panel-heading">
        <strong>{title}</strong>
        <button
          className="icon-button"
          type="button"
          title={t('Close', '关闭')}
          aria-label={t('Close', '关闭')}
          onClick={onCancel}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="formula-tabs" role="tablist">
        {TABS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`formula-tab${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
          >
            {t(name[0], name[1])}
          </button>
        ))}
      </div>
      <div className="formula-palette">
        {tab === 'symbols' &&
          SYMBOL_SECTIONS.map((section) => (
            <PaletteGrid key={section.id} section={section} onPick={insert} t={t} />
          ))}
        {tab === 'templates' &&
          STRUCTURE_SECTIONS.map((section) => (
            <PaletteGrid key={section.id} section={section} onPick={insert} t={t} />
          ))}
        {tab === 'common' && (
          <div className="formula-group">
            <div className="formula-group-name">{t('Common formulas', '常用公式')}</div>
            <div className="formula-gallery">
              {FORMULA_PRESETS.map((preset) => (
                <PresetButton key={preset.latex} preset={preset} onPick={insert} t={t} />
              ))}
            </div>
          </div>
        )}
      </div>
      <textarea
        ref={input}
        className="formula-input"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        maxLength={4000}
        rows={2}
        aria-label={t('LaTeX source', 'LaTeX 源码')}
        placeholder={t('Type LaTeX here, or pick symbols above', '在此输入 LaTeX，或点击上方符号')}
        value={latex}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <div
        className={`formula-preview${result?.error ? ' has-error' : ''}${empty ? ' is-empty' : ''}`}
        aria-live="polite"
      >
        {empty ? (
          <span className="formula-preview-hint">{t('Formula preview', '公式预览')}</span>
        ) : result?.error ? (
          <>
            {/* the engine's own failure reads differently from a verdict on the input */}
            <strong>
              {result.unavailable
                ? t('The formula engine is unavailable', '公式引擎不可用')
                : t('This formula has a syntax error', '公式有语法错误')}
            </strong>
            <span className="formula-preview-reason">{result.error}</span>
          </>
        ) : raw && result.body ? (
          <FormulaSvg
            formula={result}
            width={Math.max(16, ((raw.width / 1000) * 20 * previewScale) | 0)}
            height={Math.max(12, ((raw.height / 1000) * 20 * previewScale) | 0)}
          />
        ) : (
          <span className="formula-preview-hint">{t('Rendering…', '渲染中…')}</span>
        )}
      </div>
      <div className="formula-actions">
        <button className="formula-delete" type="button" onClick={onDelete}>
          <Icon name="trash" />
          {t('Delete', '删除')}
        </button>
        <button className="formula-cancel" type="button" onClick={onCancel}>
          {t('Cancel', '取消')}
        </button>
        <button
          className="primary"
          type="button"
          disabled={Boolean(result?.error)}
          onClick={onApply}
        >
          {t('Apply', '应用')}
        </button>
      </div>
    </section>
  )
}
