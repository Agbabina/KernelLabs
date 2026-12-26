import { expect, test } from 'vitest'
import { codeCompletions, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'

test('normalizes common editor language aliases', () => {
  expect(normalizeCodeLanguage('c++')).toBe('cpp')
  expect(normalizeCodeLanguage('cs')).toBe('csharp')
  expect(normalizeCodeLanguage('TS')).toBe('typescript')
})

test('suggests language-specific keywords', () => {
  expect(codeCompletions('python')).toContain('def')
  expect(codeCompletions('csharp')).toContain('Console.WriteLine')
  expect(codeCompletions('cpp')).toContain('std')
  for (const language of ['javascript', 'typescript', 'java', 'cpp', 'csharp', 'python']) {
    expect(codeCompletions(language).length, language).toBeGreaterThan(0)
  }
})

test('reports unmatched delimiters but ignores those in strings and comments', () => {
  expect(findDelimiterIssues('call(")") // }', 'javascript')).toEqual([])
  const issues = findDelimiterIssues('call([1, 2)', 'javascript')
  expect(issues.some((issue) => issue.message === "Unexpected closing ')'")).toBe(true)
  expect(issues.some((issue) => issue.message === "Missing closing ']'")).toBe(true)
})

test('reports unclosed strings and Python delimiters', () => {
  const stringIssues = findDelimiterIssues('print("unfinished)', 'python')
  expect(stringIssues.some((issue) => issue.message === 'Unclosed string literal')).toBe(true)
  const delimiterIssues = findDelimiterIssues('items = [1, 2', 'python')
  expect(delimiterIssues.some((issue) => issue.message === "Missing closing ']'")).toBe(true)
})
