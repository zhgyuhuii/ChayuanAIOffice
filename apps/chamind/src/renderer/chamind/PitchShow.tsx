// src/renderer/chamind/PitchShow.tsx
// 收割 16.md 模块 6：XMind 级全屏演说——导图编译为「封面 → 各分支分镜（要点逐条
// 揭示）」，5 套放映主题（chamindConfig.pitch 持久）、画幅比例、切换动效、左侧分镜
// 目录抽屉、激光笔（L）、演讲计时器与键盘翻页。替换 App 内的最小卡片 PitchOverlay。

import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { attachedOf, type XMindSheet, type XMindTopic } from '@chaoffice/chamind-core'
import { getSheetConfig, getTopicExtras, PITCH_THEMES } from './theme'
import { useT } from '../i18n/locale'

export interface PitchShowProps {
  sheet: XMindSheet
  onClose: () => void
}

interface PitchSlide {
  id: string
  topicId: string
  /** kicker = 父链标题（封面是文件名） */
  kicker: string
  title: string
  bullets: string[]
  note?: string
  depth: number
  branchIndex: number
}

/** 分镜编译：封面 → 逐分支递归（要点=直接子主题标题；无子主题=引言页） */
function compileSlides(sheet: XMindSheet): PitchSlide[] {
  const root = sheet.rootTopic
  const slides: PitchSlide[] = [
    {
      id: `slide-${root.id}`,
      topicId: root.id,
      kicker: sheet.title || 'MIND MAP',
      title: root.title,
      bullets: attachedOf(root).map((m) => m.title),
      note: root.notes?.plain?.content,
      depth: 0,
      branchIndex: -1,
    },
  ]
  const walk = (topic: XMindTopic, depth: number, branchIndex: number, parentTitle: string): void => {
    if (getTopicExtras(topic).chamindStyle?.pitchSkip) return
    const kids = attachedOf(topic).filter((c) => !getTopicExtras(c).chamindStyle?.pitchSkip)
    slides.push({
      id: `slide-${topic.id}`,
      topicId: topic.id,
      kicker: parentTitle,
      title: topic.title,
      bullets: kids.map((k) => k.title),
      note: topic.notes?.plain?.content,
      depth,
      branchIndex,
    })
    for (const child of kids) {
      if (attachedOf(child).length > 0) walk(child, depth + 1, branchIndex, `${parentTitle} · ${topic.title}`)
    }
  }
  attachedOf(root).forEach((m, idx) => walk(m, 1, idx, root.title))
  return slides
}

const fmtTime = (sec: number): string => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`

export function PitchShow({ sheet, onClose }: PitchShowProps): ReactElement {
  const t = useT()
  const cfg = getSheetConfig(sheet).pitch!
  const pal = PITCH_THEMES[cfg.theme] ?? PITCH_THEMES['cinema-dark']
  const slides = useMemo(() => compileSlides(sheet), [sheet])

  const [slideIdx, setSlideIdx] = useState(0)
  const [revealed, setRevealed] = useState(0)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [laserOn, setLaserOn] = useState(false)
  const [laserPos, setLaserPos] = useState({ x: -100, y: -100 })
  const [elapsed, setElapsed] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)

  const current = slides[Math.min(slideIdx, slides.length - 1)]!
  const totalBullets = current.bullets.length
  // 封面总是整版揭示；autoReveal 开启时分支页逐条出现（首页显示 1 条）
  useEffect(() => {
    setRevealed(!cfg.autoRevealBullets || current.depth === 0 ? totalBullets : Math.min(1, totalBullets))
  }, [current.id, current.depth, totalBullets, cfg.autoRevealBullets])

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const stepForward = (): void => {
    if (revealed < totalBullets) setRevealed((c) => c + 1)
    else if (slideIdx < slides.length - 1) setSlideIdx((i) => i + 1)
  }
  const stepBackward = (): void => {
    if (revealed > (cfg.autoRevealBullets && current.depth > 0 ? 1 : 0)) setRevealed((c) => c - 1)
    else if (slideIdx > 0) setSlideIdx((i) => i - 1)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
      else if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        stepForward()
      } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault()
        stepBackward()
      } else if (e.key.toLowerCase() === 'l') setLaserOn((v) => !v)
      else if (e.key.toLowerCase() === 'o') setDrawerOpen((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 画幅比例：非 fill 时舞台取窗内最大 16:9 / 4:3 盒居中
  const aspectRatio = cfg.aspect === '16:9' ? 16 / 9 : cfg.aspect === '4:3' ? 4 / 3 : 0
  const stageStyle: React.CSSProperties = aspectRatio
    ? { aspectRatio: String(aspectRatio), width: 'min(100vw, calc(100vh * ' + aspectRatio + '))', maxHeight: '100vh' }
    : { width: '100vw', height: '100vh' }

  return (
    <div
      className={'pitch-root' + (laserOn ? ' is-laser' : '')}
      style={{ background: pal.bg, color: pal.text }}
      onMouseMove={(e) => laserOn && setLaserPos({ x: e.clientX, y: e.clientY })}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('.pitch-top, .pitch-drawer')) return
        stepForward()
      }}
    >
      <header className="pitch-top" style={{ color: pal.sub }}>
        <button type="button" className="pitch-btn" data-tip={t('pitchOutline')} onClick={(e) => { e.stopPropagation(); setDrawerOpen((v) => !v) }}>
          ☰
        </button>
        <span className="pitch-counter">
          {slideIdx + 1} / {slides.length}
        </span>
        <span className="pitch-timer" data-tip={t('pitchTimer')}>{fmtTime(elapsed)}</span>
        <button
          type="button"
          className={'pitch-btn' + (laserOn ? ' is-active' : '')}
          data-tip={t('pitchLaser')}
          onClick={(e) => { e.stopPropagation(); setLaserOn((v) => !v) }}
        >
          ◉
        </button>
        <button type="button" className="pitch-btn" data-tip={t('pitchExit')} onClick={(e) => { e.stopPropagation(); onClose() }}>
          ✕
        </button>
      </header>

      {/* 分镜目录抽屉 */}
      {drawerOpen ? (
        <aside className="pitch-drawer" style={{ background: pal.card }} onClick={(e) => e.stopPropagation()}>
          <div className="pitch-drawer-title" style={{ color: pal.sub }}>
            {t('pitchOutline')}
          </div>
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={'pitch-drawer-item' + (i === slideIdx ? ' is-active' : '')}
              style={{ color: pal.text, ...(i === slideIdx ? { background: pal.accent + '26', borderColor: pal.accent } : {}) }}
              onClick={() => {
                setSlideIdx(i)
                setDrawerOpen(false)
              }}
            >
              <span className="pitch-drawer-num">{i + 1}</span>
              <span className="pitch-drawer-label">{s.title}</span>
            </button>
          ))}
        </aside>
      ) : null}

      <div className="pitch-stage-wrap">
        <div
          key={current.id}
          ref={stageRef}
          className={`pitch-stage trans-${cfg.transition}`}
          style={{ ...stageStyle, background: pal.bg }}
        >
          <div className="pitch-card" style={{ background: pal.card, boxShadow: `0 24px 80px ${pal.accent}14` }}>
            <div className="pitch-kicker" style={{ color: pal.accent }}>
              {current.kicker}
            </div>
            <h1 className="pitch-title" style={{ color: pal.text }}>
              {current.title}
            </h1>
            {current.depth === 0 ? (
              <div className="pitch-cover-grid">
                {current.bullets.map((b, i) => (
                  <div key={b} className="pitch-cover-cell reveal" style={{ color: pal.text, animationDelay: `${i * 0.08}s` }}>
                    <span className="pitch-bullet-dot" style={{ background: pal.accent }} />
                    {b}
                  </div>
                ))}
              </div>
            ) : totalBullets === 0 ? (
              <p className="pitch-quote" style={{ color: pal.sub }}>
                {current.note || current.title}
              </p>
            ) : (
              <ul className="pitch-bullets">
                {current.bullets.slice(0, revealed).map((b, i) => (
                  <li key={b} className="reveal" style={{ color: pal.text, animationDelay: `${i * 0.05}s` }}>
                    <span className="pitch-bullet-dot" style={{ background: pal.accent }} />
                    {b}
                  </li>
                ))}
              </ul>
            )}
            {current.note && current.depth > 0 && totalBullets > 0 ? (
              <p className="pitch-note" style={{ color: pal.sub }}>
                {current.note}
              </p>
            ) : null}
          </div>
          {/* 底部进度条 */}
          <div className="pitch-progress">
            <span style={{ width: `${((slideIdx + 1) / slides.length) * 100}%`, background: pal.accent }} />
          </div>
        </div>
      </div>

      {laserOn ? <span className="pitch-laser" style={{ left: laserPos.x, top: laserPos.y }} /> : null}
    </div>
  )
}
