import { expect, test } from 'vitest'
import { codeCompletions, detectCodeLanguage, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'

test('normalizes common editor language aliases', () => {
  expect(normalizeCodeLanguage('c++')).toBe('cpp')
  expect(normalizeCodeLanguage('cs')).toBe('csharp')
  expect(normalizeCodeLanguage('TS')).toBe('typescript')
  expect(normalizeCodeLanguage('.rs')).toBe('rust')
  expect(normalizeCodeLanguage('rs')).toBe('rust')
})

test('suggests language-specific keywords', () => {
  expect(codeCompletions('python')).toContain('def')
  expect(codeCompletions('csharp')).toContain('Console.WriteLine')
  expect(codeCompletions('cpp')).toContain('std')
  expect(codeCompletions('go')).toContain('func')
  expect(codeCompletions('rust')).toContain('fn')
  for (const language of ['javascript', 'typescript', 'python', 'java', 'cpp', 'csharp', 'go', 'rust']) {
    expect(codeCompletions(language).length, language).toBeGreaterThan(0)
  }
})

test('reports unmatched delimiters but ignores those in strings and comments', () => {
  expect(findDelimiterIssues('call(\")\") // }', 'javascript')).toEqual([])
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

test.each([
  ['const total = items.reduce((sum, item) => sum + item, 0)', 'javascript'],
  ['interface User { name: string }', 'typescript'],
  ['def solve():\n    print("done")', 'python'],
  ['public class Main { public static void main(String[] args) {} }', 'java'],
  ['#include <iostream>\nint main() { std::cout << "hi"; }', 'cpp'],
  ['using System;\nConsole.WriteLine("hi");', 'csharp'],
  ['package main\n\nfunc main() { fmt.Println("hello") }', 'go'],
  ['fn main() { println!("hello"); }', 'rust'],
  ['use std::io;\npub fn solve() {}', 'rust'],
])('detects %s as %s', (source, expected) => {
  expect(detectCodeLanguage(source)).toBe(expected)
})

test('uses JavaScript as a safe default for empty or ambiguous code', () => {
  expect(detectCodeLanguage('')).toBe('javascript')
  expect(detectCodeLanguage('value = 42')).toBe('javascript')
})
