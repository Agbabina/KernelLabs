import type { JSONContent } from '@tiptap/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { renderSolutionContent } from './solutionDocument'

test('typesets fractions, matrices, roots, sums, and aligned derivations in solution previews', () => {
  const document: JSONContent = {
    type: 'doc',
    content: [
      { type: 'blockMath', attrs: { latex: String.raw`\frac{a}{b}` } },
      { type: 'blockMath', attrs: { latex: String.raw`\begin{bmatrix}1&2\\3&4\end{bmatrix}` } },
      { type: 'blockMath', attrs: { latex: String.raw`\sqrt{x+1}` } },
      { type: 'blockMath', attrs: { latex: String.raw`\sum_{i=1}^{n}i` } },
      { type: 'blockMath', attrs: { latex: String.raw`\begin{aligned}y&=mx+b\\m&=2\end{aligned}` } },
    ],
  }

  const html = renderToStaticMarkup(<>{renderSolutionContent(document)}</>)

  expect((html.match(/class="solution-math-display"/g) ?? []).length).toBe(5)
  expect((html.match(/katex-display/g) ?? []).length).toBe(5)
  const visibleMarkup = html.replace(/<annotation[\s\S]*?<\/annotation>/g, '')
  expect(visibleMarkup).not.toContain('\\begin{aligned}')
})
