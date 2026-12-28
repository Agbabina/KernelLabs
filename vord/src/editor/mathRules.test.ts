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
test('powers', () => {
  expect(run('x^2 ')).toBe('x^{2}')
  expect(run('x^2+y^2=z^2 ')).toBe('x^{2}+y^{2}=z^{2}')
  expect(run('e^(n+1) ')).toBe('e^{n+1}')
  expect(run('^_^ ')).toBeNull()
  expect(run('2+2=4 ')).toBeNull()
})
test('functions between sets', () => {
  const nr = 'f\\colon \\mathbb{N} \\to \\mathbb{R}'
  for (const typed of ['f:N->R ', 'f:N--> R ', 'f: NN --> RR ']) expect(run(typed)).toBe(nr)
  expect(run('g:X->Y ')).toBe('g\\colon X \\to Y')
})
