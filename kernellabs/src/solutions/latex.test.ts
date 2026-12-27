import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { cleanLatex, toDisplayLatex } from './latex'

const renders = (latex: string) => () => katex.renderToString(latex, { throwOnError: true, displayMode: true })

describe('solution maths', () => {
  it('lines up derivations on the first outer relation', () => {
    expect(toDisplayLatex(['x^{2}=4', '', 'x\\le 2'])).toBe('\\begin{aligned}x^{2}&=4 \\\\[4pt] x&\\le 2\\end{aligned}')
  })

  it('does not align inside brackets, matrices or longer commands', () => {
    const sum = '\\sum_{i=1}^{n}i=S'
    expect(toDisplayLatex([sum, '\\left(a=b\\right)', '\\leftarrow x'])).toContain('\\sum_{i=1}^{n}i&=S')
    expect(toDisplayLatex([sum, '\\left(a=b\\right)'])).toContain('&\\left(a=b\\right)')
    expect(toDisplayLatex([sum, '\\leftarrow x=1'])).toContain('\\leftarrow x&=1')
  })

  it('renders empty template boxes', () => {
    expect(cleanLatex('\\frac{\\placeholder{}}{2}')).toBe('\\frac{\\square }{2}')
    expect(renders(cleanLatex('\\sqrt{\\placeholder[a]{}}'))).not.toThrow()
  })

  it.each([
    ['\\frac{a}{b}'],
    ['\\begin{pmatrix}1 & 2\\\\3 & 4\\end{pmatrix}'],
    ['\\begin{vmatrix}a & b\\\\c & d\\end{vmatrix}'],
    ['\\sqrt[3]{x+1}'],
    ['\\sum_{k=1}^{n}k^{2}'],
    ['\\int_{0}^{1}x\\,\\mathrm{d}x'],
    ['\\lim_{x\\to0}\\frac{\\sin x}{x}'],
  ])('renders %s', (latex) => expect(renders(latex)).not.toThrow())

  it('renders an aligned derivation', () => {
    expect(renders(toDisplayLatex(['2x+4=10', '2x=6', 'x=3']))).not.toThrow()
  })
})
