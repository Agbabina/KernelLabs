import { describe, expect, it } from 'vitest'
import { noteToHtml, noteToTex, texDocument, texEscape } from './note'

const doc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: '50% & more' }] },
    { type: 'paragraph', content: [{ type: 'text', text: '<b>', marks: [{ type: 'bold' }] }, { type: 'inlineMath', attrs: { latex: 'x^2' } }] },
    { type: 'codeBlock', content: [{ type: 'text', text: 'a_b \\end{verbatim}' }] },
  ],
}

describe('note export', () => {
  it('escapes words but keeps maths in TeX', () => {
    const tex = texDocument('A_1', noteToTex(doc))
    expect(tex).toContain('\\section*{50\\% \\& more}')
    expect(tex).toContain('\\textbf{<b>}$x^2$')
    expect(tex).toContain('\\title{A\\_1}')
    expect(tex.match(/\\end\{verbatim\}/g)).toHaveLength(1)
    expect(texEscape('a\\b{')).toBe('a\\textbackslash{}b\\{')
  })

  it('never lets note text become HTML', () => {
    const out = noteToHtml(doc)
    expect(out).toContain('<strong>&lt;b&gt;</strong>')
    expect(out).toContain('katex')
  })
})
