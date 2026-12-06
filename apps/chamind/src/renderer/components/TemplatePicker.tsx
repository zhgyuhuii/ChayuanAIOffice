// src/renderer/components/TemplatePicker.tsx
// 「新建」模板弹窗（收割反馈 2026-12-04）：只保留模板区本身——分类胶囊 + 搜索 +
// 基础结构骨架 + 按分类分节的场景模板；没有启动台左栏（新建/最近打开/打开本地都不在
// 这里）。点选任意卡片即建图并关闭弹窗，进入编辑页。
//
// 1205/2.md 用户实测「新建时模板少了」「不能分组折叠显示关键模板」「模板显示的很多是黑色的色块」：
// - 模板 62 → 92 套（数据在 theme.ts）
// - 「全部」页按 骨架族 × 8 + 场景分类 × 8 分组：组头可折叠；场景组默认只露关键 4 套，
//   组尾一键展开全量；折叠 / 展开状态本地持久化；搜索时无视折叠
// - 缩略图改真实布局渲染（template-thumb.tsx），不再有深色块和撞脸
// - 焦点落在弹窗外时 Esc 也能关（此前只有遮罩内 onKeyDown，点到非输入区域后 Esc 失效）

import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { ALL_SKELETONS, SCENARIO_TEMPLATES, type SkeletonPreset, type TemplatePreset } from '../chamind/theme'
import { BlankThumbSvg, TemplateThumbSvg, sampleSheetOfSkeleton, sampleSheetOfTemplate } from '../chamind/template-thumb'
import { useT } from '../i18n/locale'
import { skeletonName, templateName, tplCategoryLabel, tplFamilyLabel } from '../i18n/catalog'

const CATS = [
  { key: 'all' },
  { key: 'business' },
  { key: 'education' },
  { key: 'project' },
  { key: 'analysis' },
  { key: 'dev' },
  { key: 'marketing' },
  { key: 'personal' },
  { key: 'brainstorm' },
] as const

type CatKey = (typeof CATS)[number]['key']

/** 骨架族（「全部」页的骨架分组；key 与 SkeletonPreset.kind 同谱，表格族合并树表与矩阵） */
const SKELETON_GROUPS = [
  { key: 'mindmap' },
  { key: 'logic' },
  { key: 'brace' },
  { key: 'orgchart' },
  { key: 'tree' },
  { key: 'fishbone' },
  { key: 'timeline' },
  { key: 'table' },
] as const

/** 场景组默认露出的关键模板数 */
const KEY_COUNT = 4
const UI_STORAGE = 'chamind.tplUi.v1'

interface GalleryUi {
  /** 折叠（只留组头）的组 */
  collapsed: string[]
  /** 展开到全量的场景组 */
  expanded: string[]
}

function loadUi(): GalleryUi {
  try {
    const raw = localStorage.getItem(UI_STORAGE)
    const parsed = raw ? (JSON.parse(raw) as Partial<GalleryUi>) : {}
    return {
      collapsed: Array.isArray(parsed.collapsed) ? parsed.collapsed : [],
      expanded: Array.isArray(parsed.expanded) ? parsed.expanded : [],
    }
  } catch {
    return { collapsed: [], expanded: [] }
  }
}

export interface TemplatePickerProps {
  onPickSkeleton: (preset: SkeletonPreset) => void
  onPickTemplate: (preset: TemplatePreset) => void
  /** 首卡的「空白导图」：标准骨架 + 默认配色 */
  onPickBlank: () => void
}

function Chevron({ open }: { open: boolean }): ReactElement {
  return (
    <svg className={'tpl-sec-chevron' + (open ? ' is-open' : '')} width="12" height="12" viewBox="0 0 12 12" aria-hidden>
      <path d="M4 2.5L8 6l-4 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 可折叠分组：组头（箭头 + 名称 + 数量）+ 内容 */
function Section(props: { title: string; count: number; collapsed: boolean; onToggle: () => void; children: ReactNode }): ReactElement {
  return (
    <section className="tpl-sec">
      <button type="button" className="tpl-sec-head" aria-expanded={!props.collapsed} onClick={props.onToggle}>
        <Chevron open={!props.collapsed} />
        <span className="tpl-sec-name">{props.title}</span>
        <span className="xm-sec-count">{props.count}</span>
      </button>
      {props.collapsed ? null : props.children}
    </section>
  )
}

/** 模板区主体（弹窗内滚动） */
export function TemplateGallery({
  onPickSkeleton,
  onPickTemplate,
  onPickBlank,
  cat,
  query,
  ui,
  setUi,
}: TemplatePickerProps & { cat: CatKey; query: string; ui: GalleryUi; setUi: (next: GalleryUi) => void }): ReactElement {
  const t = useT()
  const label = (c: (typeof CATS)[number]): string => tplCategoryLabel(c.key)

  const q = query.trim().toLowerCase()
  const searching = q.length > 0
  const match = (name: string): boolean => !q || name.toLowerCase().includes(q)
  const templates = SCENARIO_TEMPLATES.filter((tpl) => {
    if (cat !== 'all' && tpl.category !== cat) return false
    return match(templateName(tpl.id))
  })
  const skeletons = ALL_SKELETONS.filter((sk) => match(skeletonName(sk.id)))
  const isCollapsed = (id: string): boolean => !searching && ui.collapsed.includes(id)
  const isExpanded = (id: string): boolean => searching || ui.expanded.includes(id)
  const toggleIn = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const toggleCollapsed = (id: string): void => setUi({ ...ui, collapsed: toggleIn(ui.collapsed, id) })
  const toggleExpanded = (id: string): void => setUi({ ...ui, expanded: toggleIn(ui.expanded, id) })

  const grid = (list: TemplatePreset[]): ReactElement => (
    <div className="xm-tpl-grid">
      {list.map((tpl) => (
        <button key={tpl.id} type="button" className="xm-tpl-item" onClick={() => onPickTemplate(tpl)}>
          <span className="xm-tpl-thumb">
            <TemplateThumbSvg sheet={sampleSheetOfTemplate(tpl)} structureClass={tpl.structureClass} />
          </span>
          <span className="xm-tpl-label">{templateName(tpl.id)}</span>
        </button>
      ))}
    </div>
  )

  /** 场景分组：关键 4 套 / 展开全量，组尾切换 */
  const templateSection = (id: string, title: string, list: TemplatePreset[]): ReactElement | null => {
    if (list.length === 0) return null
    const expanded = isExpanded(id)
    const shown = expanded ? list : list.slice(0, KEY_COUNT)
    return (
      <Section key={id} title={title} count={list.length} collapsed={isCollapsed(id)} onToggle={() => toggleCollapsed(id)}>
        {grid(shown)}
        {list.length > KEY_COUNT ? (
          <button type="button" className="tpl-sec-more" onClick={() => toggleExpanded(id)}>
            {expanded ? t('tplShowKey') : t('tplShowAll', { n: list.length })}
            <span className="tpl-sec-more-arrow">{expanded ? '▴' : '▾'}</span>
          </button>
        ) : null}
      </Section>
    )
  }

  if (cat !== 'all') {
    const picked = CATS.find((c) => c.key === cat)
    return (
      <>
        {templates.length > 0 ? (
          templateSection(`tpl-${cat}`, picked ? label(picked) : '', templates)
        ) : (
          <div className="xm-outliner-hint">{t('tplNoMatch')}</div>
        )}
      </>
    )
  }

  const skeletonSection = (group: (typeof SKELETON_GROUPS)[number], withBlank: boolean): ReactElement | null => {
    const list = skeletons.filter((sk) => (group.key === 'table' ? sk.kind === 'treetable' || sk.kind === 'spreadsheet' : sk.kind === group.key))
    if (list.length === 0) return null
    const id = `sk-${group.key}`
    return (
      <Section key={id} title={`${t('lnSecBasicTitle')} · ${tplFamilyLabel(group.key)}`} count={list.length} collapsed={isCollapsed(id)} onToggle={() => toggleCollapsed(id)}>
        <div className="xm-skeleton-grid">
          {withBlank ? (
            <button type="button" className="xm-skeleton-card tpl-blank-card" onClick={onPickBlank}>
              <span className="xm-skeleton-thumb">
                <BlankThumbSvg />
              </span>
              <span className="xm-tpl-label">{t('tplBlankMap')}</span>
            </button>
          ) : null}
          {list.map((sk) => (
            <button key={sk.id} type="button" className="xm-skeleton-card" title={skeletonName(sk.id)} onClick={() => onPickSkeleton(sk)}>
              <span className="xm-skeleton-thumb">
                <TemplateThumbSvg sheet={sampleSheetOfSkeleton(sk)} structureClass={sk.structureClass} />
              </span>
              <span className="xm-tpl-label">{skeletonName(sk.id)}</span>
            </button>
          ))}
        </div>
      </Section>
    )
  }

  const allExpanded = CATS.filter((c) => c.key !== 'all').every((c) => ui.expanded.includes(`tpl-${c.key}`))
  return (
    <>
      <div className="tpl-toolbar">
        <span className="tpl-toolbar-hint">{t('tplGroupHint')}</span>
        <button
          type="button"
          className="tpl-toolbar-btn"
          onClick={() =>
            setUi(
              allExpanded
                ? { ...ui, expanded: [] }
                : { collapsed: [], expanded: CATS.filter((c) => c.key !== 'all').map((c) => `tpl-${c.key}`) },
            )
          }
        >
          {allExpanded ? t('tplKeyView') : t('tplExpandAll')}
        </button>
      </div>
      {SKELETON_GROUPS.map((group, i) => skeletonSection(group, i === 0))}
      {skeletons.length === 0 ? <div className="xm-outliner-hint">{t('tplNoMatch')}</div> : null}
      {CATS.filter((c) => c.key !== 'all').map((c) => templateSection(`tpl-${c.key}`, label(c), templates.filter((tpl) => tpl.category === c.key)))}
      {templates.length === 0 ? <div className="xm-outliner-hint">{t('tplNoMatch')}</div> : null}
    </>
  )
}

/** 模板弹窗：遮罩点击 / Esc / ✕ 关闭；选卡即建图并关闭 */
export function TemplatePickerDialog(props: TemplatePickerProps & { onClose: () => void }): ReactElement {
  const t = useT()
  const [cat, setCat] = useState<CatKey>('all')
  const [query, setQuery] = useState('')
  const [ui, setUiState] = useState<GalleryUi>(() => loadUi())
  const setUi = (next: GalleryUi): void => {
    setUiState(next)
    try {
      localStorage.setItem(UI_STORAGE, JSON.stringify(next))
    } catch {
      /* ignore quota */
    }
  }
  const { onClose } = props

  // 焦点在弹窗外（点到分组标题、滚动条空白等非聚焦区域后 activeElement 会落回 body）时 Esc 也能关。
  // 捕获阶段挂在 window：React 合成事件只从事件目标向上冒泡，body 上的按键到不了遮罩的 onKeyDown
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const target = e.target as HTMLElement | null
      if (target && target.closest('.tpl-dialog-search')) return // 搜索框自己的 onKeyDown 处理
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return (
    <div
      className="zc-overlay tpl-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('tplDialogTitle')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          props.onClose()
        }
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) props.onClose()
      }}
    >
      <div className="zc-dialog tpl-dialog">
        <div className="tpl-dialog-head">
          <span className="zc-dialog-title tpl-dialog-title">{t('tplDialogTitle')}</span>
          <span className="tpl-dialog-count">{t('tplTotalCount', { n: SCENARIO_TEMPLATES.length + ALL_SKELETONS.length + 1 })}</span>
          <input
            className="zc-input tpl-dialog-search"
            autoFocus
            placeholder={t('lnSearchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Escape') props.onClose()
            }}
          />
          <button type="button" className="zc-icon-btn tpl-dialog-close" aria-label={t('tplClose')} onClick={props.onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="tpl-dialog-cats" role="tablist">
          {CATS.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={cat === c.key}
              className={`xm-cat-pill${cat === c.key ? ' is-active' : ''}`}
              onClick={() => setCat(c.key)}
            >
              {tplCategoryLabel(c.key)}
            </button>
          ))}
        </div>
        <div className="tpl-dialog-scroll">
          <TemplateGallery
            onPickSkeleton={props.onPickSkeleton}
            onPickTemplate={props.onPickTemplate}
            onPickBlank={props.onPickBlank}
            cat={cat}
            query={query}
            ui={ui}
            setUi={setUi}
          />
        </div>
      </div>
    </div>
  )
}
