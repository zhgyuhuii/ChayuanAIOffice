// src/renderer/chamind/XMindInspector.tsx
// 右侧 272px 格式检查器（收割 §三.2）：Style|Map 双页签（未选中时 Style 置灰
// 自动落 Map 页，选中自动回 Style）；Style 页 = 动态预览胶囊 + 形状/文本/结构/
// 编号分组；Map 页 = 骨架网格 + 智能配色主题 + 彩虹分支/渐变粗细等开关。
// 所有修改经 mutateSheet 事务写入 chamindStyle/chamindConfig（passthrough 保真）。

import { useEffect, useState, type ReactElement } from 'react'
import { attachedOf, selectableStructures, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import {
  ALL_STRUCTURES,
  SMART_COLOR_THEMES,
  getSheetConfig,
  getSmartTheme,
  getTopicExtras,
  type ChamindSheetConfig,
  type ChamindTopicStyle,
  type TopicShape,
} from './theme'
import { useT } from '../i18n/locale'
import { StructureThumb } from './LauncherView'

type InsTab = 'style' | 'map'

export interface XMindInspectorProps {
  sheet: XMindSheet
  selectedIds: string[]
  mutateSheet: (recipe: (draft: XMindSheet) => void, recordHistory?: boolean) => void
  onChangeStructure: (structureId: string) => void
}

const SHAPES: TopicShape[] = ['roundedRect', 'capsule', 'rect', 'underline', 'diamond', 'parallelogram', 'ellipse']

export function XMindInspector(props: XMindInspectorProps): ReactElement {
  const t = useT()
  const { sheet, selectedIds } = props
  const focusId = selectedIds.length > 0 ? selectedIds[selectedIds.length - 1]! : null
  const topic = focusId ? findTopic(sheet.rootTopic, focusId) : null
  const [tab, setTab] = useState<InsTab>(topic ? 'style' : 'map')

  useEffect(() => {
    setTab(topic ? 'style' : 'map')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(topic), focusId])

  const cfg = getSheetConfig(sheet)
  const theme = getSmartTheme(cfg.themeId)
  const level = topic ? computeLevel(sheet.rootTopic, topic.id) : 0
  const ext = topic ? getTopicExtras(topic) : null
  const cs: ChamindTopicStyle = ext?.chamindStyle ?? {}

  const setStyle = (patch: Partial<ChamindTopicStyle>): void => {
    if (!topic) return
    props.mutateSheet((draft) => {
      const target = findTopic(draft.rootTopic, topic.id)
      if (!target) return
      const e = target as unknown as { chamindStyle?: ChamindTopicStyle }
      e.chamindStyle = { ...(e.chamindStyle ?? {}), ...patch }
      // 空样式对象不留痕
      if (Object.keys(e.chamindStyle).length === 0) delete e.chamindStyle
    })
  }

  const setConfig = (patch: Partial<ChamindSheetConfig>): void => {
    props.mutateSheet((draft) => {
      const d = draft as XMindSheet & { chamindConfig?: ChamindSheetConfig }
      d.chamindConfig = { ...getSheetConfig(draft), ...patch }
    })
  }

  const resetStyle = (): void => {
    if (!topic) return
    props.mutateSheet((draft) => {
      const target = findTopic(draft.rootTopic, topic.id)
      if (!target) return
      delete (target as unknown as { chamindStyle?: ChamindTopicStyle }).chamindStyle
    })
  }

  const applyToSiblings = (): void => {
    if (!topic) return
    const styleSnapshot = cs
    props.mutateSheet((draft) => {
      const parent = findParentOf(draft.rootTopic, topic.id)
      if (!parent) return
      for (const sibling of attachedOf(parent)) {
        if (sibling.id === topic.id) continue
        ;(sibling as unknown as { chamindStyle?: ChamindTopicStyle }).chamindStyle = { ...styleSnapshot }
      }
    })
  }

  const kindLabel = level === 0 ? t('insCentralTopic') : level === 1 ? t('insMainTopic') : topic?.id && isDetached(sheet, topic.id) ? t('insFloatingTopic') : t('insSubtopic')
  const effectiveFill = cs.fill ?? (level === 0 ? theme.rootFill : theme.branches[0]!)

  return (
    <aside className="xm-inspector">
      <div className="xm-ins-tabs-wrap">
        <div className="xm-ins-segmented">
          <button
            type="button"
            className={`xm-ins-seg-btn${tab === 'style' ? ' is-active' : ''}`}
            disabled={!topic}
            onClick={() => setTab('style')}
          >
            {t('insStyle')}
          </button>
          <button
            type="button"
            className={`xm-ins-seg-btn${tab === 'map' ? ' is-active' : ''}`}
            onClick={() => setTab('map')}
          >
            {t('insMap')}
          </button>
        </div>
      </div>

      <div className="xm-ins-scroll">
        {tab === 'style' && topic ? (
          <>
            <div className="xm-ins-preview-pill" style={{ background: effectiveFill, color: cs.textColor ?? '#fff' }}>
              <span>{kindLabel} ⌄</span>
              <button type="button" title={t('mResetStyle')} onClick={resetStyle}>
                ↺
              </button>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insShape')}</div>
              <div className="xm-shape-grid">
                {SHAPES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    className={`xm-shape-cell${(cs.shape ?? 'roundedRect') === shape ? ' is-active' : ''}`}
                    onClick={() => setStyle({ shape })}
                    title={shape}
                  >
                    <ShapeGlyph shape={shape} />
                  </button>
                ))}
              </div>
              <div className="xm-ins-row">
                <span>{t('insFill')}</span>
                <input
                  type="color"
                  className="xm-color-input"
                  value={toHex(cs.fill ?? effectiveFill)}
                  onChange={(e) => setStyle({ fill: e.target.value })}
                />
                <button type="button" className="xm-ins-foot-btn" onClick={() => setStyle({ fill: undefined })}>
                  {t('insNone')}
                </button>
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insText')}</div>
              <div className="xm-ins-row">
                <select
                  className="xm-ins-select"
                  value={String(cs.fontWeight ?? (level === 0 ? 600 : level === 1 ? 500 : 400))}
                  onChange={(e) => setStyle({ fontWeight: Number(e.target.value) as 400 | 500 | 600 | 700 })}
                >
                  <option value="400">Regular</option>
                  <option value="500">Medium</option>
                  <option value="600">Bold</option>
                </select>
                <select
                  className="xm-ins-select"
                  value={String(cs.fontSize ?? '')}
                  onChange={(e) => setStyle({ fontSize: Number(e.target.value) })}
                >
                  {[10, 12, 13, 14, 16, 18, 22, 28, 36, 48, 72].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="xm-ins-row">
                <button type="button" className={`xm-ins-seg-btn${cs.italic ? ' is-active' : ''}`} onClick={() => setStyle({ italic: !cs.italic })}>
                  <i>I</i>
                </button>
                <button
                  type="button"
                  className={`xm-ins-seg-btn${cs.strikethrough ? ' is-active' : ''}`}
                  onClick={() => setStyle({ strikethrough: !cs.strikethrough })}
                >
                  <s>S</s>
                </button>
                <input
                  type="color"
                  className="xm-color-input"
                  value={toHex(cs.textColor ?? '#1D2129')}
                  onChange={(e) => setStyle({ textColor: e.target.value })}
                />
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insStructure')}</div>
              <select
                className="xm-ins-select"
                value={topic.structureClass ?? sheet.rootTopic.structureClass ?? ''}
                onChange={(e) => props.onChangeStructure(e.target.value)}
              >
                {selectableStructures().map((s) => (
                  <option key={s.id} value={s.id}>
                    {currentLangIsZh() ? s.label : s.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="xm-ins-footer">
              <button type="button" className="xm-ins-foot-btn" onClick={applyToSiblings}>
                {t('mSyncSiblings')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insSkeleton')}</div>
              <div className="xm-skeleton-grid ins-compact">
                {ALL_STRUCTURES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`xm-skeleton-card${(sheet.rootTopic.structureClass ?? '') === s.id ? ' is-active' : ''}`}
                    onClick={() => props.onChangeStructure(s.id)}
                    title={currentLangIsZh() ? s.label : s.labelEn}
                  >
                    <StructureThumb kind={s.kind} direction={s.direction} />
                  </button>
                ))}
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insColorTheme')}</div>
              <div className="xm-theme-list">
                {SMART_COLOR_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    className={`xm-theme-card${cfg.themeId === th.id ? ' is-active' : ''}`}
                    onClick={() => setConfig({ themeId: th.id, canvasBg: th.canvasBg })}
                  >
                    <span className="xm-six-bars">
                      {th.branches.map((c) => (
                        <i key={c} style={{ background: c }} />
                      ))}
                    </span>
                    <span>{currentLangIsZh() ? th.name : th.nameEn}</span>
                  </button>
                ))}
              </div>
              <div className="xm-ins-row">
                <span>{t('insColoredBranch')}</span>
                <button
                  type="button"
                  className={`xm-toggle-switch${cfg.coloredBranch ? ' is-on' : ''}`}
                  onClick={() => setConfig({ coloredBranch: !cfg.coloredBranch })}
                />
              </div>
              <div className="xm-ins-row">
                <span>{t('insLineTapering')}</span>
                <button
                  type="button"
                  className={`xm-toggle-switch${cfg.lineTapering ? ' is-on' : ''}`}
                  onClick={() => setConfig({ lineTapering: !cfg.lineTapering })}
                />
              </div>
              <div className="xm-ins-row">
                <span>{t('insHandDrawn')}</span>
                <button
                  type="button"
                  className={`xm-toggle-switch${cfg.handDrawn ? ' is-on' : ''}`}
                  onClick={() => setConfig({ handDrawn: !cfg.handDrawn })}
                />
              </div>
              <div className="xm-ins-row">
                <span>{t('insCanvasBg')}</span>
                <input
                  type="color"
                  className="xm-color-input"
                  value={toHex(cfg.canvasBg)}
                  onChange={(e) => setConfig({ canvasBg: e.target.value })}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  )
}

// ---- helpers ---------------------------------------------------------------

function computeLevel(root: XMindTopic, id: string): number {
  const walk = (node: XMindTopic, level: number): number | null => {
    if (node.id === id) return level
    for (const c of node.children?.attached ?? []) {
      const hit = walk(c, level + 1)
      if (hit !== null) return hit
    }
    for (const c of node.children?.detached ?? []) {
      const hit = walk(c, 1)
      if (hit !== null) return hit
    }
    return null
  }
  return walk(root, 0) ?? 1
}

function currentLangIsZh(): boolean {
  return !document.documentElement.lang.startsWith('en')
}

function findTopic(root: XMindTopic, id: string): XMindTopic | null {
  const walk = (t: XMindTopic): XMindTopic | null => {
    if (t.id === id) return t
    for (const c of t.children?.attached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    for (const c of t.children?.detached ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    for (const c of t.children?.summary ?? []) {
      const hit = walk(c)
      if (hit) return hit
    }
    return null
  }
  return walk(root)
}

function findParentOf(root: XMindTopic, id: string): XMindTopic | null {
  for (const c of root.children?.attached ?? []) {
    if (c.id === id) return root
    const hit = findParentOf(c, id)
    if (hit) return hit
  }
  return null
}

function isDetached(sheet: XMindSheet, id: string): boolean {
  return (sheet.rootTopic.children?.detached ?? []).some((d) => d.id === id)
}

function toHex(color: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color
  if (/^#[0-9a-fA-F]{8}$/.test(color)) return color.slice(0, 7)
  return '#389BFF'
}

function ShapeGlyph({ shape }: { shape: TopicShape }): ReactElement {
  const common = { fill: 'rgba(56,155,255,0.16)', stroke: '#389BFF', strokeWidth: 1.4 }
  switch (shape) {
    case 'capsule':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <rect x="2" y="3" width="28" height="12" rx="6" {...common} />
        </svg>
      )
    case 'rect':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <rect x="2" y="3" width="28" height="12" rx="1" {...common} />
        </svg>
      )
    case 'underline':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <rect x="2" y="3" width="28" height="12" rx="2" fill="transparent" stroke="transparent" />
          <rect x="4" y="12" width="24" height="2.4" rx="1.2" fill="#389BFF" />
        </svg>
      )
    case 'diamond':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <path d="M16 2 L30 9 L16 16 L2 9 Z" {...common} />
        </svg>
      )
    case 'parallelogram':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <path d="M8 3 L30 3 L24 15 L2 15 Z" {...common} />
        </svg>
      )
    case 'ellipse':
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <ellipse cx="16" cy="9" rx="14" ry="7" {...common} />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 32 18" width="32" height="18">
          <rect x="2" y="3" width="28" height="12" rx="4" {...common} />
        </svg>
      )
  }
}
