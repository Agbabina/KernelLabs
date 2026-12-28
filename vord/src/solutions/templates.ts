export interface Template { name: string; show: string; insert: string }

const t = (name: string, show: string, insert = show): Template => ({ name, show, insert })
// #@ is whatever is selected (or just typed), #? is an empty box to tap and fill.
export const TEMPLATES: Record<string, Template[]> = {
  Basic: [
    t('Fraction', '\\frac{a}{b}', '\\frac{#@}{#?}'),
    t('Power', 'x^{n}', '#@^{#?}'),
    t('Subscript', 'x_{n}', '#@_{#?}'),
    t('Square root', '\\sqrt{x}', '\\sqrt{#0}'),
    t('Nth root', '\\sqrt[n]{x}', '\\sqrt[#?]{#0}'),
    t('Brackets', '(x)', '\\left(#0\\right)'),
    t('Square brackets', '[x]', '\\left[#0\\right]'),
    t('Absolute value', '|x|', '\\left|#0\\right|'),
    t('Plus', '+'), t('Minus', '-'), t('Times', '\\times'), t('Divide', '\\div'),
    t('Equals', '='), t('Not equal', '\\ne'), t('Less or equal', '\\le'), t('Greater or equal', '\\ge'),
    t('Plus or minus', '\\pm'), t('Therefore', '\\therefore'), t('Implies', '\\Rightarrow'), t('Infinity', '\\infty'),
  ],
  Calculus: [
    t('Derivative', '\\frac{d}{dx}', '\\frac{\\mathrm{d}}{\\mathrm{d}#?}'),
    t('Partial derivative', '\\frac{\\partial}{\\partial x}', '\\frac{\\partial}{\\partial #?}'),
    t('Integral', '\\int', '\\int #?\\,\\mathrm{d}#?'),
    t('Definite integral', '\\int_a^b', '\\int_{#?}^{#?}#?\\,\\mathrm{d}#?'),
    t('Summation', '\\sum', '\\sum_{#?}^{#?}#?'),
    t('Product', '\\prod', '\\prod_{#?}^{#?}#?'),
    t('Limit', '\\lim', '\\lim_{#?\\to #?}#?'),
  ],
  Matrices: [
    t('2 by 2 matrix', '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}', '\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}'),
    t('3 by 3 matrix', '\\begin{pmatrix}\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\end{pmatrix}', '\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}'),
    t('Column vector', '\\begin{pmatrix}x\\\\y\\end{pmatrix}', '\\begin{pmatrix}#?\\\\#?\\end{pmatrix}'),
    t('2 by 2 determinant', '\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}', '\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}'),
    t('3 by 3 determinant', '|A|_{3}', '\\begin{vmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{vmatrix}'),
  ],
  Greek: ['alpha', 'beta', 'gamma', 'delta', 'theta', 'lambda', 'mu', 'pi', 'rho', 'sigma', 'phi', 'omega', 'Delta', 'Sigma', 'Omega']
    .map((letter) => t(letter, `\\${letter}`)),
  Trig: ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'ln', 'log']
    .map((fn) => t(fn, `\\${fn}`, `\\${fn}\\left(#?\\right)`))
    .concat(t('Degrees', '90^\\circ', '^\\circ')),
}
