// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { clock, scoreQuiz, secondsLeft } from './cbt'
import { MAX_SOURCE, addToStudy } from './convert'
import { loadLibrary } from './store'

beforeEach(() => localStorage.clear())

const cards = async () => '{"cards":[{"front":"2+2","back":"4","topic":"maths"}]}'

test('text becomes flashcards, and doing it again replaces them', async () => {
  await addToStudy('flashcards', 'notes', 'card1', cards)
  await addToStudy('flashcards', 'notes', 'card1', cards)
  expect(loadLibrary().cards).toHaveLength(1)
})

test('long text is clipped and the user is told', async () => {
  let sent = ''
  const message = await addToStudy('flashcards', 'a'.repeat(MAX_SOURCE + 1), 's', async (_p, _a, input) => { sent = input; return cards() })
  expect(sent).toHaveLength(MAX_SOURCE)
  expect(message).toContain('too long')
})

test('a bad reply saves nothing', async () => {
  await expect(addToStudy('quiz', 'x', 's', async () => 'no')).rejects.toThrow('expected format')
  expect(loadLibrary().quizzes).toHaveLength(0)
})

test('CBT scoring and timer', () => {
  const quiz = { title: 't', questions: [{ question: 'q', options: ['a', 'b'], answer: 1, explanation: '' }] }
  expect(scoreQuiz(quiz, { 0: 1 })).toBe(1)
  expect(scoreQuiz(quiz, {})).toBe(0)
  expect(secondsLeft(1000, 5000)).toBe(0)
  expect(clock(65)).toBe('1:05')
})
