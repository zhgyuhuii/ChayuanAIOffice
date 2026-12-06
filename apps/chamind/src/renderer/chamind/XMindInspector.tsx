// src/renderer/chamind/XMindInspector.tsx
// 右侧 272px 格式检查器（收割 §三.2）：Style|Map 双页签（未选中时 Style 置灰
// 自动落 Map 页，选中自动回 Style）；Style 页 = 动态预览胶囊 + 形状/文本/结构/
// 编号分组；Map 页 = 骨架网格 + 智能配色主题 + 彩虹分支/渐变粗细等开关。
// 所有修改经 mutateSheet 事务写入 chamindStyle/chamindConfig（passthrough 保真）。

import { useEffect, useRef, useState, type ReactElement } from 'react'
import { attachedOf, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import {
  ALL_STRUCTURES,
  ALL_SKELETONS,
  ALL_TOPIC_SHAPES,
  PITCH_THEMES,
  SMART_PALETTES,
  resolveSmartScheme,
  resolveTopicVisual,
  getSheetConfig,

  getTopicExtras,
  storedThemeId,
  type ChamindSheetConfig,
  type ChamindTopicStyle,
  type PitchThemeId,
  type SkeletonPreset,
} from './theme'
import { TemplateThumbSvg, sampleSheetOfSkeleton } from './template-thumb'
import { useT } from '../i18n/locale'
import { paletteName, pitchThemeName, shapeName, skeletonName, structureName } from '../i18n/catalog'
import { ShapeGlyph as IconShapeGlyph } from './XMindIcons'

type InsTab = 'style' | 'pitch' | 'map'

/** pitch transition labels live in the app dict (insTr*) */

/** 收割 16.md：检查器可拖宽（260–520，双击重置 288，本地持久化） */
const INSPECTOR_WIDTH_KEY = 'chamind.inspectorW'
const INSPECTOR_MIN_W = 260
const INSPECTOR_MAX_W = 520
const INSPECTOR_DEFAULT_W = 288

export interface XMindInspectorProps {
  sheet: XMindSheet
  selectedIds: string[]
  mutateSheet: (recipe: (draft: XMindSheet) => void, recordHistory?: boolean) => void
  onChangeStructure: (structureId: string) => void
  /** 收割 1205/2.md：骨架卡整图应用。此前卡片只回传 structureClass，App 侧取「同结构的首个骨架」，
   * 36 张卡实际只有 16 种效果（点「手绘团队拓扑」套上的是「标准组织架构」的形状与线型） */
  onChangeSkeleton: (sk: SkeletonPreset) => void
  /** 收割 1205/2.md：页签行右侧的「收起右侧栏」按钮（收起后画布右缘出耳标可再展开） */
  onCollapse?: () => void
  /** 收割 11.md：样式剪贴板（复制/粘贴/重置/同步子树） */
  copiedStyle?: ChamindTopicStyle | null
  onCopyStyle?: () => void
  onPasteStyle?: () => void
  onResetStyle?: () => void
  onSyncStyleToChildren?: () => void
  onStartPitch: () => void
  /** 1205/4-6.md：被选中的外框 / 联系线（Style 页显示它们的专属面板） */
  selectedBoundary?: { parentId: string; id: string } | null
  selectedRelationshipId?: string | null
  onRenameBoundary?: (title: string) => void
  onDeleteBoundary?: () => void
  onRenameRelationship?: (title: string) => void
  onDeleteRelationship?: () => void
}

// 收割 08：18 形状网格数据源（theme.ALL_TOPIC_SHAPES）

export function XMindInspector(props: XMindInspectorProps): ReactElement {
  const t = useT()
  const { sheet, selectedIds } = props
  const focusId = selectedIds.length > 0 ? selectedIds[selectedIds.length - 1]! : null
  const topic = focusId ? findTopic(sheet.rootTopic, focusId) : null
  // 选中的外框 / 联系线：没有选中主题时 Style 页给它们的专属面板
  const selectedBoundary = props.selectedBoundary ?? null
  const boundary = selectedBoundary ? (findTopic(sheet.rootTopic, selectedBoundary.parentId)?.boundaries ?? []).find((b) => b.id === selectedBoundary.id) ?? null : null
  const relationship = props.selectedRelationshipId ? (sheet.relationships ?? []).find((r) => r.id === props.selectedRelationshipId) ?? null : null
  const overlay = topic ? null : boundary ? { kind: 'boundary' as const, title: boundary.title ?? '' } : relationship ? { kind: 'relationship' as const, title: relationship.title ?? '' } : null
  const styleAvailable = Boolean(topic) || Boolean(overlay)
  const [tab, setTab] = useState<InsTab>(styleAvailable ? 'style' : 'map')

  // 选中消失（撤销 / 点空白）时 Style 不可用 → 落回画布页；之后重新选中主题 / 外框 / 联系线 → 自动回 Style 页。
  // 只在「因不可用而被切走」的情况下切回：用户主动去看画布页时不抢回来
  const wasUnavailableRef = useRef(false)
  useEffect(() => {
    if (!styleAvailable) {
      wasUnavailableRef.current = true
      setTab((cur) => (cur === 'style' ? 'map' : cur))
    } else if (wasUnavailableRef.current) {
      wasUnavailableRef.current = false
      setTab('style')
    }
  }, [styleAvailable])

  // ---- 可拖拽宽度（左边缘 5px 热区；拖动上限随窗宽收敛，双击重置） ----
  // 窗口级 move/up 监听（同画布拖拽引擎）：down 上的 preventDefault 会让 Chromium
  // 把后续 pointermove 整个吞在浏览器层（R48r 真机实录），capture 也不可靠
  const [panelWidth, setPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem(INSPECTOR_WIDTH_KEY))
    return Number.isFinite(saved) && saved >= INSPECTOR_MIN_W && saved <= INSPECTOR_MAX_W ? saved : INSPECTOR_DEFAULT_W
  })
  const widthRef = useRef(panelWidth)
  const onResizeStart = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    const startX = e.clientX
    const startW = widthRef.current
    document.body.style.userSelect = 'none'
    const hostMax = Math.max(INSPECTOR_MIN_W, window.innerWidth - 360)
    const onMove = (ev: PointerEvent): void => {
      const next = Math.min(INSPECTOR_MAX_W, hostMax, Math.max(INSPECTOR_MIN_W, startW - (ev.clientX - startX)))
      widthRef.current = next
      setPanelWidth(next)
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.userSelect = ''
      localStorage.setItem(INSPECTOR_WIDTH_KEY, String(widthRef.current))
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const cfg = getSheetConfig(sheet)
  const theme = resolveSmartScheme(cfg.themeId, cfg.variation ?? 'vivid-light')
  const level = topic ? computeLevel(sheet.rootTopic, topic.id) : 0
  const ext = topic ? getTopicExtras(topic) : null
  const cs: ChamindTopicStyle = ext?.chamindStyle ?? {}

  // 多选时批量写入（一次撤销事务）；控件显示的是焦点主题（最后一个选中）的值
  const multiCount = selectedIds.length
  const setStyle = (patch: Partial<ChamindTopicStyle>): void => {
    if (!topic) return
    props.mutateSheet((draft) => {
      for (const id of selectedIds) {
        const target = findTopic(draft.rootTopic, id)
        if (!target) continue
        const e = target as unknown as { chamindStyle?: ChamindTopicStyle }
        e.chamindStyle = { ...(e.chamindStyle ?? {}), ...patch }
        // 空样式对象不留痕
        if (Object.keys(e.chamindStyle).length === 0) delete e.chamindStyle
      }
    })
  }

  const setConfig = (patch: Partial<ChamindSheetConfig>): void => {
    props.mutateSheet((draft) => {
      const d = draft as XMindSheet & { chamindConfig?: Partial<ChamindSheetConfig> }
      // 只在表上**实际存下**的配置上打补丁。此前拿 getSheetConfig 的完整结果铺底——那会把推导出来的
      // themeId / 骨架等默认值一并写进表里，自带 theme 块的标准文件从此被改判成自有主题协议：
      // 改个开关、换个骨架、切一次配色，整张图的配色全变（1205/7.md 复审抓到的自伤）
      d.chamindConfig = { ...(d.chamindConfig ?? {}), ...patch }
    })
  }

  // ---- 1205/7.md G7：样式批量同步（同层级 / 全部子主题） ----
  // 把焦点主题的外观拷到一批主题上：chamindStyle（自有协议）与标准内联样式（topic.style，正版认的那层）一起拷。
  // 源主题自己没改过样式时，效果是把目标的覆盖清掉、统一回到 theme 角色默认——两种情形都是「与该主题一致」。
  const syncStyleTo = (targetsOf: (root: XMindTopic) => XMindTopic[]): void => {
    if (!topic) return
    const styleSnapshot = cs
    const stdStyle = topic.style
    props.mutateSheet((draft) => {
      for (const target of targetsOf(draft.rootTopic)) {
        if (target.id === topic.id) continue
        const e = target as unknown as { chamindStyle?: ChamindTopicStyle }
        if (Object.keys(styleSnapshot).length === 0) delete e.chamindStyle
        else e.chamindStyle = { ...styleSnapshot }
        if (stdStyle === undefined) delete target.style
        else target.style = structuredClone(stdStyle)
      }
    })
  }
  /** 与焦点主题同层级（同深度）的全部 attached 主题；根 / 游离 / 概要主题没有「同层级」这回事 */
  const applyToSameLevel = (): void => {
    if (!topic || level === 0) return
    syncStyleTo((root) => collectAttachedAtLevel(root, level))
  }
  /** 焦点主题的全部 attached 后代 */
  const applyToDescendants = (): void => {
    if (!topic) return
    syncStyleTo((root) => {
      const self = findTopic(root, topic.id)
      return self ? collectDescendantsAttached(self) : []
    })
  }

  const resetStyle = (): void => {
    if (!topic) return
    props.mutateSheet((draft) => {
      for (const id of selectedIds) {
        const target = findTopic(draft.rootTopic, id)
        if (target) delete (target as unknown as { chamindStyle?: ChamindTopicStyle }).chamindStyle
      }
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

  const topicIsSummary = topic ? Boolean(sheet.rootTopic.children?.summary?.some((x) => x.id === topic.id)) || isSummaryDeep(sheet.rootTopic, topic.id) : false
  const kindLabel = topicIsSummary
    ? t('mSummary')
    : level === 0
      ? t('insCentralTopic')
      : level === 1
        ? topic?.id && isDetached(sheet, topic.id)
          ? t('insFloatingTopic')
          : t('insMainTopic')
        : topic?.id && isDetached(sheet, topic.id)
          ? t('insFloatingTopic')
          : t('insSubtopic')
  // 1205/3.md 二遍收割：预览条与「填充」色板原按「根色 / 否则第 1 分支色」估，
  // 选中第 2/3 分支或下划线子主题时显示的并不是节点真实底色。改走画布同一个 resolveTopicVisual
  const topicDetached = topic ? isDetached(sheet, topic.id) : false
  const topicVisual = topic
    ? resolveTopicVisual(topic, level, Math.max(0, branchIndexOf(sheet.rootTopic, topic.id)), sheet, topicDetached, topicIsSummary)
    : null
  const effectiveFill = topicVisual?.fill ?? theme.rootFill
  const effectiveText = topicVisual?.textColor ?? '#FFFFFF'
  const fillIsNone = effectiveFill === 'transparent'

  const pitchCfg = cfg.pitch!

  return (
    <aside className="xm-inspector" style={{ width: panelWidth }}>
      <div
        className="xm-ins-resizer"
        title={t('insResizeTip')}
        onPointerDown={onResizeStart}
        onDoubleClick={() => {
          setPanelWidth(INSPECTOR_DEFAULT_W)
          localStorage.removeItem(INSPECTOR_WIDTH_KEY)
        }}
      />
      <div className="xm-ins-tabs-wrap">
        <div className="xm-ins-segmented">
          <button
            type="button"
            className={`xm-ins-seg-btn${tab === 'style' ? ' is-active' : ''}`}
            disabled={!styleAvailable}
            onClick={() => setTab('style')}
          >
            {t('insStyle')}
          </button>
          <button
            type="button"
            className={`xm-ins-seg-btn${tab === 'pitch' ? ' is-active' : ''}`}
            onClick={() => setTab('pitch')}
          >
            {t('insPitch')}
          </button>
          <button
            type="button"
            className={`xm-ins-seg-btn${tab === 'map' ? ' is-active' : ''}`}
            onClick={() => setTab('map')}
          >
            {t('insMap')}
          </button>
        </div>
        {props.onCollapse ? (
          <button type="button" className="xm-ins-collapse" title={t('insHide')} aria-label={t('insHide')} onClick={props.onCollapse}>
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              <path d="M3 8h7M7.5 4.5L11 8l-3.5 3.5M14 3v10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
      </div>

      <div className="xm-ins-scroll">
        {tab === 'pitch' ? (
          <>
            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insPitchTheme')}</div>
              <div className="xm-pitch-theme-list">
                {(Object.keys(PITCH_THEMES) as PitchThemeId[]).map((id) => {
                  const th = PITCH_THEMES[id]!
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`xm-theme-card${pitchCfg.theme === id ? ' is-active' : ''}`}
                      onClick={() => setConfig({ pitch: { ...pitchCfg, theme: id } })}
                    >
                      <span className="xm-pitch-theme-swatch" style={{ background: th.bg, borderColor: th.accent }}>
                        <i style={{ background: th.card }} />
                        <i style={{ background: th.accent }} />
                      </span>
                      <span>{pitchThemeName(id)}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-row">
                <span>{t('insPitchAspect')}</span>
                <div className="xm-spacing-seg">
                  {(['16:9', '4:3', 'fill'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={'xm-spacing-btn' + (pitchCfg.aspect === a ? ' is-active' : '')}
                      onClick={() => setConfig({ pitch: { ...pitchCfg, aspect: a } })}
                    >
                      {a === 'fill' ? t('insPitchFill') : a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="xm-ins-row">
                <span>{t('insPitchTransition')}</span>
                <div className="xm-spacing-seg">
                  {(['zoom', 'slide', 'fade'] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      className={'xm-spacing-btn' + (pitchCfg.transition === tr ? ' is-active' : '')}
                      onClick={() => setConfig({ pitch: { ...pitchCfg, transition: tr } })}
                    >
                      {tr === 'zoom' ? t('insTrZoom') : tr === 'slide' ? t('insTrSlide') : t('insTrFade')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="xm-ins-row">
                <span>{t('insPitchAutoReveal')}</span>
                <button
                  type="button"
                  className={`xm-toggle-switch${pitchCfg.autoRevealBullets ? ' is-on' : ''}`}
                  onClick={() => setConfig({ pitch: { ...pitchCfg, autoRevealBullets: !pitchCfg.autoRevealBullets } })}
                />
              </div>
            </div>

            <button type="button" className="xm-pitch-start" onClick={props.onStartPitch}>
              {t('insStartPitch')}
            </button>
          </>
        ) : tab === 'style' && overlay ? (
          <OverlayPanel
            kind={overlay.kind}
            title={overlay.title}
            onRename={(v) => (overlay.kind === 'boundary' ? props.onRenameBoundary?.(v) : props.onRenameRelationship?.(v))}
            onDelete={() => (overlay.kind === 'boundary' ? props.onDeleteBoundary?.() : props.onDeleteRelationship?.())}
          />
        ) : tab === 'style' && topic ? (
          <>
            <div
              className={`xm-ins-preview-pill${fillIsNone ? ' is-none' : ''}`}
              style={{ background: fillIsNone ? undefined : effectiveFill, color: fillIsNone ? undefined : effectiveText }}
            >
              <span>
                {multiCount > 1 ? t('insMultiCount', { n: multiCount }) : `${kindLabel} ⌄`}
              </span>
              <button type="button" className="xm-ins-reset-btn" title={t('mResetStyle')} aria-label={t('mResetStyle')} onClick={resetStyle}>
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                  <path d="M3 7a5 5 0 1 1 1.4 4.1M3 3.5V7h3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            {multiCount > 1 ? <div className="xm-ins-batch-hint">{t('insBatchHint')}</div> : null}

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insShape')}</div>
              <div className="xm-shape-grid">
                {ALL_TOPIC_SHAPES.map((shape) => (
                  <button
                    key={shape.id}
                    type="button"
                    className={`xm-shape-cell${(cs.shape ?? 'roundedRect') === shape.id ? ' is-active' : ''}`}
                    onClick={() => setStyle({ shape: shape.id })}
                    title={shapeName(shape.id)}
                  >
                    <IconShapeGlyph shape={shape.id} size={26} />
                  </button>
                ))}
              </div>
              <div className="xm-ins-row">
                <span>{t('insFill')}</span>
                <input
                  type="color"
                  className="xm-color-input"
                  title={fillIsNone ? t('insNone') : undefined}
                  value={toHex(cs.fill ?? effectiveFill)}
                  onChange={(e) => setStyle({ fill: e.target.value })}
                />
                <button
                  type="button"
                  className={`xm-ins-foot-btn${fillIsNone ? ' is-active' : ''}`}
                  onClick={() => setStyle({ fill: undefined })}
                >
                  {t('insNone')}
                </button>
              </div>
              {/* 边框 / 分支线各占两行：一行塞「标签 + 线型 + 颜色 + 粗细」四个控件在 288px 面板里会把标签挤成竖排单字 */}
              <div className="xm-ins-row">
                <span>{t('insBorder')}</span>
                <select
                  className="xm-ins-select xm-ins-select-sm"
                  aria-label={t('insBorder')}
                  value={cs.borderStyle ?? 'solid'}
                  onChange={(e) => setStyle({ borderStyle: e.target.value as ChamindTopicStyle['borderStyle'] })}
                >
                  <option value="solid">{t('insLineSolid')}</option>
                  <option value="dashed">{t('insLineDashed')}</option>
                  <option value="dotted">{t('insLineDotted')}</option>
                  <option value="none">{t('insLineNone')}</option>
                </select>
                {cs.borderStyle !== 'none' ? (
                  <>
                    <select
                      className="xm-ins-select xm-ins-select-xs"
                      aria-label={t('insBorderWidth')}
                      title={t('insBorderWidth')}
                      value={String(cs.borderWidth ?? 2)}
                      onChange={(e) => setStyle({ borderWidth: Number(e.target.value) })}
                    >
                      {[1, 1.5, 2, 3, 4, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      className="xm-color-input"
                      aria-label={t('insBorderColor')}
                      title={t('insBorderColor')}
                      value={toHex(cs.borderColor ?? topicVisual?.borderColor ?? '#4E5969')}
                      onChange={(e) => setStyle({ borderColor: e.target.value })}
                    />
                  </>
                ) : null}
              </div>
              <div className="xm-ins-row">
                <span>{t('insBranch')}</span>
                <select
                  className="xm-ins-select xm-ins-select-sm"
                  aria-label={t('insBranchStyle')}
                  value={cs.branchLineStyle ?? topicVisual?.branchLineStyle ?? 'curve'}
                  onChange={(e) => setStyle({ branchLineStyle: e.target.value as ChamindTopicStyle['branchLineStyle'] })}
                >
                  <option value="curve">{t('insCurve')}</option>
                  <option value="roundedElbow">{t('insRoundedElbow')}</option>
                  <option value="elbow">{t('insElbow')}</option>
                  <option value="straight">{t('insStraight')}</option>
                  <option value="bSpline">{t('insBSpline')}</option>
                  <option value="arc">{t('insArc')}</option>
                </select>
                <select
                  className="xm-ins-select xm-ins-select-xs"
                  aria-label={t('insBranchWidth')}
                  title={t('insBranchWidth')}
                  value={String(cs.branchWidth ?? 2)}
                  onChange={(e) => setStyle({ branchWidth: Number(e.target.value) })}
                >
                  {[1, 1.5, 2, 2.5, 3, 4, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <input
                  type="color"
                  className="xm-color-input"
                  aria-label={t('insBranchColor')}
                  title={t('insBranchColor')}
                  value={toHex(cs.branchColor ?? topicVisual?.branchColor ?? '#64748B')}
                  onChange={(e) => setStyle({ branchColor: e.target.value })}
                />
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
                <button
                  type="button"
                  className={`xm-ins-seg-btn${cs.underlineText ? ' is-active' : ''}`}
                  title={t('insUnderline')}
                  aria-label={t('insUnderline')}
                  aria-pressed={Boolean(cs.underlineText)}
                  onClick={() => setStyle({ underlineText: !cs.underlineText })}
                >
                  <u>U</u>
                </button>
                <input
                  type="color"
                  className="xm-color-input"
                  value={toHex(cs.textColor ?? '#1D2129')}
                  onChange={(e) => setStyle({ textColor: e.target.value })}
                />
              </div>
              <div className="xm-ins-row">
                <span>{t('insAlign')}</span>
                <div className="xm-spacing-seg" role="group" aria-label={t('insAlign')}>
                  {(['left', 'center', 'right'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={'xm-spacing-btn' + ((cs.textAlign ?? topicVisual?.textAlign ?? 'center') === a ? ' is-active' : '')}
                      onClick={() => setStyle({ textAlign: a })}
                    >
                      <AlignGlyph align={a} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="xm-ins-row">
                <span>{t('insWidth')}</span>
                <input
                  type="number"
                  className="xm-ins-number"
                  aria-label={t('insWidth')}
                  title={t('insWidthHint')}
                  min={72}
                  max={1200}
                  step={10}
                  placeholder={t('insWidthAuto')}
                  value={cs.fixedWidth ?? ''}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    setStyle({ fixedWidth: Number.isFinite(n) && n >= 72 ? Math.round(n) : undefined })
                  }}
                />
                <button
                  type="button"
                  className={`xm-ins-foot-btn xm-ins-fit-btn${cs.fixedWidth ? '' : ' is-active'}`}
                  onClick={() => setStyle({ fixedWidth: undefined })}
                >
                  {t('insWidthAuto')}
                </button>
              </div>
              <div className="xm-ins-row">
                <span>{t('insNumbering')}</span>
                <select
                  className="xm-ins-select"
                  aria-label={t('insNumbering')}
                  value={cs.numbering ?? 'none'}
                  onChange={(e) => setStyle({ numbering: e.target.value as ChamindTopicStyle['numbering'] })}
                >
                  <option value="none">{t('insNumNone')}</option>
                  <option value="numeric">{t('insNumNumeric')}</option>
                  <option value="decimal">{t('insNumDecimal')}</option>
                  <option value="alpha">{t('insNumAlpha')}</option>
                  <option value="roman">{t('insNumRoman')}</option>
                </select>
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insStructure')}</div>
              <select
                className="xm-ins-select"
                value={topic.structureClass ?? sheet.rootTopic.structureClass ?? ''}
                onChange={(e) => props.onChangeStructure(e.target.value)}
              >
                {ALL_STRUCTURES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {structureName(s.id)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="xm-ins-footer">
                <button type="button" className="xm-ins-foot-btn" onClick={applyToSiblings}>
                  {t('mSyncSiblings')}
                </button>
              </div>
              {/* 1205/7.md G7：批量同步到同层级 / 全部子主题 */}
              <div className="xm-ins-footer">
                <button type="button" className="xm-ins-foot-btn" disabled={level === 0} onClick={applyToSameLevel}>
                  {t('mSyncLevel')}
                </button>
                <button type="button" className="xm-ins-foot-btn" disabled={!topic || attachedOf(topic).length === 0} onClick={applyToDescendants}>
                  {t('mSyncChildren')}
                </button>
              </div>
              {/* 收割 11.md：样式剪贴板 + 同步子树 */}
              <div className="xm-ins-footer">
                <button type="button" className="xm-ins-foot-btn" onClick={() => props.onCopyStyle?.()} title={t('insCopyStyleTip')}>
                  {t('insCopyStyle')}
                </button>
                <button type="button" className="xm-ins-foot-btn" disabled={!props.copiedStyle} onClick={() => props.onPasteStyle?.()} title={t('insPasteStyleTip')}>
                  {t('insPasteStyle')}
                </button>
                <button type="button" className="xm-ins-foot-btn" onClick={() => props.onResetStyle?.()} title={t('insResetStyleTip')}>
                  {t('insResetStyle')}
                </button>
                <button type="button" className="xm-ins-foot-btn" onClick={() => props.onSyncStyleToChildren?.()} title={t('insSyncSubtreeTip')}>
                  {t('insSyncSubtree')}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insSkeleton')}</div>
              <div className="xm-skeleton-grid ins-compact">
                {ALL_SKELETONS.map((sk) => (
                  <button
                    key={sk.id}
                    type="button"
                    className="xm-skeleton-card"
                    onClick={() => props.onChangeSkeleton(sk)}
                    title={skeletonName(sk.id)}
                  >
                    <TemplateThumbSvg sheet={sampleSheetOfSkeleton(sk)} structureClass={sk.structureClass} />
                  </button>
                ))}
              </div>
            </div>

            <div className="xm-ins-section">
              <div className="xm-ins-sec-head">{t('insColorTheme')}</div>
              <div className="xm-theme-list">
                {SMART_PALETTES.map((pal) => {
                  const th = resolveSmartScheme(pal.id, cfg.variation ?? 'vivid-light')
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      className={`xm-theme-card${storedThemeId(sheet) === pal.id ? ' is-active' : ''}`}
                      onClick={() => setConfig({ themeId: pal.id, variation: cfg.variation ?? 'vivid-light', canvasBg: th.canvasBg })}
                    >
                      <span className="xm-six-bars">
                        {th.branches.map((c, ci) => (
                          <i key={`${pal.id}-${ci}`} style={{ background: c }} />
                        ))}
                      </span>
                      <span>{paletteName(pal.id)}</span>
                    </button>
                  )
                })}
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
                <span>{t('insBoundaryShape')}</span>
                <select
                  className="xm-ins-select"
                  value={cfg.boundaryShape ?? 'roundedRect'}
                  onChange={(e) => setConfig({ boundaryShape: e.target.value as 'roundedRect' | 'cloud' | 'wave' | 'scallop' | 'polygon' | 'bracket' })}
                >
                  <option value="roundedRect">{t('insBndRoundedRect')}</option>
                  <option value="cloud">{t('insBndCloud')}</option>
                  <option value="wave">{t('insBndWave')}</option>
                  <option value="scallop">{t('insBndScallop')}</option>
                  <option value="polygon">{t('insBndPolygon')}</option>
                  <option value="bracket">{t('insBndBracket')}</option>
                </select>
              </div>
              {/* 收割 11.md：分支间距三档 */}
              <div className="xm-ins-row">
                <span>{t('insSpacing')}</span>
                <div className="xm-spacing-seg">
                  {(['compact', 'normal', 'spacious'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      className={'xm-spacing-btn' + ((cfg.spacingDensity ?? 'normal') === sp ? ' is-active' : '')}
                      onClick={() => setConfig({ spacingDensity: sp })}
                    >
                      {sp === 'compact' ? t('insSpCompact') : sp === 'normal' ? t('insSpNormal') : t('insSpSpacious')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="xm-ins-row">
                <span>{t('insSummaryShape')}</span>
                <select
                  className="xm-ins-select"
                  value={cfg.summaryShape ?? 'curly'}
                  onChange={(e) => setConfig({ summaryShape: e.target.value as 'curly' | 'square' | 'round' | 'angled' | 'line' })}
                >
                  <option value="curly">{t('insSumCurly')}</option>
                  <option value="square">{t('insSumSquare')}</option>
                  <option value="round">{t('insSumRound')}</option>
                  <option value="angled">{t('insSumAngled')}</option>
                  <option value="line">{t('insSumLine')}</option>
                </select>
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

/** 主题所属一级分支的序号（与画布布局 branchIndex 同口径：深层节点沿用一级祖先的序号；
 *  游离主题为 -1；概要及其子树沿用被概括的那个一级分支） */
function branchIndexOf(root: XMindTopic, id: string): number {
  const mains = attachedOf(root)
  for (let i = 0; i < mains.length; i++) {
    const stack: XMindTopic[] = [mains[i]!]
    while (stack.length > 0) {
      const n = stack.pop()!
      if (n.id === id) return i
      stack.push(...attachedOf(n), ...(n.children?.summary ?? []))
    }
  }
  return -1
}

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
    // 概要比所属父主题深两级、它的子树照常逐级加深（与画布布局同口径）——
    // 此前概要的子主题落不进任何分支，一律按兜底的 1 级算：预览与字重档位比画布实际高一级
    for (const c of node.children?.summary ?? []) {
      const hit = walk(c, level + 2)
      if (hit !== null) return hit
    }
    return null
  }
  return walk(root, 0) ?? 1
}

/** 全部 attached 主题里深度 = level 的那些（不含根） */
function collectAttachedAtLevel(root: XMindTopic, level: number): XMindTopic[] {
  const out: XMindTopic[] = []
  const walk = (t: XMindTopic, depth: number): void => {
    for (const c of t.children?.attached ?? []) {
      if (depth + 1 === level) out.push(c)
      walk(c, depth + 1)
    }
  }
  walk(root, 0)
  return out
}

function collectDescendantsAttached(t: XMindTopic): XMindTopic[] {
  const out: XMindTopic[] = []
  const walk = (n: XMindTopic): void => {
    for (const c of n.children?.attached ?? []) {
      out.push(c)
      walk(c)
    }
  }
  walk(t)
  return out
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
  // attached / detached / summary 三张表都要走：自由主题的子级、概要主题的子级同样有父级（「更新至同级」才有着落）
  for (const c of [...(root.children?.attached ?? []), ...(root.children?.detached ?? []), ...(root.children?.summary ?? [])]) {
    if (c.id === id) return root
    const hit = findParentOf(c, id)
    if (hit) return hit
  }
  return null
}

/** 概要主题挂在各级父主题的 children.summary 下（不只根上） */
function isSummaryDeep(root: XMindTopic, id: string): boolean {
  if ((root.children?.summary ?? []).some((x) => x.id === id)) return true
  for (const c of root.children?.attached ?? []) if (isSummaryDeep(c, id)) return true
  for (const c of root.children?.detached ?? []) if (isSummaryDeep(c, id)) return true
  return false
}

function isDetached(sheet: XMindSheet, id: string): boolean {
  return (sheet.rootTopic.children?.detached ?? []).some((d) => d.id === id)
}

/** 原生拾色器只认 7 位 #rrggbb——其余写法 Chromium 一律清洗成 #000000（色块变纯黑，1205/3.md）。
 *  这里把 3/4 位短写、rgb()/rgba() 归一成 6 位；透明/无填充给白色色板；实在解析不了回退强调蓝 */
function toHex(color: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color
  if (/^#[0-9a-fA-F]{8}$/.test(color)) return color.slice(0, 7)
  if (/^#[0-9a-fA-F]{3}$/.test(color)) return `#${color.slice(1).split('').map((c) => c + c).join('')}`
  if (/^#[0-9a-fA-F]{4}$/.test(color)) return `#${color.slice(1, 4).split('').map((c) => c + c).join('')}`
  if (color === 'transparent' || color === 'none') return '#FFFFFF'
  const rgb = /^rgba?\(\s*([^)]+)\)$/.exec(color)
  if (rgb) {
    const p = rgb[1]!.split(/[\s,/]+/).filter(Boolean).map(Number)
    if (p.length >= 3 && p.slice(0, 3).every((n) => Number.isFinite(n))) {
      return `#${p.slice(0, 3).map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`
    }
  }
  return '#389BFF'
}

// ---- 外框 / 联系线专属面板（1205/4-6.md：此前选中它们时 Style 页只是置灰） ----
function OverlayPanel(props: {
  kind: 'boundary' | 'relationship'
  title: string
  onRename: (title: string) => void
  onDelete: () => void
}): ReactElement {
  const t = useT()
  const [value, setValue] = useState(props.title)
  const commit = (): void => {
    const next = value.trim()
    if (next !== props.title.trim()) props.onRename(next)
  }
  return (
    <div className="xm-ins-section">
      <div className="xm-ins-sec-head">{props.kind === 'boundary' ? t('insBoundaryTitle') : t('insRelTitle')}</div>
      <div className="xm-ins-row">
        <span>{t('insOverlayName')}</span>
        <input
          type="text"
          className="xm-ins-text"
          aria-label={t('insOverlayName')}
          value={value}
          placeholder={t('ctxOverlayPlaceholder')}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            // 输入法合成中的 Enter 是确认拼音，不是提交改名
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
        />
      </div>
      <div className="xm-ins-hint">{t('insOverlayRenameHint')}</div>
      <button type="button" className="xm-ins-danger-btn" onClick={props.onDelete}>
        {t('insDeleteOverlay')}
      </button>
    </div>
  )
}

/** 对齐三态的线条图标（纯 SVG，不依赖字体里的对齐字形） */
function AlignGlyph({ align }: { align: 'left' | 'center' | 'right' }): ReactElement {
  // 三条线的起止 x：左 2 / 右 12 为满行，中线按对齐方式缩短
  const lines =
    align === 'left'
      ? [
          [2, 12],
          [2, 8],
          [2, 10],
        ]
      : align === 'right'
        ? [
            [2, 12],
            [6, 12],
            [4, 12],
          ]
        : [
            [2, 12],
            [4, 10],
            [3, 11],
          ]
  const d = lines.map(([x1, x2], i) => `M${x1} ${2 + i * 4}h${x2 - x1}`).join(' ')
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden style={{ display: 'inline-block', verticalAlign: '-1px' }}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
