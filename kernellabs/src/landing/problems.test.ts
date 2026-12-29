import { describe, expect, test } from 'vitest'
import { PRACTICE, TOPICS, practiceNote } from './problems'

describe('practice problems', () => {
  test('every problem is complete and tied to a topic', () => {
    expect(PRACTICE.length).toBeGreaterThanOrEqual(6)
    for (const problem of PRACTICE) {
      expect(problem.statement).toMatch(/[.?]$/)
      expect(problem.hints.length).toBeGreaterThanOrEqual(2)
      expect(problem.solution.length).toBeGreaterThan(0)
      expect(problem.answer.length).toBeGreaterThan(0)
      expect(problem.method.length).toBeGreaterThan(0)
      expect(TOPICS[problem.topic]).toBeTruthy()
    }
    expect(new Set(PRACTICE.map((problem) => problem.id)).size).toBe(PRACTICE.length)
    expect(new Set(PRACTICE.map((problem) => problem.topic)).size).toBe(3)
  })

  test('LaTeX survives the string literals: no lost backslashes, no control characters', () => {
    const texts = PRACTICE.flatMap((problem) => [problem.statement, problem.story ?? '', ...problem.hints, ...problem.solution, problem.answer, ...problem.checks ?? []])
    for (const text of texts) {
      // \\d, \\t, \\f, \\v in a plain string would silently become d, a tab, a form feed or a vertical tab.
      expect(text, text).not.toMatch(/[\x00-\x08\x0b\x0c\x0e-\x1f]/)
      expect(text, text).not.toMatch(/(?<!\\)\b(?:dfrac|frac|times|varepsilon|sqrt|text|lim|blacksquare)\b/)
    }
    expect(PRACTICE.find((problem) => problem.id === 'sine')!.statement).toContain('\\dfrac{\\sin 3x}{x}')
  })

  test('a problem opens as a note with a method callout and a problem block', () => {
    const ladder = PRACTICE.find((problem) => problem.id === 'ladder')!
    const doc = practiceNote(ladder)
    const types = doc.content!.map((block) => block.type)
    expect(types[0]).toBe('heading')
    expect(types).toContain('callout')
    expect(types.at(-1)).toBe('problem')
    const callout = doc.content!.find((block) => block.type === 'callout')!
    expect(callout.attrs!).toMatchObject({ type: 'tip', title: 'Method' })
    const problem = doc.content!.at(-1)!.attrs!.problem
    expect(problem.hints).toEqual(ladder.hints)
    expect(problem.solution).toContain('dx')
    expect(problem.checks!.length).toBe(3)
    // Story and question are separate paragraphs; inline maths became equation nodes, not raw dollars.
    const paragraphs = doc.content!.filter((block) => block.type === 'paragraph')
    expect(paragraphs).toHaveLength(2)
    expect(JSON.stringify(paragraphs)).not.toContain('\\\\n')
    expect(JSON.stringify(paragraphs)).not.toContain('$')
    expect(JSON.stringify(paragraphs)).toContain('inlineMath')
    expect(problem.solution.split('\n')).toEqual(ladder.solution)
  })
})
