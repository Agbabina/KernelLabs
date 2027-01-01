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


test('renders Obsidian callouts with nested Markdown and math', () => {
  const html = renderToStaticMarkup(
    <>{renderMarkdown('> [!theorem] Pythagoras\\n>\\n> **Statement:** $a^2+b^2=c^2$\\n>\\n> - Used in right triangles')}</>,
  )
  expect(html).toContain('pipeline-callout-theorem')
  expect(html).toContain('Pythagoras')
  expect(html).toContain('<strong>Statement:</strong>')
  expect(html).toContain('katex')
  expect(html).toContain('<ul>')
})

test('supports Obsidian aliases and collapsed callouts', () => {
  const html = renderToStaticMarkup(
    <>{renderMarkdown('> [!hint]- Try factoring\\n> This content is folded')}</>,
  )
  expect(html).toContain('pipeline-callout-tip')
  expect(html).toContain('<details')
  expect(html).not.toContain(' open=')
  expect(html).toContain('This content is folded')
})

test('opens callouts marked with plus', () => {
  const html = renderToStaticMarkup(
    <>{renderMarkdown('> [!note]+ Extra detail\\n> Visible by default')}</>,
  )
  expect(html).toContain('<details open="">')
  expect(html).toContain('Visible by default')
})
