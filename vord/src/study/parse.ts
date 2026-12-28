export type Flashcard = { front: string; back: string; topic: string }
export type Question = {
  question: string
  marks: number
  difficulty: 'easy' | 'intermediate' | 'hard'
  answer: string
  markingPoints: string[]
}
export type Exam = { title: string; questions: Question[] }

const N_COMMANDS = ['nabla', 'neq', 'ne', 'neg', 'ni', 'not', 'notin', 'nu']

// Models often write LaTeX such as \frac without escaping it. JSON would read
// \f as a form feed and silently corrupt the maths, so double those first.
export function escapeLatex(json: string): string {
  return json.replace(/\\\\|\\"|\\\/|\\/g, (match, offset: number, all: string) => {
    if (match !== '\\') return match
    const rest = all.slice(offset + 1)
    if (/^u[0-9a-fA-F]{4}/.test(rest)) return match
    const word = rest.match(/^[a-zA-Z]+/)?.[0] ?? ''
    if (word.startsWith('n') && !N_COMMANDS.includes(word)) return match // newline
    if (/^[bfrt]$/.test(word)) return match
    return '\\\\'
  })
}

function readJson(reply: string): Record<string, unknown> {
  const start = reply.indexOf('{')
  const end = reply.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('The reply has no JSON')
  const value: unknown = JSON.parse(escapeLatex(reply.slice(start, end + 1)))
  return value as Record<string, unknown>
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

export function parseFlashcards(reply: string): Flashcard[] {
  const { cards } = readJson(reply)
  if (!Array.isArray(cards) || cards.length === 0) throw new Error('No flashcards in the reply')
  return cards.map((c) => {
    if (!isText(c?.front) || !isText(c?.back)) throw new Error('A flashcard is incomplete')
    return { front: c.front, back: c.back, topic: isText(c.topic) ? c.topic : 'General' }
  })
}

export function parseExam(reply: string): Exam {
  const { title, questions } = readJson(reply)
  if (!Array.isArray(questions) || questions.length === 0) throw new Error('No questions in the reply')
  return {
    title: isText(title) ? title : 'Untitled exam',
    questions: questions.map((q) => {
      if (!isText(q?.question) || !isText(q?.answer) || !(typeof q.marks === 'number' && q.marks > 0)) {
        throw new Error('A question is incomplete')
      }
      return {
        question: q.question,
        answer: q.answer,
        marks: q.marks,
        difficulty: ['easy', 'intermediate', 'hard'].includes(q.difficulty) ? q.difficulty : 'intermediate',
        markingPoints: Array.isArray(q.markingPoints) ? q.markingPoints.filter(isText) : [],
      }
    }),
  }
}

export type QuizQuestion = { question: string; options: string[]; answer: number; explanation: string }
export type Quiz = { title: string; questions: QuizQuestion[] }
export type Todo = { title: string; priority: 'Low' | 'Normal' | 'High' | 'Urgent'; date?: string }

export function parseQuiz(reply: string): Quiz {
  const { title, questions } = readJson(reply)
  if (!Array.isArray(questions) || questions.length === 0) throw new Error('No questions in the reply')
  return {
    title: isText(title) ? title : 'Untitled quiz',
    questions: questions.map((q) => {
      const options: unknown[] = Array.isArray(q?.options) ? q.options : []
      if (!isText(q?.question) || options.length < 2 || !options.every(isText) ||
        !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= options.length) {
        throw new Error('A quiz question is incomplete')
      }
      return { question: q.question, options: options as string[], answer: q.answer, explanation: isText(q.explanation) ? q.explanation : '' }
    }),
  }
}

export function parseTodos(reply: string): Todo[] {
  const { todos } = readJson(reply)
  if (!Array.isArray(todos) || todos.length === 0) throw new Error('No to-dos in the reply')
  return todos.map((t) => {
    if (!isText(t?.title)) throw new Error('A to-do is incomplete')
    return {
      title: t.title,
      priority: ['Low', 'Normal', 'High', 'Urgent'].includes(t.priority) ? t.priority : 'Normal',
      date: /^\d{4}-\d{2}-\d{2}$/.test(t.date ?? '') ? t.date : undefined,
    }
  })
}
