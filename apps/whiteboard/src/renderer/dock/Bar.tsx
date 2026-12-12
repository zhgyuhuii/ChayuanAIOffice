// LOCAL(R51): 一条可停靠工具条的外壳——抓手 + 内容 + （仅悬浮时）横竖切换钮。
// 横竖由 is-vertical / is-horizontal 两个类表达：内容按轴线排成一行或一列，
// 分隔线与抓手随轴线转向，所以同一段 JSX 放进哪条车道、横着还是竖着都成立。
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type { BarId } from './bars'
import { Icon } from '../icons'

function GripDots({ vertical }: { vertical: boolean }) {
  return (
    <svg
      width={vertical ? 6 : 10}
      height={vertical ? 10 : 6}
      viewBox={vertical ? '0 0 6 10' : '0 0 10 6'}
      fill="currentColor"
      aria-hidden="true"
    >
      {[0, 1, 2].flatMap((major) =>
        [0, 1].map((minor) => {
          const along = major * 4 + 1
          const across = minor * 4 + 1
          return (
            <circle
              key={`${major}-${minor}`}
              cx={vertical ? across : along}
              cy={vertical ? along : across}
              r={1}
            />
          )
        }),
      )}
    </svg>
  )
}

export function Bar({
  id,
  vertical,
  floating = false,
  label,
  gripLabel,
  flipLabel,
  onGripDown,
  onFlip,
  children,
}: {
  id: BarId
  vertical: boolean
  /** resting on the canvas: shows the orientation toggle */
  floating?: boolean
  label: string
  gripLabel: string
  flipLabel: string
  onGripDown: (event: ReactPointerEvent<HTMLElement>) => void
  onFlip?: () => void
  children: ReactNode
}) {
  return (
    <div
      className={`bar bar-${id} ${vertical ? 'is-vertical' : 'is-horizontal'}${floating ? ' is-float' : ''}`}
      role="toolbar"
      aria-label={label}
      data-bar={id}
    >
      <span className="bar-grip" title={gripLabel} aria-hidden="true" onPointerDown={onGripDown}>
        <GripDots vertical={vertical} />
      </span>
      <div className="bar-body">{children}</div>
      {floating && (
        <button
          className="bar-flip"
          type="button"
          title={flipLabel}
          aria-label={flipLabel}
          onClick={onFlip}
        >
          <Icon name="flip" />
        </button>
      )}
    </div>
  )
}
