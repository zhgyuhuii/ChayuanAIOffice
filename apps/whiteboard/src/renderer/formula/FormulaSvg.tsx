// LOCAL(R51): 一段已转换的公式（MathJax 输出的 viewBox + 内部标记）。画布上是嵌在
// 场景 SVG 里的子 <svg>，编辑器预览里是独立 <svg>——同一份数据两处用；颜色一律走
// currentColor，由外层 color 属性决定墨色。
import type { SVGProps } from 'react'
import type { FormulaResult } from './mathjax'

// `formula` rather than `result`: React's SVGProps already owns `result` (filter output)
export function FormulaSvg({
  formula,
  ...props
}: { formula: FormulaResult } & SVGProps<SVGSVGElement>) {
  if (!formula.viewBox || !formula.body) return null
  const { x, y, width, height } = formula.viewBox
  return (
    <svg
      {...props}
      viewBox={`${x} ${y} ${width} ${height}`}
      // the box is the one the caller asked for, as an inline style: the upstream
      // "button svg { width: 20px; height: 20px }" rule would otherwise squeeze
      // every palette tile and gallery thumbnail into a 20px square
      style={{ width: props.width, height: props.height, ...props.style }}
      dangerouslySetInnerHTML={{ __html: formula.body }}
    />
  )
}
