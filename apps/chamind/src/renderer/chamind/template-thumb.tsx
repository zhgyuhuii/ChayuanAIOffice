// src/renderer/chamind/template-thumb.tsx
// 模板 / 骨架缩略图。1205/2.md 重做：直接走真实布局（computeSheetLayout）+ 与画布同源的
// SVG 序列化器——端点、连线、花括号、配色全部同一份代码，画布改了缩略图自动跟。
//
// 旧版是手工摆的示意图：logic / tree / org / 鱼骨 / 时间轴族把所有分支涂成主题根色
// （默认配色下就是一块深色），36 张骨架里十余张撞脸，竖向时间轴被画成横向，括号图被画成导图。
// 表格类结构在画布上是 DOM 表格（不走画布布局），这里单独画一张小表格。

import { useMemo, type ReactElement } from 'react'
import type { XMindSheet } from '@chaoffice/chamind-core'
import { createStandardSheet, getSheetConfig, makeUid, resolveSmartScheme, type SkeletonPreset, type TemplatePreset } from './theme'
import { fullLayoutToSvg } from './svg-export'
import { skeletonName } from '../i18n/catalog'
import { t, uiLang } from '../i18n/locale'

/** 模板样张缓存（buildSheet 只是组对象，便宜；骨架样张按 skeletonId 建一次）。
 * 键带 UI 语言——样张里的占位文字（分支一/子主题一…）随语言重建 */
const sampleCache = new Map<string, XMindSheet>()

export function sampleSheetOfTemplate(preset: TemplatePreset): XMindSheet {
  const key = `${uiLang()}:${preset.id}`
  let s = sampleCache.get(key)
  if (!s) {
    s = preset.buildSheet()
    sampleCache.set(key, s)
  }
  return s
}

/** 骨架样张：根 + 4 分支，首个分支带 2 个子主题——露出子级形状和深层线型，不然各骨架看不出差别 */
export function sampleSheetOfSkeleton(sk: SkeletonPreset): XMindSheet {
  const key = `sk:${uiLang()}:${sk.id}`
  let s = sampleCache.get(key)
  if (!s) {
    s = createStandardSheet({ sheetTitle: skeletonName(sk.id), centralTitle: t('centralTopic'), skeletonId: sk.id, themeId: 'xmind-classic' })
    const mains = s.rootTopic.children?.attached ?? []
    const names = [t('thBranch1'), t('thBranch2'), t('thBranch3'), t('thBranch4')]
    mains.forEach((m, i) => {
      m.title = names[i] ?? t('thBranchN', { n: i + 1 })
    })
    if (mains[0]) {
      mains[0].children = {
        attached: [
          { id: makeUid('t'), class: 'topic', title: t('thSub1') },
          { id: makeUid('t'), class: 'topic', title: t('thSub2') },
        ],
      }
    }
    sampleCache.set(key, s)
  }
  return s
}

function isTableStructure(structureClass: string): boolean {
  return structureClass.includes('treetable') || structureClass.includes('spreadsheet')
}

interface ThumbSvg {
  inner: string
  w: number
  h: number
}

const svgCache = new Map<string, ThumbSvg>()

/** 真实布局 → 去壳 SVG（保留背景矩形与内容组），按样张缓存 */
function layoutThumb(sheet: XMindSheet): ThumbSvg {
  const cached = svgCache.get(sheet.id)
  if (cached) return cached
  const svg = fullLayoutToSvg(sheet, { tight: true })
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)
  const titleEnd = svg.indexOf('</title>')
  const close = svg.lastIndexOf('</svg>')
  const thumb: ThumbSvg = {
    inner: titleEnd >= 0 && close > titleEnd ? svg.slice(titleEnd + '</title>'.length, close) : '',
    w: vb ? Number(vb[1]) : 320,
    h: vb ? Number(vb[2]) : 180,
  }
  svgCache.set(sheet.id, thumb)
  return thumb
}

/** 表格类缩略图（画布上是 DOM 表格，这里画一张小表：矩阵=表头+行列，树表=层级表头+缩进） */
function TableThumbSvg({ sheet, structureClass }: { sheet: XMindSheet; structureClass: string }): ReactElement {
  const cfg = getSheetConfig(sheet)
  const theme = resolveSmartScheme(cfg.themeId, cfg.variation ?? "vivid-light")
  const rows = (sheet.rootTopic.children?.attached ?? []).slice(0, 4)
  const matrix = structureClass.includes("spreadsheet")
  const cols = matrix ? (cfg.matrixCols ?? [t('ttColDim1'), t('ttColDim2'), t('ttColDim3')]).slice(0, 3) : [t('ttLevelDefault', { n: 1 }), t('ttLevelDefault', { n: 2 }), t('ttLevelDefault', { n: 3 })]
  const W = 160
  const rowH = 13
  const y0 = Math.round((84 - rowH * (rows.length + 1)) / 2)
  const x0 = 8
  const labelW = matrix ? 40 : 0
  const colW = (W - x0 * 2 - labelW) / cols.length
  const clip = (s: string | undefined): string => (s ?? "").slice(0, 6)
  return (
    <svg className="xm-thumb-svg" viewBox="0 0 160 84" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="160" height="84" fill={theme.canvasBg} rx="4" />
      {/* 表头 */}
      <rect x={x0} y={y0} width={W - x0 * 2} height={rowH} rx="2.5" fill={theme.rootFill} />
      {matrix ? <text x={x0 + 4} y={y0 + 9.5} fontSize="6.5" fill={theme.rootText}>{t('ttRowColCorner')}</text> : null}
      {cols.map((c, i) => (
        <text key={c + i} x={x0 + labelW + colW * i + colW / 2} y={y0 + 9.5} fontSize="6.5" textAnchor="middle" fill={theme.rootText}>
          {clip(c)}
        </text>
      ))}
      {rows.map((row, ri) => {
        const y = y0 + rowH * (ri + 1)
        const color = theme.branches[ri % theme.branches.length]!
        const cells = row.children?.attached ?? []
        return (
          <g key={row.id}>
            {ri % 2 === 1 ? <rect x={x0} y={y} width={W - x0 * 2} height={rowH} fill={color + "14"} /> : null}
            <rect x={x0 + 1.5} y={y + 3} width={2.5} height={rowH - 6} rx={1} fill={color} />
            {cols.map((_, ci) => {
              const cx = x0 + labelW + colW * ci
              return (
                <g key={ci}>
                  <line x1={cx} y1={y} x2={cx} y2={y + rowH} stroke={theme.subText + "22"} strokeWidth="0.6" />
                  {matrix ? (
                    <>
                      {ci === 0 ? <text x={cx + 6} y={y + 9.5} fontSize="6.5" fontWeight="600" fill={theme.subText}>{clip(row.title)}</text> : null}
                      <text x={ci === 0 ? cx + labelW + 5 : cx + 5} y={y + 9.5} fontSize="6.5" fill={theme.subText}>{clip(cells[ci]?.title)}</text>
                    </>
                  ) : (
                    <>
                      {/* 树表：首列按行缩进 + 折线，子主题落第二列 */}
                      {ci === 0 ? (
                        <>
                          {ri > 0 ? <path d={"M " + (x0 + 6) + " " + (y - rowH + 7) + " V " + (y + 6.5) + " H " + (x0 + 14)} fill="none" stroke={color} strokeWidth="0.9" /> : null}
                          <text x={x0 + (ri > 0 ? 17 : 8)} y={y + 9.5} fontSize="6.5" fontWeight="600" fill={theme.subText}>{clip(row.title)}</text>
                        </>
                      ) : null}
                      {ci === 1 ? <text x={cx + 5} y={y + 9.5} fontSize="6.5" fill={theme.subText}>{clip(cells[0]?.title)}</text> : null}
                    </>
                  )}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

/** 空白导图专属缩略图：一个中心主题 + 四条虚线占位——和「经典放射导图」区分开 */
const BLANK_STUBS: Array<{ d: string; color: string; dot: [number, number] }> = (() => {
  const b = resolveSmartScheme('xmind-classic').branches
  return [
    { d: 'M 102 42 C 116 42 120 22 134 22', color: b[0]!, dot: [134, 22] },
    { d: 'M 102 42 C 116 42 120 62 134 62', color: b[1]!, dot: [134, 62] },
    { d: 'M 58 42 C 44 42 40 22 26 22', color: b[2]!, dot: [26, 22] },
    { d: 'M 58 42 C 44 42 40 62 26 62', color: b[3]!, dot: [26, 62] },
  ]
})()

export function BlankThumbSvg(): ReactElement {
  const theme = resolveSmartScheme('xmind-classic')
  return (
    <svg className="xm-thumb-svg" viewBox="0 0 160 84" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="160" height="84" fill={theme.canvasBg} rx="4" />
      {BLANK_STUBS.map((s) => (
        <g key={s.d}>
          <path d={s.d} fill="none" stroke={s.color} strokeWidth="1.2" strokeDasharray="3 3" strokeLinecap="round" />
          <circle cx={s.dot[0]} cy={s.dot[1]} r="3" fill="#FFFFFF" stroke={s.color} strokeWidth="1" opacity="0.55" />
        </g>
      ))}
      <rect x="58" y="33" width="44" height="18" rx="5" fill={theme.rootFill} />
      <text x="80" y="45" fontSize="8" fontWeight="600" textAnchor="middle" fill={theme.rootText}>{t('centralTopic')}</text>
    </svg>
  )
}

export function TemplateThumbSvg({ sheet, structureClass }: { sheet: XMindSheet; structureClass: string }): ReactElement {
  const thumb = useMemo(() => (isTableStructure(structureClass) ? null : layoutThumb(sheet)), [sheet, structureClass])
  if (!thumb) return <TableThumbSvg sheet={sheet} structureClass={structureClass} />
  return (
    <svg className="xm-thumb-svg" viewBox={`0 0 ${thumb.w} ${thumb.h}`} preserveAspectRatio="xMidYMid meet" dangerouslySetInnerHTML={{ __html: thumb.inner }} />
  )
}
