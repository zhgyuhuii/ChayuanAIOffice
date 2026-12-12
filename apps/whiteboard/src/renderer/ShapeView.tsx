import type { FormulaShape, Shape } from '../shared/board'
import { DEFAULT_FORMULA_INK, FORMULA_PADDING } from './formula/edit'
import { useFormula } from './formula/mathjax'
import { FormulaSvg } from './formula/FormulaSvg'

// LOCAL(R51): 文本类对象（纯文本、画框标题、公式）的默认墨色随主题走——深色主题下
// 画布是深色，写死的深墨几乎看不见；导出时由 App 把这个变量解析成具体颜色。
const ink = 'var(--whiteboard-ink)'

const fontFamily = 'Noto Sans, system-ui, sans-serif'
let measure: CanvasRenderingContext2D | null | undefined

function linesFor(text: string, width: number, size: number): string[] {
  if (measure === undefined) measure = document.createElement('canvas').getContext('2d')
  if (measure) measure.font = `${size}px ${fontFamily}`
  const fits = (line: string) => (measure?.measureText(line).width ?? line.length * size) <= width
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''
    const words = paragraph.match(/[^\s\u3000-\u9fff]+|[\u3000-\u9fff]|\s+/gu) ?? []
    for (let word of words) {
      if (!fits(line + word) && line) {
        lines.push(line.trimEnd())
        line = ''
        word = word.trimStart()
      }
      if (fits(word)) {
        line += word
        continue
      }
      for (const character of word) {
        if (!fits(line + character) && line) {
          lines.push(line)
          line = ''
        }
        line += character
      }
    }
    lines.push(line)
    return lines
  })
}

function FormulaView({ shape, editing }: { shape: FormulaShape; editing: boolean }) {
  const result = useFormula(shape.latex)
  const { width, height } = shape
  // a formula left at the default ink follows the theme; a picked color stays
  const color = shape.color.toLowerCase() === DEFAULT_FORMULA_INK ? ink : shape.color
  return (
    <>
      <rect x={0} y={0} width={width} height={height} fill="transparent" />
      {result?.viewBox && result.body && !result.error ? (
        <FormulaSvg
          className="formula-svg"
          formula={result}
          x={FORMULA_PADDING}
          y={FORMULA_PADDING}
          width={Math.max(1, width - FORMULA_PADDING * 2)}
          height={Math.max(1, height - FORMULA_PADDING * 2)}
          preserveAspectRatio="xMidYMid meet"
          color={color}
          pointerEvents="none"
        />
      ) : editing || !shape.latex.trim() || result ? (
        // blank, or nothing to show for it yet (still converting, a syntax error,
        // the engine gave no verdict): the engine's own error box is never put on
        // the board — the editor's preview says what is wrong in words
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill="none"
          stroke="var(--accent)"
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      ) : null}
    </>
  )
}

export function ShapeView({ shape, editing = false }: { shape: Shape; editing?: boolean }) {
  const { type, x, y, width, height, color, id } = shape
  const stroke = '#334155'
  const box = { x: 0, y: 0, width, height }
  const frame = type === 'frame'
  const textOnly = type === 'text'
  const filled = type === 'note' || type === 'comment'
  const padding = textOnly ? 3 : 12
  const size = textOnly ? 24 : 16
  return (
    <g data-shape={id} transform={`translate(${x} ${y})`}>
      {type === 'image' && <image {...box} href={shape.src} preserveAspectRatio="none" />}
      {'points' in shape && (
        <>
          <polyline
            points={shape.points.map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {type === 'arrow' &&
            (() => {
              const [start, end] = shape.points
              const angle = Math.atan2(end.y - start.y, end.x - start.x)
              const arm = (offset: number) =>
                `${end.x - 13 * Math.cos(angle + offset)},${end.y - 13 * Math.sin(angle + offset)}`
              return (
                <polyline
                  points={`${arm(-0.52)} ${end.x},${end.y} ${arm(0.52)}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )
            })()}
        </>
      )}
      {type === 'ellipse' && (
        <ellipse
          cx={width / 2}
          cy={height / 2}
          rx={width / 2}
          ry={height / 2}
          fill={color}
          stroke={stroke}
        />
      )}
      {type === 'diamond' && (
        <polygon
          points={`${width / 2},0 ${width},${height / 2} ${width / 2},${height} 0,${height / 2}`}
          fill={color}
          stroke={stroke}
        />
      )}
      {(filled || type === 'rectangle' || frame || textOnly) && (
        <rect
          {...box}
          rx={filled ? 4 : type === 'rectangle' ? 3 : 0}
          fill={textOnly || frame ? 'transparent' : color}
          stroke={frame || type === 'rectangle' ? stroke : 'none'}
          strokeDasharray={frame ? '6 4' : undefined}
          pointerEvents={frame ? 'stroke' : undefined}
        />
      )}
      {type === 'formula' && <FormulaView shape={shape} editing={editing} />}
      {'text' in shape && !editing && shape.text && (
        <svg
          x={padding}
          y={frame ? -26 : padding}
          width={Math.max(1, width - padding * 2)}
          height={frame ? 24 : Math.max(1, height - padding * 2)}
          pointerEvents="none"
        >
          <text
            x={0}
            y={size}
            fontFamily={fontFamily}
            fontSize={size}
            fill={textOnly || frame ? ink : '#253247'}
          >
            {linesFor(shape.text, width - padding * 2, size).map((line, index) => (
              <tspan key={index} x={0} dy={index ? size * 1.35 : 0}>
                {line || '\u00a0'}
              </tspan>
            ))}
          </text>
        </svg>
      )}
    </g>
  )
}
