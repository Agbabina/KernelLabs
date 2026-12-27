/** Empty template boxes show as a small square instead of breaking the render. */
export const cleanLatex = (latex: string) =>
  latex.replace(/\\placeholder(\[[^\]]*\])?\{[^{}]*\}/g, '\\square ').trim()

const RELATION = /^(=|<|>|\\(leq|geq|le|ge|neq|ne|approx|equiv)(?![a-zA-Z]))/

/** Puts an alignment mark before the first relation that is not inside brackets or a matrix. */
function alignAtRelation(line: string): string {
  let depth = 0
  for (let i = 0; i < line.length; i++) {
    const rest = line.slice(i)
    if (depth === 0 && RELATION.test(rest)) return `${line.slice(0, i)}&${rest}`
    const open = rest.match(/^(\\begin\{[^}]*\}|\\left(?![a-zA-Z]).|\{)/)
    const close = rest.match(/^(\\end\{[^}]*\}|\\right(?![a-zA-Z]).|\})/)
    const token = open ?? close
    if (token) {
      depth += open ? 1 : -1
      i += token[0].length - 1
    } else if (rest[0] === '\\') {
      i += (rest.match(/^\\([a-zA-Z]+|.)/)?.[0].length ?? 1) - 1
    }
  }
  return `&${line}`
}

/** One line stays as it is; several lines become a derivation lined up on "=". */
export function toDisplayLatex(lines: string[]): string {
  const filled = lines.map(cleanLatex).filter(Boolean)
  if (filled.length < 2) return filled[0] ?? ''
  return `\\begin{aligned}${filled.map(alignAtRelation).join(' \\\\[4pt] ')}\\end{aligned}`
}
