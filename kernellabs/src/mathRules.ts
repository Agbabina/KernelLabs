/** Typing shortcuts, kept as plain data and functions so they are easy to test and extend. */

const GREEK = 'alpha beta gamma delta epsilon zeta theta iota kappa lambda mu nu xi pi rho sigma tau phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega'.split(' ')
const greekPattern = GREEK.join('|')

/** Add your own snippets here. */
export const SNIPPETS: Record<string, string> = {
  RR: '\\mathbb{R}', NN: '\\mathbb{N}', ZZ: '\\mathbb{Z}', QQ: '\\mathbb{Q}', CC: '\\mathbb{C}',
  '->': '\\to', '=>': '\\implies', '<=': '\\le', '>=': '\\ge', '!=': '\\ne', oo: '\\infty',
}

/** Turns the inside of a shortcut into LaTeX: sqrt(), Greek names. */
export function toLatex(src: string): string {
  let out = src.replace(new RegExp(`(?<![\\\\A-Za-z])(${greekPattern})(?![A-Za-z])`, 'g'), '\\$1')
  let previous = ''
  while (out !== previous) {
    previous = out
    out = out.replace(/(?<![\\A-Za-z])sqrt\(((?:[^()]|\([^()]*\))*)\)/, '\\sqrt{$1}')
  }
  return out
}

const unwrap = (s: string) => (s.startsWith('(') && s.endsWith(')') ? s.slice(1, -1) : s)

export interface Shortcut {
  /** Must end with `$`. Group 1 is the part that gets replaced. */
  find: RegExp
  latex: (m: RegExpMatchArray) => string
  /** The trigger was a space, which should stay after the maths. */
  space?: boolean
}

// Words are deliberately excluded so that "and/or" or "km/h" stay as text.
const operand = `(?:\\d+|[A-Za-z]|${greekPattern}|sqrt\\([^()]*\\)|\\([^()]+\\))`

export const SHORTCUTS: Shortcut[] = [
  // $x^2$
  { find: /(?:^|[^$])(\$([^$]+)\$)$/, latex: (m) => toLatex(m[2]) },
  // a/b then space
  {
    find: new RegExp(`(?:^|\\s)((${operand})\\/(${operand}))\\s$`),
    latex: (m) => `\\frac{${toLatex(unwrap(m[2]))}}{${toLatex(unwrap(m[3]))}}`,
    space: true,
  },
  // sqrt(x)
  { find: /(?:^|\s)(sqrt\(((?:[^()]|\([^()]*\))+)\))$/, latex: (m) => toLatex(m[1]) },
  // [1,2;3,4]
  {
    find: /(?:^|\s)(\[([^[\]]*,[^[\]]*;[^[\]]*)\])$/,
    latex: (m) => {
      const rows = m[2].split(';').map((r) => r.split(',').map((c) => toLatex(c.trim())).join(' & '))
      return `\\begin{pmatrix} ${rows.join(' \\\\ ')} \\end{pmatrix}`
    },
  },
  // alpha then space
  { find: new RegExp(`(?:^|\\s)((${greekPattern}))\\s$`), latex: (m) => `\\${m[2]}`, space: true },
  // RR, ->, <= then space
  {
    find: /(?:^|\s)((RR|NN|ZZ|QQ|CC|->|=>|<=|>=|!=|oo))\s$/,
    latex: (m) => SNIPPETS[m[2]],
    space: true,
  },
]
