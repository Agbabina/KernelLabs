import type { PipelineAction } from '../pipelines/types'
import { parseExam, parseFlashcards, parseQuiz, parseTodos, type Exam, type Flashcard, type Quiz, type Todo } from './parse'

export type StudyAction = 'flashcards-json' | 'quiz-json' | 'cbt-json' | 'exam-json' | 'todo-json'

export type StudyResult =
  | { kind: 'flashcards'; cards: Flashcard[] }
  | { kind: 'quiz'; quiz: Quiz }
  | { kind: 'cbt'; quiz: Quiz }
  | { kind: 'exam'; exam: Exam }
  | { kind: 'todos'; todos: Todo[] }

const JSON_ONLY = 'Reply with JSON only, no Markdown fence. Use $...$ for maths and escape backslashes. '

/** Sent with the card's prompt, so editing the prompt cannot break the reply format. */
export const STUDY_FORMAT: Record<StudyAction, string> = {
  'flashcards-json': JSON_ONLY + 'Shape: {"cards":[{"front":"","back":"","topic":""}]}. At most 20 cards.',
  'quiz-json': JSON_ONLY + 'Shape: {"title":"","questions":[{"question":"","options":["","","",""],"answer":0,"explanation":""}]}. answer is the index of the correct option. At most 10 questions.',
  'cbt-json': JSON_ONLY + 'Create a CBT-style objective exam. Shape: {"title":"","questions":[{"question":"","options":["","","",""],"answer":0,"explanation":""}]}. Include exactly four options per question and use the correct option index for answer. At most 40 questions.',
  'exam-json': JSON_ONLY + 'Shape: {"title":"","questions":[{"question":"","marks":5,"difficulty":"easy","answer":"","markingPoints":[""]}]}. At most 10 questions.',
  'todo-json': JSON_ONLY + 'Shape: {"todos":[{"title":"","priority":"Normal","date":"YYYY-MM-DD"}]}. priority is Low, Normal, High or Urgent. Leave date out unless the source gives one.',
}

export const isStudyAction = (action: PipelineAction): action is StudyAction => Object.hasOwn(STUDY_FORMAT, action)

export function readStudyReply(action: StudyAction, reply: string): StudyResult {
  try {
    if (action === 'flashcards-json') return { kind: 'flashcards', cards: parseFlashcards(reply) }
    if (action === 'cbt-json') return { kind: 'cbt', quiz: parseQuiz(reply) }
    if (action === 'quiz-json') return { kind: 'quiz', quiz: parseQuiz(reply) }
    if (action === 'exam-json') return { kind: 'exam', exam: parseExam(reply) }
    return { kind: 'todos', todos: parseTodos(reply) }
  } catch {
    throw new Error('The AI reply was not in the expected format. Run the card again.')
  }
}

/** Readable text for the card, and for notes the result is inserted into. */
export function studyMarkdown(result: StudyResult): string {
  if (result.kind === 'flashcards') return result.cards.map((card) => `**${card.front}**\n${card.back}`).join('\n\n')
  if (result.kind === 'todos') return result.todos.map((todo) => `- ${todo.title} (${todo.priority}${todo.date ? `, ${todo.date}` : ''})`).join('\n')
  if (result.kind === 'quiz' || result.kind === 'cbt') {
    return result.quiz.questions.map((q, i) =>
      `### ${i + 1}. ${q.question}\n${q.options.map((option, n) => `- ${'ABCDEFGH'[n]}. ${option}`).join('\n')}`).join('\n\n') +
      '\n\n## Answers\n' + result.quiz.questions.map((q, i) => `${i + 1}. ${'ABCDEFGH'[q.answer]}. ${q.explanation}`).join('\n')
  }
  return result.exam.questions.map((q, i) => `### ${i + 1}. ${q.question} (${q.marks} marks)`).join('\n\n') +
    '\n\n## Marking scheme\n' + result.exam.questions.map((q, i) => `${i + 1}. ${q.answer}`).join('\n')
}
