import type { Exam, Flashcard, Quiz } from './parse'
import { review, type Rating, type Schedule } from './review'
import type { StudyResult } from './outputs'

export type SavedCard = Flashcard & { id: string; source: string; schedule?: Schedule }
export type SavedQuiz = Quiz & { id: string; best?: number }
export type SavedExam = Exam & { id: string }
export interface Library { cards: SavedCard[]; quizzes: SavedQuiz[]; cbts?: SavedQuiz[]; exams: SavedExam[] }

const KEY = 'kernellabs.study'

export function loadLibrary(): Library {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Library>
    return { cards: saved.cards ?? [], quizzes: saved.quizzes ?? [], cbts: saved.cbts ?? [], exams: saved.exams ?? [] }
  } catch {
    return { cards: [], quizzes: [], cbts: [], exams: [] }
  }
}

export const LIBRARY_CHANGED = 'vord:library'

export function saveLibrary(library: Library) {
  localStorage.setItem(KEY, JSON.stringify(library))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LIBRARY_CHANGED))
}

/** Running a pipeline card again replaces its set; unchanged flashcards keep their review date. */
export function addResult(library: Library, source: string, result: StudyResult): Library {
  if (result.kind === 'flashcards') {
    const before = new Map(library.cards.filter((card) => card.source === source).map((card) => [card.front, card]))
    const cards = result.cards.map((card) => ({ ...card, source, id: before.get(card.front)?.id ?? crypto.randomUUID(), schedule: before.get(card.front)?.schedule }))
    return { ...library, cards: [...cards, ...library.cards.filter((card) => card.source !== source)] }
  }
  if (result.kind === 'quiz') return { ...library, quizzes: [{ ...result.quiz, id: source }, ...library.quizzes.filter((item) => item.id !== source)] }
  if (result.kind === 'cbt') {
    const cbts = library.cbts ?? []
    return { ...library, cbts: [{ ...result.quiz, id: source }, ...cbts.filter((item) => item.id !== source)] }
  }
  if (result.kind === 'exam') return { ...library, exams: [{ ...result.exam, id: source }, ...library.exams.filter((item) => item.id !== source)] }
  return library // to-dos live in the Tasks database
}

export const rateCard = (library: Library, id: string, rating: Rating, now = Date.now()): Library =>
  ({ ...library, cards: library.cards.map((card) => card.id === id ? { ...card, schedule: review(card.schedule, rating, now) } : card) })
