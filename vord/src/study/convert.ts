import { askAi } from '../editor/aiText'
import { STUDY_FORMAT, readStudyReply, type StudyAction } from './outputs'
import { addResult, loadLibrary, saveLibrary } from './store'

export type StudyKind = 'flashcards' | 'quiz' | 'exam'

const REQUESTS: Record<StudyKind, { action: StudyAction; prompt: string }> = {
  flashcards: { action: 'flashcards-json', prompt: 'Make active-recall flashcards from the source.' },
  quiz: { action: 'quiz-json', prompt: 'Make a multiple-choice test from the source with mixed difficulty.' },
  exam: { action: 'exam-json', prompt: 'Set an exam from the source with a marking scheme.' },
}

/** The backend rejects more than 20,000 characters of prompt and input together. */
export const MAX_SOURCE = 18_000

/** Turns any text into a Study item. Doing it again on the same source replaces the set. */
export async function addToStudy(kind: StudyKind, text: string, source: string, ask = askAi): Promise<string> {
  const { action, prompt } = REQUESTS[kind]
  const reply = await ask(`${prompt}\n\n${STUDY_FORMAT[action]}`, action, text.slice(0, MAX_SOURCE))
  const result = readStudyReply(action, reply)
  // Load after the reply, so changes made while waiting are kept.
  saveLibrary(addResult(loadLibrary(), `${source}:${kind}`, result))
  const saved = result.kind === 'flashcards' ? `${result.cards.length} flashcards saved`
    : result.kind === 'quiz' ? `${result.quiz.questions.length}-question test saved`
      : 'Exam saved'
  return text.length > MAX_SOURCE ? `${saved} (from the first part only; the text was too long)` : saved
}
