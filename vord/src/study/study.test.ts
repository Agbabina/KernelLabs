import { describe, expect, it } from 'vitest'
import { parseExam, parseFlashcards } from './parse'
import { dueCards, review } from './review'
import { runPipeline } from './runPipeline'

describe('parsing', () => {
  it('keeps unescaped LaTeX and reads fenced JSON', () => {
    const reply = '```json\n{"cards":[{"front":"$\\frac{1}{2} \\times \\neq \\{x\\}$","back":"a\\nb"}]}\n```'
    const [card] = parseFlashcards(reply)
    expect(card.front).toBe('$\\frac{1}{2} \\times \\neq \\{x\\}$')
    expect(card.back).toBe('a\nb')
    expect(card.topic).toBe('General')
  })
  it('keeps LaTeX that is already escaped', () => {
    const reply = JSON.stringify({ cards: [{ front: '$\\sqrt{2}$', back: '"x"' }] })
    expect(parseFlashcards(reply)[0]).toMatchObject({ front: '$\\sqrt{2}$', back: '"x"' })
  })
  it('rejects broken replies', () => {
    expect(() => parseFlashcards('sorry')).toThrow()
    expect(() => parseFlashcards('{"cards":[{"front":"q"}]}')).toThrow()
    expect(() => parseExam('{"questions":[{"question":"q","answer":"a"}]}')).toThrow()
  })
})

describe('review dates', () => {
  it('doubles after Good and resets after Again', () => {
    const first = review(undefined, 'good', 0)
    expect(first.intervalDays).toBe(3)
    expect(review(first, 'good', 0).intervalDays).toBe(6)
    expect(review(first, 'again', 0)).toEqual({ intervalDays: 0, dueAt: 600000 })
    expect(dueCards([{ schedule: first }, {}], 0)).toEqual([{}])
  })
})

describe('run order', () => {
  const links = [
    { source: 'a', target: 'b' },
    { source: 'a', target: 'c' },
    { source: 'b', target: 'd' },
  ]
  it('passes outputs on and isolates a failed branch', async () => {
    const seen: Record<string, string[]> = {}
    const results = await runPipeline(['d', 'c', 'b', 'a'], links, async (id, inputs) => {
      seen[id] = inputs
      if (id === 'b') throw new Error('boom')
      return id.toUpperCase()
    })
    expect(seen.c).toEqual(['A'])
    expect(results.get('c')?.status).toBe('success')
    expect(results.get('b')?.status).toBe('error')
    expect(results.get('d')?.status).toBe('skipped')
  })
  it('rejects loops before running', async () => {
    let calls = 0
    const loop = [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }]
    await expect(runPipeline(['a', 'b'], loop, async () => String(calls++))).rejects.toThrow()
    expect(calls).toBe(0)
  })
})
