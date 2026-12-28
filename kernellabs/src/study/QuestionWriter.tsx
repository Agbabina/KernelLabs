import { useState } from 'react'
import type { Question } from './parse'
import type { SavedExam, SavedQuiz } from './store'
import { emptyExamQuestion, emptyQuizQuestion, finishExam, finishQuiz, type QuizDraft } from './writer'

type Props = { onCancel: () => void } & (
  | { kind: 'quiz'; start?: SavedQuiz; onSave: (quiz: SavedQuiz) => void }
  | { kind: 'exam'; start?: SavedExam; onSave: (exam: SavedExam) => void }
)

/** Write or change your own questions. Use $x^2$ for maths. */
export function QuestionWriter(props: Props) {
  const [title, setTitle] = useState(props.start?.title ?? '')
  const [quiz, setQuiz] = useState<QuizDraft[]>(() => props.kind === 'quiz' && props.start
    ? props.start.questions.map((q) => ({ question: q.question, options: [...q.options], answer: q.answer, explanation: q.explanation ?? '' }))
    : [emptyQuizQuestion()])
  const [exam, setExam] = useState<Question[]>(() => props.kind === 'exam' && props.start ? props.start.questions : [emptyExamQuestion()])
  const [problem, setProblem] = useState('')
  const count = props.kind === 'quiz' ? quiz.length : exam.length
  const setQ = (i: number, next: Partial<QuizDraft>) => setQuiz(quiz.map((q, n) => n === i ? { ...q, ...next } : q))
  const setE = (i: number, next: Partial<Question>) => setExam(exam.map((q, n) => n === i ? { ...q, ...next } : q))

  function save() {
    const id = props.start?.id ?? crypto.randomUUID()
    if (props.kind === 'quiz') {
      const done = finishQuiz(title, quiz)
      if (typeof done === 'string') setProblem(done)
      else props.onSave({ ...done, id })
    } else {
      const done = finishExam(title, exam)
      if (typeof done === 'string') setProblem(done)
      else props.onSave({ ...done, id })
    }
  }

  return (
    <div className="study-card writer">
      <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="For example: Surds practice" /></label>
      <p className="study-empty">Put maths between dollar signs, like $x^2$.</p>
      {props.kind === 'quiz' ? quiz.map((q, i) => (
        <fieldset key={i}>
          <legend>Question {i + 1}</legend>
          <textarea aria-label={`Question ${i + 1}`} rows={2} value={q.question} onChange={(event) => setQ(i, { question: event.target.value })} />
          {q.options.map((option, n) => (
            <div className="writer-option" key={n}>
              <input type="radio" name={`right-${i}`} aria-label={`Option ${n + 1} is correct`} checked={q.answer === n} onChange={() => setQ(i, { answer: n })} />
              <input aria-label={`Question ${i + 1} option ${n + 1}`} placeholder={`Option ${String.fromCharCode(65 + n)}`} value={option} onChange={(event) => setQ(i, { options: q.options.map((old, m) => m === n ? event.target.value : old) })} />
            </div>
          ))}
          <input aria-label={`Explanation ${i + 1}`} placeholder="Why is it correct? (optional)" value={q.explanation} onChange={(event) => setQ(i, { explanation: event.target.value })} />
          {count > 1 && <button type="button" onClick={() => setQuiz(quiz.filter((_, n) => n !== i))}>Remove question</button>}
        </fieldset>
      )) : exam.map((q, i) => (
        <fieldset key={i}>
          <legend>Question {i + 1}</legend>
          <textarea aria-label={`Question ${i + 1}`} rows={3} value={q.question} onChange={(event) => setE(i, { question: event.target.value })} />
          <div className="plan-toolbar">
            <label>Marks <input type="number" min={1} value={q.marks || ''} onChange={(event) => setE(i, { marks: Number(event.target.value) })} /></label>
            <label>Level <select value={q.difficulty} onChange={(event) => setE(i, { difficulty: event.target.value as Question['difficulty'] })}><option value="easy">Easy</option><option value="intermediate">Intermediate</option><option value="hard">Hard</option></select></label>
          </div>
          <textarea aria-label={`Answer ${i + 1}`} rows={2} placeholder="Model answer" value={q.answer} onChange={(event) => setE(i, { answer: event.target.value })} />
          <textarea aria-label={`Marking points ${i + 1}`} rows={2} placeholder="Marking points, one on each line" value={q.markingPoints.join('\n')} onChange={(event) => setE(i, { markingPoints: event.target.value.split('\n') })} />
          {count > 1 && <button type="button" onClick={() => setExam(exam.filter((_, n) => n !== i))}>Remove question</button>}
        </fieldset>
      ))}
      {problem && <p className="study-wrong" role="alert">{problem}</p>}
      <div className="plan-toolbar">
        <button type="button" onClick={() => props.kind === 'quiz' ? setQuiz([...quiz, emptyQuizQuestion()]) : setExam([...exam, emptyExamQuestion()])}>+ Question</button>
        <button type="button" className="primary" onClick={save}>Save</button>
        <button type="button" onClick={props.onCancel}>Cancel</button>
      </div>
    </div>
  )
}
