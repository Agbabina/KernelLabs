import type { Quiz } from './parse'

export const scoreQuiz = (quiz: Quiz, answers: Record<number, number>) =>
  quiz.questions.filter((question, i) => answers[i] === question.answer).length

export const secondsLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000))

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const percentOf = (score: number, total: number) => total > 0 ? Math.round((score / total) * 100) : 0

/** WAEC-style letter grade for a percentage. */
export const gradeOf = (percent: number) =>
  ([[75, 'A1'], [70, 'B2'], [65, 'B3'], [60, 'C4'], [55, 'C5'], [50, 'C6'], [45, 'D7'], [40, 'E8']] as const)
    .find(([least]) => percent >= least)?.[1] ?? 'F9'
