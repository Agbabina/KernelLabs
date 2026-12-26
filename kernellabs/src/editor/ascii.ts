import { convertAsciiMathToLatex } from 'mathlive'

const tidy = (latex: string) =>
  latex
    .replace(/\\differentialD\s*/g, 'd')
    .replace(/\\(lbrace|rbrace|lbrack|rbrack)(?=[A-Za-z])/g, '\\$1 ')
    .trim()

const convert = (src: string) => tidy(convertAsciiMathToLatex(
  src
    .replace(/([_^])oo(?![A-Za-z])/g, '$1(∞)') // the converter needs the brackets after ^ and _
    .replace(/(?<![A-Za-z])oo(?![A-Za-z])/g, '∞'),
))

/** Plain "code-like" maths to LaTeX. Text that is already LaTeX is left alone. */
export function asciiToLatex(src: string): string {
  if (src.includes('\\')) return src

  // [[1,2],[3,4]] is a matrix
  const matrix = src.trim().match(/^\[\s*(\[[^[\]]*\](?:\s*,\s*\[[^[\]]*\])+)\s*\]$/)
  if (matrix) {
    const rows = [...matrix[1].matchAll(/\[([^[\]]*)\]/g)].map((r) => r[1].split(',').map((c) => convert(c)).join(' & '))
    return `\\begin{pmatrix} ${rows.join(' \\\\ ')} \\end{pmatrix}`
  }

  // lim_(x->0) ...
  const lim = src.match(/^\s*lim_\((.+?)->(.+?)\)\s*(.*)$/)
  if (lim) return `\\lim_{${convert(lim[1])} \\to ${convert(lim[2])}} ${convert(lim[3])}`.trim()

  return convert(src)
}
