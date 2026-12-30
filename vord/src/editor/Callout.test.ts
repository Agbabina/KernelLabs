import { describe, expect, test } from 'vitest'
import { normalizeCalloutType, parseCalloutHeader, parseCalloutMarkdown, serializeCalloutMarkdown } from './Callout'

describe('Obsidian callouts', () => {
  test('parses fold state and title from callout headers', () => {
    expect(parseCalloutHeader('> [!example]- Solving x^2 - 5x + 6 = 0')).toEqual({
      type: 'example',
      collapsible: true,
      open: false,
      title: 'Solving x^2 - 5x + 6 = 0',
    })
    expect(parseCalloutHeader('> [!tip]+ A hint')).toEqual({
      type: 'tip',
      collapsible: true,
      open: true,
      title: 'A hint',
    })
    expect(parseCalloutHeader('> [!question]')).toEqual({
      type: 'question',
      collapsible: false,
      open: true,
      title: '',
    })
    expect(parseCalloutHeader('ordinary text')).toBeNull()
  })

  test('renders unknown callout types as notes', () => {
    expect(parseCalloutHeader('> [!custom]- Title')?.type).toBe('note')
    expect(normalizeCalloutType('custom')).toBe('note')
  })

  test('knows the maths callouts and folds them like the others', () => {
    expect(parseCalloutHeader('> [!definition]+ Derivative')).toEqual({
      type: 'definition',
      collapsible: true,
      open: true,
      title: 'Derivative',
    })
    expect(normalizeCalloutType('THEOREM')).toBe('theorem')
    expect(parseCalloutHeader('> [!proof]- Why it works')?.type).toBe('proof')
    expect(normalizeCalloutType('lemma')).toBe('note')
  })

  test('round-trips callout markdown including quoted body lines', () => {
    const lines = [
      '> [!example]- Solving x^2 - 5x + 6 = 0',
      '> Factorise: (x - 2)(x - 3) = 0, so x = 2 or x = 3.',
    ]

    for (const ending of ['\n', '\r\n']) {
      const markdown = `${lines.join(ending)}${ending}`
      const parsed = parseCalloutMarkdown(markdown)

      expect(parsed).not.toBeNull()
      expect(serializeCalloutMarkdown(parsed!)).toBe(markdown)
    }
  })
})
