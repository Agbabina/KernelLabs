import { describe, expect, it } from 'vitest'
import { gradeOf, percentOf } from './cbt'
import { emptyQuizQuestion, finishQuiz } from './writer'

describe('writing questions', () => {
  it('drops empty options and keeps the right answer', () => {
    const quiz = finishQuiz('Surds', [{ ...emptyQuizQuestion(), question: 'Root 4?', options: ['1', '', '2', ''], answer: 2 }])
    expect(quiz).toMatchObject({ questions: [{ options: ['1', '2'], answer: 1 }] })
  })
  it('says what is missing', () => {
    expect(finishQuiz('Surds', [emptyQuizQuestion()])).toBe('Question 1 is empty.')
  })
  it('grades', () => {
    expect([percentOf(3, 4), gradeOf(75), gradeOf(12), percentOf(0, 0)]).toEqual([75, 'A1', 'F9', 0])
  })
})
