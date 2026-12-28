import { describe, expect, test } from 'vitest'
import { detectCodeLanguage, normalizeCodeLanguage } from './codeTools'

describe('code language detection', () => {
  test.each([
    ['const total = items.reduce((sum, item) => sum + item, 0)', 'javascript'],
    ['interface User { name: string }', 'typescript'],
    ['def solve():\n    print("done")', 'python'],
    ['public class Main { public static void main(String[] args) {} }', 'java'],
    ['#include <iostream>\nint main() { std::cout << "hi"; }', 'cpp'],
    ['using System;\nConsole.WriteLine("hi");', 'csharp'],
  ])('detects %s as %s', (source, expected) => {
    expect(detectCodeLanguage(source)).toBe(expected)
  })
  test('uses JavaScript as a safe default for empty or ambiguous code', () => {
    expect(detectCodeLanguage('')).toBe('javascript')
    expect(detectCodeLanguage('value = 42')).toBe('javascript')
  })
  test('normalizes common language aliases', () => {
    expect(normalizeCodeLanguage('ts')).toBe('typescript')
    expect(normalizeCodeLanguage('py')).toBe('python')
    expect(normalizeCodeLanguage('c#')).toBe('csharp')
  })
})
