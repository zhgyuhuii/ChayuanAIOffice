// LOCAL(R51): 公式编辑器的符号面板与常用公式库（MathType 式）。面板按钮上画的是该条
// 目的公式引擎渲染图（palettePreview 给出展示用的 LaTeX，所见即所得），引擎还没就绪
// 时先退回 `glyph` 文本；插入的是对应的 LaTeX，`latex` 里的 `{}` 是空槽位，由
// insertSnippet 落入选中内容或把光标放进去。
export interface PaletteItem {
  /** LaTeX put at the caret; `{}` marks an empty slot */
  latex: string
  /** text shown on the button until the rendered tile is available */
  glyph: string
  /** English / Chinese tooltip */
  name: [string, string]
}

/**
 * What a tile shows: the item as it reads on the canvas, with every empty slot
 * holding a placeholder box. A script with no base of its own stands on one, and
 * a big operator keeps its limits to the side so the tile stays one row tall.
 */
export function palettePreview(latex: string): string {
  if (!latex.includes('{}')) return latex
  const filled = latex.replaceAll('{}', '{\\square}')
  const based = /^[_^]/.test(filled) ? `{\\square}${filled}` : filled
  return based.replace(/^(\\sum|\\prod|\\lim)(?=[_^])/, '$1\\nolimits')
}

export interface PaletteSection {
  id: string
  name: [string, string]
  items: PaletteItem[]
}

const item = (latex: string, glyph: string, en: string, cn: string): PaletteItem => ({
  latex,
  glyph,
  name: [en, cn],
})

export const SYMBOL_SECTIONS: PaletteSection[] = [
  {
    id: 'operators',
    name: ['Operators', '运算符'],
    items: [
      item('+', '+', 'Plus', '加'),
      item('-', '−', 'Minus', '减'),
      item('\\times', '×', 'Times', '乘'),
      item('\\div', '÷', 'Divided by', '除'),
      item('\\pm', '±', 'Plus or minus', '正负'),
      item('\\mp', '∓', 'Minus or plus', '负正'),
      item('\\cdot', '⋅', 'Dot product', '点乘'),
      item('\\ast', '∗', 'Asterisk', '星号'),
      item('\\circ', '∘', 'Circle operator', '复合'),
      item('\\bullet', '∙', 'Bullet', '圆点'),
      item('\\cap', '∩', 'Intersection', '交集'),
      item('\\cup', '∪', 'Union', '并集'),
      item('\\wedge', '∧', 'Logical and', '与'),
      item('\\vee', '∨', 'Logical or', '或'),
      item('\\oplus', '⊕', 'Circled plus', '异或'),
      item('\\otimes', '⊗', 'Circled times', '张量积'),
      item('\\infty', '∞', 'Infinity', '无穷'),
    ],
  },
  {
    id: 'relations',
    name: ['Relations', '关系符'],
    items: [
      item('=', '=', 'Equals', '等于'),
      item('\\ne', '≠', 'Not equal', '不等于'),
      item('\\approx', '≈', 'Approximately', '约等于'),
      item('\\equiv', '≡', 'Identical to', '恒等于'),
      item('\\le', '≤', 'Less than or equal', '小于等于'),
      item('\\ge', '≥', 'Greater than or equal', '大于等于'),
      item('\\ll', '≪', 'Much less than', '远小于'),
      item('\\gg', '≫', 'Much greater than', '远大于'),
      item('\\sim', '∼', 'Similar to', '相似'),
      item('\\simeq', '≃', 'Asymptotically equal', '渐近等于'),
      item('\\cong', '≅', 'Congruent', '全等'),
      item('\\propto', '∝', 'Proportional to', '正比于'),
      item('\\in', '∈', 'Element of', '属于'),
      item('\\notin', '∉', 'Not an element of', '不属于'),
      item('\\subset', '⊂', 'Subset', '子集'),
      item('\\subseteq', '⊆', 'Subset or equal', '真子集或相等'),
      item('\\supset', '⊃', 'Superset', '超集'),
      item('\\emptyset', '∅', 'Empty set', '空集'),
      item('\\forall', '∀', 'For all', '任意'),
      item('\\exists', '∃', 'There exists', '存在'),
      item('\\neg', '¬', 'Not', '非'),
      item('\\partial', '∂', 'Partial derivative', '偏导'),
      item('\\nabla', '∇', 'Nabla', '梯度算子'),
    ],
  },
  {
    id: 'arrows',
    name: ['Arrows', '箭头'],
    items: [
      item('\\to', '→', 'Right arrow', '右箭头'),
      item('\\gets', '←', 'Left arrow', '左箭头'),
      item('\\uparrow', '↑', 'Up arrow', '上箭头'),
      item('\\downarrow', '↓', 'Down arrow', '下箭头'),
      item('\\leftrightarrow', '↔', 'Left and right arrow', '左右箭头'),
      item('\\Rightarrow', '⇒', 'Implies', '推出'),
      item('\\Leftarrow', '⇐', 'Implied by', '被推出'),
      item('\\Leftrightarrow', '⇔', 'If and only if', '当且仅当'),
      item('\\mapsto', '↦', 'Maps to', '映射到'),
      item('\\nearrow', '↗', 'North-east arrow', '右上箭头'),
      item('\\hookleftarrow', '↩', 'Left hook arrow', '左钩箭头'),
    ],
  },
  {
    id: 'greek',
    name: ['Greek letters', '希腊字母'],
    items: [
      item('\\alpha', 'α', 'alpha', '阿尔法'),
      item('\\beta', 'β', 'beta', '贝塔'),
      item('\\gamma', 'γ', 'gamma', '伽马'),
      item('\\delta', 'δ', 'delta', '德尔塔'),
      item('\\varepsilon', 'ε', 'epsilon', '伊普西隆'),
      item('\\zeta', 'ζ', 'zeta', '泽塔'),
      item('\\eta', 'η', 'eta', '伊塔'),
      item('\\theta', 'θ', 'theta', '西塔'),
      item('\\iota', 'ι', 'iota', '约塔'),
      item('\\kappa', 'κ', 'kappa', '卡帕'),
      item('\\lambda', 'λ', 'lambda', '拉姆达'),
      item('\\mu', 'μ', 'mu', '缪'),
      item('\\nu', 'ν', 'nu', '纽'),
      item('\\xi', 'ξ', 'xi', '克西'),
      item('\\pi', 'π', 'pi', '派'),
      item('\\rho', 'ρ', 'rho', '柔'),
      item('\\sigma', 'σ', 'sigma', '西格玛'),
      item('\\tau', 'τ', 'tau', '陶'),
      item('\\upsilon', 'υ', 'upsilon', '宇普西隆'),
      item('\\phi', 'φ', 'phi', '斐'),
      item('\\chi', 'χ', 'chi', '希'),
      item('\\psi', 'ψ', 'psi', '普西'),
      item('\\omega', 'ω', 'omega', '欧米伽'),
      item('\\Gamma', 'Γ', 'Gamma', '大写伽马'),
      item('\\Delta', 'Δ', 'Delta', '大写德尔塔'),
      item('\\Theta', 'Θ', 'Theta', '大写西塔'),
      item('\\Lambda', 'Λ', 'Lambda', '大写拉姆达'),
      item('\\Xi', 'Ξ', 'Xi', '大写克西'),
      item('\\Pi', 'Π', 'Pi', '大写派'),
      item('\\Sigma', 'Σ', 'Sigma', '大写西格玛'),
      item('\\Phi', 'Φ', 'Phi', '大写斐'),
      item('\\Psi', 'Ψ', 'Psi', '大写普西'),
      item('\\Omega', 'Ω', 'Omega', '大写欧米伽'),
    ],
  },
]

/** MathType-style templates: every `{}` is a slot the caret is dropped into */
export const STRUCTURE_SECTIONS: PaletteSection[] = [
  {
    id: 'structures',
    name: ['Structures', '结构'],
    items: [
      item('\\frac{}{}', '□⁄□', 'Fraction', '分式'),
      item('\\sqrt{}', '√□', 'Square root', '根式'),
      item('\\sqrt[n]{}', 'ⁿ√□', 'Nth root', 'n 次根式'),
      item('^{}', '□ⁿ', 'Superscript', '上标'),
      item('_{}', '□ₙ', 'Subscript', '下标'),
      item('_{}^{}', '□ₙⁿ', 'Sub- and superscript', '上下标'),
      item('\\sum_{}^{}', '∑□', 'Sum', '求和'),
      item('\\prod_{}^{}', '∏□', 'Product', '连乘'),
      item('\\int_{}^{}', '∫□', 'Integral', '积分'),
      item('\\oint_{}^{}', '∮□', 'Contour integral', '环路积分'),
      item('\\lim_{} \\to {}', 'lim□', 'Limit', '极限'),
      item('\\binom{}{}', '(□□)', 'Binomial', '组合数'),
      item('\\overline{}', '□̄', 'Overline', '上划线'),
      item('\\vec{}', '□⃗', 'Vector arrow', '向量箭头'),
      item('\\hat{}', '□̂', 'Hat', '尖帽子'),
      item('\\bar{}', '□̅', 'Bar', '平均'),
      item('\\tilde{}', '□̃', 'Tilde', '波浪号'),
      item('\\dot{}', '□̇', 'Dot', '导数点'),
      item('\\left( {} \\right)', '(□)', 'Parentheses', '圆括号'),
      item('\\left[ {} \\right]', '[□]', 'Brackets', '方括号'),
      item('\\left\\{ {} \\right\\}', '{□}', 'Braces', '花括号'),
      item('\\left| {} \\right|', '|□|', 'Absolute value', '绝对值'),
      item('\\left\\langle {} \\right\\rangle', '⟨□⟩', 'Angle brackets', '尖括号'),
      item('\\left\\lfloor {} \\right\\rfloor', '⌊□⌋', 'Floor', '下取整'),
      item('\\left\\lceil {} \\right\\rceil', '⌈□⌉', 'Ceiling', '上取整'),
      item(
        '\\begin{pmatrix}{} & {} \\\\ {} & {}\\end{pmatrix}',
        '[□□]',
        '2 × 2 matrix',
        '2×2 矩阵',
      ),
      item('{} + {} = {}', '□+□=□', 'Equation', '等式'),
      item('\\begin{cases}{} \\\\ {}\\end{cases}', '{□□', 'Cases', '分段函数'),
    ],
  },
]

/** ready-made formulas, each shown as its rendered preview */
export interface FormulaPreset {
  latex: string
  name: [string, string]
}

export const FORMULA_PRESETS: FormulaPreset[] = [
  { latex: 'E = mc^2', name: ['Mass–energy equivalence', '质能方程'] },
  { latex: 'a^2 + b^2 = c^2', name: ['Pythagorean theorem', '勾股定理'] },
  { latex: 'e^{i\\pi} + 1 = 0', name: ["Euler's identity", '欧拉恒等式'] },
  { latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', name: ['Quadratic formula', '求根公式'] },
  {
    latex: '\\frac{dy}{dx} = \\lim_{\\Delta x \\to 0} \\frac{\\Delta y}{\\Delta x}',
    name: ['Derivative', '导数定义'],
  },
  {
    latex: '\\int_{a}^{b} f(x)\\, dx = F(b) - F(a)',
    name: ['Fundamental theorem of calculus', '微积分基本公式'],
  },
  {
    latex: '(a + b)^n = \\sum_{k=0}^{n} \\binom{n}{k} a^{n-k} b^k',
    name: ['Binomial theorem', '二项式定理'],
  },
  { latex: 'e^x = \\sum_{n=0}^{\\infty} \\frac{x^n}{n!}', name: ['Taylor series', '泰勒级数'] },
  {
    latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x - \\mu)^2}{2\\sigma^2}}',
    name: ['Normal distribution', '正态分布'],
  },
  { latex: 'c^2 = a^2 + b^2 - 2ab\\cos C', name: ['Law of cosines', '余弦定理'] },
  { latex: 'A = P\\left(1 + \\frac{r}{n}\\right)^{nt}', name: ['Compound interest', '复利公式'] },
  {
    latex: 'A = \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix},\\quad \\det A = ad - bc',
    name: ['Matrix and determinant', '矩阵与行列式'],
  },
]
