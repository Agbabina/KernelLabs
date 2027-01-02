import { expect, test } from 'vitest'
import { looksLikeMarkdown, markdownToHtml } from './markdown'

test('highlights, callouts and unfinished tables are converted', () => {
  expect(markdownToHtml('a ==name== b')).toContain('<mark>name</mark>')
  expect(markdownToHtml('>[!tip] Try\n> do ==this==')).toContain('data-callout="tip"')
  expect(markdownToHtml('| a | b |\n| 1 | 2 |')).toContain('<table>')
  expect(markdownToHtml('`==x==` <img src=x>')).not.toMatch(/<mark>|<img/)
  expect(looksLikeMarkdown('if (a == b) return')).toBe(false)
})
