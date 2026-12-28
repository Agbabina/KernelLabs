import { expect, test } from 'vitest'
import { readStudyReply, studyMarkdown } from './outputs'
import { addResult, rateCard } from './store'

const empty = { cards: [], quizzes: [], exams: [] }

test('a rerun keeps the review date of unchanged flashcards', () => {
  const result = readStudyReply('flashcards-json', '{"cards":[{"front":"Q","back":"A"}]}')
  const first = rateCard(addResult(empty, 'c1', result), addResult(empty, 'c1', result).cards[0].id, 'good')
  const rated = rateCard(addResult(empty, 'c1', result), 'missing', 'good')
  expect(rated.cards[0].schedule).toBeUndefined()
  const withDate = { ...first, cards: [{ ...addResult(empty, 'c1', result).cards[0], schedule: { intervalDays: 3, dueAt: 5 } }] }
  expect(addResult(withDate, 'c1', result).cards).toEqual(withDate.cards)
})

test('quiz and to-do replies are checked', () => {
  const quiz = readStudyReply('quiz-json', '{"questions":[{"question":"2+2","options":["3","4"],"answer":1}]}')
  expect(studyMarkdown(quiz)).toContain('1. B.')
  expect(() => readStudyReply('quiz-json', '{"questions":[{"question":"x","options":["a","b"],"answer":2}]}')).toThrow('expected format')
  expect(readStudyReply('todo-json', '{"todos":[{"title":"Read","priority":"huge","date":"soon"}]}'))
    .toEqual({ kind: 'todos', todos: [{ title: 'Read', priority: 'Normal', date: undefined }] })
})
