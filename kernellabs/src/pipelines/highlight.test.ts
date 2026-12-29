import { describe, expect, test } from 'vitest'
import { CODE_LANGUAGES, codeCompletions, detectCodeLanguage, normalizeCodeLanguage } from '../editor/codeTools'
import { highlightCode, lowlight } from './highlight'

describe('highlighting', () => {
  test('every editor language is registered for static highlighting', () => {
    for (const language of CODE_LANGUAGES) {
      expect(lowlight.registered(language.id), language.id).toBe(true)
    }
  })

  test('code is marked up with highlight.js classes', () => {
    const html = highlightCode('def area(r):\n    return 3.14 * r ** 2', 'python')
    expect(html).toContain('<span class="hljs-keyword">def</span>')
    expect(html).toContain('<span class="hljs-title function_">area</span>')
    expect(html).toContain('<span class="hljs-number">3.14</span>')
    expect(html).toContain('\n')
  })

  test('aliases resolve and HTML is escaped', () => {
    const html = highlightCode('if (a < b && c > d) x = "<tag>"', 'js')
    expect(html).toContain('hljs-keyword')
    expect(html).toContain('&lt;tag&gt;')
    expect(highlightCode('<x>', 'nope')).toBe('&lt;x&gt;')
    expect(highlightCode('<x>')).toBe('&lt;x&gt;')
  })
})

describe('code languages', () => {
  test('new languages and aliases normalise to registry ids', () => {
    expect(normalizeCodeLanguage('yml')).toBe('yaml')
    expect(normalizeCodeLanguage('bash')).toBe('shell')
    expect(normalizeCodeLanguage('tex')).toBe('latex')
    expect(normalizeCodeLanguage('Octave')).toBe('matlab')
    expect(normalizeCodeLanguage('xml')).toBe('html')
    expect(normalizeCodeLanguage('unknown-lang')).toBe('unknown-lang')
  })

  test('ids and aliases are unique', () => {
    const ids = CODE_LANGUAGES.map((language) => language.id)
    expect(new Set(ids).size).toBe(ids.length)
    const aliases = CODE_LANGUAGES.flatMap((language) => language.aliases ?? [])
    expect(aliases.filter((alias) => ids.includes(alias))).toEqual([])
    expect(new Set(aliases).size).toBe(aliases.length)
  })

  test('SQL and HTML are detected on auto', () => {
    expect(detectCodeLanguage('SELECT name FROM users WHERE id = 1')).toBe('sql')
    expect(detectCodeLanguage('<!DOCTYPE html>\n<html><body>Hi</body></html>')).toBe('html')
    expect(codeCompletions('sql')).toContain('SELECT')
  })
})
