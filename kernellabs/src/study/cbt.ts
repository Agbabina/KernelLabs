import type { Quiz } from './parse'

export const scoreQuiz = (quiz: Quiz, answers: Record<number, number>) =>
  quiz.questions.filter((question, i) => answers[i] === question.answer).length

export const secondsLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000))

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
