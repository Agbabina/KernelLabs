import type { Question, Quiz } from './parse'

export interface QuizDraft { question: string; options: string[]; answer: number; explanation: string }

export const emptyQuizQuestion = (): QuizDraft => ({ question: '', options: ['', '', '', ''], answer: 0, explanation: '' })
export const emptyExamQuestion = (): Question => ({ question: '', marks: 5, difficulty: 'intermediate', answer: '', markingPoints: [] })

/** Drops empty options and says what is still missing, or returns the finished quiz. */
export function finishQuiz(title: string, drafts: QuizDraft[]): Quiz | string {
  if (!title.trim()) return 'Give it a title.'
  const questions = []
  for (const [i, draft] of drafts.entries()) {
    const filled = draft.options.map((text, n) => ({ text: text.trim(), n })).filter((option) => option.text)
    const answer = filled.findIndex((option) => option.n === draft.answer)
    if (!draft.question.trim()) return `Question ${i + 1} is empty.`
    if (filled.length < 2) return `Question ${i + 1} needs at least two options.`
    if (answer < 0) return `Mark the correct option in question ${i + 1}.`
    questions.push({ question: draft.question.trim(), options: filled.map((option) => option.text), answer, explanation: draft.explanation.trim() })
  }
  return { title: title.trim(), questions } as Quiz
}

export function finishExam(title: string, questions: Question[]) {
  if (!title.trim()) return 'Give it a title.'
  const empty = questions.findIndex((q) => !q.question.trim() || !(q.marks > 0))
  if (empty >= 0) return `Question ${empty + 1} needs text and marks.`
  return { title: title.trim(), questions: questions.map((q) => ({ ...q, question: q.question.trim(), markingPoints: q.markingPoints.map((point) => point.trim()).filter(Boolean) })) }
}
