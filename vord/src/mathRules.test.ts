import { expect, test } from 'vitest'
import { SHORTCUTS, toLatex } from './mathRules'

const run = (typed: string) => {
  for (const s of SHORTCUTS) {
    const m = typed.match(s.find)
    if (m) return s.latex(m)
  }
  return null
}

test('fractions', () => {
  expect(run('a/b ')).toBe('\\frac{a}{b}')
  expect(run('(x+1)/2 ')).toBe('\\frac{x+1}{2}')
  expect(run('pi/2 ')).toBe('\\frac{\\pi}{2}')
})
test('ordinary writing is left alone', () => {
  for (const s of ['and/or ', 'km/h ', 'see [1] ', 'http://x ', 'the data ']) expect(run(s)).toBeNull()
})
test('roots, matrices, Greek and snippets', () => {
  expect(run('sqrt(x+1)')).toBe('\\sqrt{x+1}')
  expect(run('[1,2;3,4]')).toBe('\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}')
  expect(run('theta ')).toBe('\\theta')
  expect(run('RR ')).toBe('\\mathbb{R}')
})
test('toLatex does not double escape', () => {
  expect(toLatex('\\alpha + beta')).toBe('\\alpha + \\beta')
  expect(toLatex('\\sqrt{2}')).toBe('\\sqrt{2}')
})
