import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { renderMarkdown } from './Markdown'

test('renders Markdown and math while escaping raw HTML from generated output', () => {
  const html = renderToStaticMarkup(
    <>{renderMarkdown('## Result\n\n**safe** and $x^2$\n\n<script>alert(1)</script>')}</>,
  )

  expect(html).toContain('<h2>Result</h2>')
  expect(html).toContain('<strong>safe</strong>')
  expect(html).toContain('katex')
  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  expect(html).not.toContain('<script>')
})

test('renders LaTeX delimiters and fenced code blocks', () => {
  const html = renderToStaticMarkup(
    <>{renderMarkdown('Inline \\(x^2+1\\)\n\n\\[\\frac{a}{b}\\]\n\n```python\nprint("hello")\n```')}</>,
  )

  expect(html).toContain('katex')
  expect(html).toContain('<pre')
  expect(html).toContain('data-language="python"')
  // Fenced code is highlighted with highlight.js classes.
  expect(html).toContain('<span class="hljs-built_in">print</span>')
  expect(html).toContain('<span class="hljs-string">&quot;hello&quot;</span>')
})
