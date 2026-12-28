import { expect, test } from 'vitest'
import { asciiToLatex } from './ascii'

test('code-like maths', () => {
  expect(asciiToLatex('sum_(i=1)^n i^2')).toContain('_{i=1}^{n}')
  expect(asciiToLatex('int_0^oo e^(-x) dx')).toContain('^{\\infty')
  expect(asciiToLatex('int_0^oo e^(-x) dx')).not.toContain('differentialD')
  expect(asciiToLatex('[[1, 2], [3, 4]]')).toBe('\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}')
  expect(asciiToLatex('lim_(x->0) x')).toBe('\\lim_{x \\to 0} x')
  expect(asciiToLatex('{x}')).not.toMatch(/lbracex/)
  expect(asciiToLatex('\\frac{1}{2}')).toBe('\\frac{1}{2}')
})
