// src/renderer/chamind/LauncherView.tsx
// 新建与模板启动台（收割 §二 像素规范）：左 210px 浅灰导航轨（macOS 独立窗
// 预留 52px 红绿灯安全区）+ 右纯白模板矩阵；双击骨架卡初始化
// 「1 中心主题 + 4 分支主题」标准树并写入 structureClass 与配色主题。

import { useMemo, useState, type ReactElement } from 'react'
import {
  ALL_STRUCTURES,
  SCENARIO_TEMPLATES,
  getSmartTheme,
  loadRecentFiles,
  type TemplatePreset,
} from './theme'
import { useT } from '../i18n/locale'

const CATS = [
  { key: 'all', zh: '全部', en: 'All' },
  { key: 'business', zh: '商务', en: 'Business' },
  { key: 'education', zh: '教育', en: 'Education' },
  { key: 'project', zh: '项目管理', en: 'Project' },
  { key: 'analysis', zh: '分析决策', en: 'Analysis' },
] as const

export interface LauncherViewProps {
  isMacStandalone: boolean
  onOpenSkeleton: (structureClass: string, themeId?: string) => void
  onOpenTemplate: (preset: TemplatePreset) => void
  onOpenPath: (path: string) => void
  onOpenDialog: () => void
}

export function LauncherView(props: LauncherViewProps): ReactElement {
  const t = useT()
  const [nav, setNav] = useState<'new' | 'recents'>('new')
  const [cat, setCat] = useState<(typeof CATS)[number]['key']>('all')
  const [query, setQuery] = useState('')
  const [recentsTick, setRecentsTick] = useState(0)
  // recentsTick 故意作依赖：切换到「最近」导航时强制重读 localStorage
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recents = useMemo(() => loadRecentFiles(), [recentsTick])

  const templates = SCENARIO_TEMPLATES.filter((tpl) => {
    if (cat !== 'all' && tpl.category !== cat) return false
    if (query && !`${tpl.name} ${tpl.nameEn}`.toLowerCase().includes(query.toLowerCase())) return false
    return true
  })
  const skeletons = ALL_STRUCTURES.filter((s) => !query || `${s.label} ${s.labelEn}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="xm-launcher">
      <aside className={`xm-launcher-rail${props.isMacStandalone ? ' is-mac-standalone' : ''}`}>
        <div className="xm-launcher-brand">chaMind</div>
        <div className="xm-launcher-nav">
          <button type="button" className={`xm-launcher-nav-btn${nav === 'new' ? ' is-active' : ''}`} onClick={() => setNav('new')}>
            {t('lnNew')}
          </button>
          <button
            type="button"
            className={`xm-launcher-nav-btn${nav === 'recents' ? ' is-active' : ''}`}
            onClick={() => {
              setNav('recents')
              setRecentsTick((n) => n + 1)
            }}
          >
            {t('lnRecents')}
          </button>
        </div>
        <input
          className="xm-launcher-search"
          placeholder={t('lnSearchPlaceholder')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setNav('new')
          }}
        />
        <div className="xm-launcher-footer">
          <button type="button" className="xm-launcher-open-btn" onClick={props.onOpenDialog}>
            {t('mOpen')}
          </button>
        </div>
      </aside>

      <section className="xm-launcher-content">
        <div className="xm-launcher-topbar">
          <div className="xm-launcher-heading">{nav === 'new' ? t('lnChooseTemplate') : t('lnRecents')}</div>
          {nav === 'new' ? (
            <>
              <div className="xm-launcher-cats">
                {CATS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={`xm-cat-pill${cat === c.key ? ' is-active' : ''}`}
                    onClick={() => setCat(c.key)}
                  >
                    {currentLangIsZh() ? c.zh : c.en}
                  </button>
                ))}
              </div>
              <button type="button" className="xm-primary-pill-btn" onClick={() => props.onOpenSkeleton('org.xmind.ui.map.unbalanced')}>
                + {t('mNewMap')}
              </button>
            </>
          ) : null}
        </div>
        <div className="xm-launcher-scroll">
          {nav === 'recents' ? (
            <div className="xm-recents-list">
              {recents.length === 0 ? <div className="xm-outliner-hint">{t('lnRecentEmpty')}</div> : null}
              {recents.map((r) => (
                <button key={r.path} type="button" className="xm-recent-row" onClick={() => props.onOpenPath(r.path)}>
                  <span className="xm-recent-name">{r.name}</span>
                  <span className="xm-recent-path">{r.path}</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="xm-launcher-sec-title">{t('lnSecBasic')}</div>
              <div className="xm-skeleton-grid">
                {skeletons.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="xm-skeleton-card"
                    title={currentLangIsZh() ? s.label : s.labelEn}
                    onDoubleClick={() => props.onOpenSkeleton(s.id)}
                    onClick={() => props.onOpenSkeleton(s.id)}
                  >
                    <StructureThumb kind={s.kind} direction={s.direction} />
                    <span className="xm-tpl-label">{currentLangIsZh() ? s.label : s.labelEn}</span>
                  </button>
                ))}
              </div>
              <div className="xm-launcher-sec-title">{t('lnSecTemplates')}</div>
              <div className="xm-tpl-grid">
                {templates.map((tpl) => (
                  <button key={tpl.id} type="button" className="xm-tpl-item" onClick={() => props.onOpenTemplate(tpl)}>
                    <span className="xm-tpl-thumb">
                      <StructureThumb
                        kind={ALL_STRUCTURES.find((s) => s.id === tpl.structureClass)?.kind ?? 'mindmap'}
                        direction={ALL_STRUCTURES.find((s) => s.id === tpl.structureClass)?.direction ?? 'both'}
                        color={getSmartTheme(tpl.themeId).branches[0]!}
                      />
                    </span>
                    <span className="xm-tpl-label">{currentLangIsZh() ? tpl.name : tpl.nameEn}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

function currentLangIsZh(): boolean {
  return !document.documentElement.lang.startsWith('en')
}

// ---- mini structure thumbnails (真实微缩 SVG 骨架) --------------------------

export function StructureThumb(props: { kind: string; direction: string; color?: string }): ReactElement {
  const c = props.color ?? '#389BFF'
  const dot = (x: number, y: number, w = 26, h = 8, fill = c, r = 2): ReactElement => (
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
  )
  const line = (x1: number, y1: number, x2: number, y2: number): ReactElement => (
    <path d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`} stroke={c} strokeWidth="1.4" fill="none" />
  )
  const root = dot(52, 26, 40, 12, '#060B26', 4)
  const L = [12, 30, 48].map((y) => y)

  switch (props.kind) {
    case 'logic':
    case 'brace':
      if (props.direction === 'left') {
        return (
          <svg viewBox="0 0 144 56">
            {root}
            {L.map((y, i) => (
              <g key={i}>
                {line(52, 32, 32, y + 4)}
                {dot(4, y, 24, 8)}
              </g>
            ))}
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 144 56">
          {root}
          {L.map((y, i) => (
            <g key={i}>
              {line(92, 32, 112, y + 4)}
              {dot(114, y, 24, 8)}
            </g>
          ))}
        </svg>
      )
    case 'orgchart':
      return (
        <svg viewBox="0 0 144 56">
          {root}
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <path d={`M ${26 + i * 46} 12 L ${26 + i * 46} 22`} stroke={c} strokeWidth="1.4" fill="none" />
              {dot(12 + i * 46, 24, 30, 9)}
            </g>
          ))}
          <path d="M 26 12 L 118 12" stroke={c} strokeWidth="1.4" fill="none" />
          <path d="M 72 38 L 72 38" stroke={c} fill="none" />
        </svg>
      )
    case 'tree':
      return (
        <svg viewBox="0 0 144 56">
          {props.direction === 'left' ? dot(108, 24, 32, 10) : dot(4, 24, 32, 10)}
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path
                d={`M ${props.direction === 'left' ? 106 : 38} ${28 + i * 0} L ${props.direction === 'left' ? 96 : 46} ${10 + i * 12} L ${props.direction === 'left' ? 90 : 52} ${10 + i * 12}`}
                stroke={c}
                strokeWidth="1.2"
                fill="none"
              />
              {dot(props.direction === 'left' ? 60 : 54, 6 + i * 12, 30, 7)}
            </g>
          ))}
        </svg>
      )
    case 'fishbone':
      return (
        <svg viewBox="0 0 144 56">
          {dot(4, 22, 30, 12, '#060B26', 4)}
          <path d="M 36 28 L 138 28" stroke={c} strokeWidth="2" fill="none" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path
                d={`M ${52 + i * 22} 28 L ${64 + i * 22} ${i % 2 === 0 ? 10 : 44}`}
                stroke={c}
                strokeWidth="1.6"
                fill="none"
              />
              {dot(56 + i * 22, i % 2 === 0 ? 2 : 46, 22, 6)}
            </g>
          ))}
        </svg>
      )
    case 'timeline':
      if (props.direction === 'down') {
        return (
          <svg viewBox="0 0 144 56">
            <path d="M 40 4 L 40 52" stroke={c} strokeWidth="2" fill="none" />
            {[0, 1, 2, 3].map((i) => (
              <g key={i}>
                <circle cx={40} cy={10 + i * 12} r="2.4" fill={c} />
                {dot(50, 6 + i * 12, 26, 7)}
              </g>
            ))}
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 144 56">
          <path d="M 6 28 L 138 28" stroke={c} strokeWidth="2" fill="none" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <circle cx={22 + i * 32} cy={28} r="2.4" fill={c} />
              {dot(10 + i * 32, i % 2 === 0 ? 8 : 36, 24, 7)}
            </g>
          ))}
        </svg>
      )
    case 'treetable':
      return (
        <svg viewBox="0 0 144 56">
          <rect x="14" y="10" width="116" height="10" rx="2" fill="#060B26" />
          <rect x="14" y="24" width="40" height="18" rx="2" fill="none" stroke={c} strokeWidth="1.2" />
          <rect x="56" y="24" width="36" height="18" rx="2" fill="none" stroke={c} strokeWidth="1.2" />
          <rect x="94" y="24" width="36" height="8" rx="2" fill="none" stroke={c} strokeWidth="1.2" />
          <rect x="94" y="34" width="36" height="8" rx="2" fill="none" stroke={c} strokeWidth="1.2" />
        </svg>
      )
    case 'spreadsheet':
      return (
        <svg viewBox="0 0 144 56">
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((col) => (
              <rect
                key={`${r}-${col}`}
                x={14 + col * 30}
                y={10 + r * 12}
                width={28}
                height={10}
                rx="2"
                fill={r === 0 ? '#060B26' : 'none'}
                stroke={c}
                strokeWidth="1.1"
              />
            )),
          )}
        </svg>
      )
    default:
      // mindmap 双侧
      return (
        <svg viewBox="0 0 144 56">
          {root}
          {L.map((y, i) => (
            <g key={`r${i}`}>
              {line(92, 32, 112, y + 4)}
              {dot(114, y, 24, 8)}
            </g>
          ))}
          {L.map((y, i) => (
            <g key={`l${i}`}>
              {line(52, 32, 32, y + 4)}
              {dot(6, y, 24, 8)}
            </g>
          ))}
        </svg>
      )
  }
}
