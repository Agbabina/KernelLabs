import { useEffect, useState } from 'react'
import { renderMarkdown } from '../pipelines/Markdown'
import { dueCards } from '../study/review'
import { LIBRARY_CHANGED, loadLibrary, rateCard, saveLibrary, type Library, type SavedCard, type SavedExam, type SavedQuiz } from '../study/store'
import { clock, gradeOf, percentOf } from '../study/cbt'
import { QuestionWriter } from '../study/QuestionWriter'
import { useCountdown } from '../study/useCountdown'
import type { Note } from '../storage/types'
import { CbtTest } from './CbtTest'

const TABS = ['Flashcards', 'Quizzes', 'CBTs', 'Exams', 'To-dos'] as const

interface Props {
  todos: Note[]
  onUpdate: (note: Note) => void
  onAddTodo: (title: string) => void
  onOpenTasks: () => void
  onOpenPipelines: () => void
  initialTab?: (typeof TABS)[number]
}

export function StudyView({ todos, onUpdate, onAddTodo, onOpenTasks, onOpenPipelines, initialTab }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Flashcards')
  useEffect(() => { if (initialTab) setTab(initialTab) }, [initialTab])
  const [library, setLibrary] = useState(loadLibrary)
  const [test, setTest] = useState<string | null>(null)
  // The id being written: '' for a new one, null when the writer is closed.
  const [writing, setWriting] = useState<string | null>(null)
  useEffect(() => setWriting(null), [tab])
  const change = (next: Library) => { saveLibrary(next); setLibrary(next) }
  useEffect(() => {
    const reload = () => setLibrary(loadLibrary())
    window.addEventListener(LIBRARY_CHANGED, reload)
    return () => window.removeEventListener(LIBRARY_CHANGED, reload)
  }, [])
  const testing = library.quizzes.find((quiz) => quiz.id === test)
  const saveScore = (id: string, score: number) => {
    const current = loadLibrary()
    change({ ...current, quizzes: current.quizzes.map((item) => item.id === id ? { ...item, best: Math.max(score, item.best ?? 0) } : item) })
  }
  const counts: Record<(typeof TABS)[number], number> = {
    Flashcards: library.cards.length,
    Quizzes: library.quizzes.length,
    CBTs: (library.cbts ?? []).length,
    Exams: library.exams.length,
    'To-dos': todos.filter((todo) => todo.properties?.status !== 'Done').length,
  }

  const empty = (text: string) => (
    <div className="plan-toolbar study-empty">
      <span>{text}</span>
      <button type="button" onClick={onOpenPipelines}>Open Pipelines</button>
    </div>
  )

  return (
    <div className="study-view">
      <h1>Study corner</h1>
      <p className="study-empty">{dueCards<SavedCard>(library.cards, Date.now()).length} due for review. To add more, use “Add to Study” on any pipeline result.</p>
      <nav className="plan-tabs" aria-label="Study view">
        {TABS.map((name) => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}>{name} <span className="study-count">{counts[name]}</span></button>)}
      </nav>
      {(tab === 'Quizzes' || tab === 'CBTs' || tab === 'Exams') && (writing === null
        ? <div className="plan-toolbar"><button type="button" className="primary" onClick={() => setWriting('')}>+ Write your own</button></div>
        : tab === 'Exams'
          ? <QuestionWriter key={writing} kind="exam" start={library.exams.find((item) => item.id === writing)} onCancel={() => setWriting(null)}
              onSave={(exam) => { change({ ...library, exams: upsert(library.exams, exam) }); setWriting(null) }} />
          : <QuestionWriter key={writing} kind="quiz" start={(tab === 'CBTs' ? library.cbts ?? [] : library.quizzes).find((item) => item.id === writing)} onCancel={() => setWriting(null)}
              onSave={(quiz) => { change(tab === 'CBTs' ? { ...library, cbts: upsert(library.cbts ?? [], quiz) } : { ...library, quizzes: upsert(library.quizzes, quiz) }); setWriting(null) }} />)}
      {tab === 'Flashcards' && (library.cards.length
        ? <Flashcards library={library} onChange={change} />
        : empty('No flashcards yet. Run a Flashcards card to make some.'))}
      {tab === 'Quizzes' && (library.quizzes.length
        ? library.quizzes.map((quiz) => (
          <div key={quiz.id} className="study-item">
            <QuizRunner quiz={quiz} onScore={(score) => saveScore(quiz.id, score)} />
            <button type="button" className="primary" onClick={() => setTest(quiz.id)}>CBT mode</button>
            <ItemActions onEdit={() => setWriting(quiz.id)} onDelete={() => change({ ...library, quizzes: library.quizzes.filter((item) => item.id !== quiz.id) })} />
          </div>
        ))
        : empty('No quizzes yet. Run a Quiz card to make one.'))}
      {tab === 'CBTs' && ((library.cbts ?? []).length
        ? (library.cbts ?? []).map((quiz) => <div key={quiz.id} className="study-item">
          <QuizRunner quiz={quiz} cbt onScore={(score) => change({ ...library, cbts: (library.cbts ?? []).map((item) => item.id === quiz.id ? { ...item, best: Math.max(score, item.best ?? 0) } : item) })} />
          <ItemActions onEdit={() => setWriting(quiz.id)} onDelete={() => change({ ...library, cbts: (library.cbts ?? []).filter((item) => item.id !== quiz.id) })} />
        </div>)
        : empty('No CBTs yet. Run a Timed CBT Exam card to create one.'))}
      {tab === 'Exams' && (library.exams.length
        ? library.exams.map((exam) => <div key={exam.id} className="study-item">
          <ExamPaper exam={exam} />
          <ItemActions onEdit={() => setWriting(exam.id)} onDelete={() => change({ ...library, exams: library.exams.filter((item) => item.id !== exam.id) })} />
        </div>)
        : empty('No exams yet. Run a Practice Exam card to make one.'))}
      {testing && <CbtTest quiz={testing} onScore={(score) => saveScore(testing.id, score)} onClose={() => setTest(null)} />}
      {tab === 'To-dos' && <Todos todos={todos} onUpdate={onUpdate} onAddTodo={onAddTodo} onOpenTasks={onOpenTasks} />}
    </div>
  )
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((old) => old.id === item.id) ? list.map((old) => old.id === item.id ? item : old) : [item, ...list]

function ItemActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="plan-toolbar item-actions">
      <button type="button" onClick={onEdit}>Edit</button>
      {sure
        ? <><span>Delete it?</span><button type="button" onClick={onDelete}>Yes</button><button type="button" onClick={() => setSure(false)}>No</button></>
        : <button type="button" onClick={() => setSure(true)}>Delete</button>}
    </div>
  )
}

function Flashcards({ library, onChange }: { library: Library; onChange: (next: Library) => void }) {
  const [query, setQuery] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [shown, setShown] = useState(false)
  const words = query.trim().toLowerCase()
  const matches = library.cards.filter((card) => `${card.front} ${card.back} ${card.topic}`.toLowerCase().includes(words))
  const due = dueCards<SavedCard>(matches, Date.now())
  const current = due[0]
  const [editing, setEditing] = useState<SavedCard | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [topic, setTopic] = useState('')
  function edit(card?: SavedCard) {
    setFormOpen(Boolean(card));
    setEditing(card ?? null); setFront(card?.front ?? ''); setBack(card?.back ?? ''); setTopic(card?.topic ?? 'General')
  }
  function saveCard(event: React.FormEvent) {
    event.preventDefault()
    if (!front.trim() || !back.trim()) return
    const card: SavedCard = { id: editing?.id ?? crypto.randomUUID(), source: editing?.source ?? 'manual', front: front.trim(), back: back.trim(), topic: topic.trim() || 'General', schedule: editing?.schedule }
    onChange({ ...library, cards: editing ? library.cards.map((item) => item.id === card.id ? card : item) : [card, ...library.cards] })
    edit()
    setFormOpen(false)
  }

  return (
    <>
      <div className="plan-toolbar">
        <input aria-label="Search flashcards" placeholder="Search flashcards…" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button type="button" onClick={() => { setReviewing(!reviewing); setShown(false) }}>{reviewing ? 'Show all' : `Review (${due.length} due)`}</button>
        <button type="button" onClick={() => { edit(); setFormOpen(true) }}>Create flashcard</button>
      </div>
      {formOpen && <form className="study-card study-card-form" onSubmit={saveCard}>
        <label>Front<input aria-label="Flashcard front" value={front} onChange={(event) => setFront(event.target.value)} /></label>
        <label>Back<textarea aria-label="Flashcard back" rows={3} value={back} onChange={(event) => setBack(event.target.value)} /></label>
        <label>Topic<input aria-label="Flashcard topic" value={topic} onChange={(event) => setTopic(event.target.value)} /></label>
        <button type="submit">Save flashcard</button><button type="button" onClick={() => edit()}>Cancel</button>
      </form>}
      {reviewing ? (current ? (
        <div className="study-card study-review">
          <small>{current.topic}</small>
          <div>{renderMarkdown(current.front)}</div>
          {shown ? (
            <>
              <hr />
              <div>{renderMarkdown(current.back)}</div>
              <div className="plan-toolbar">
                {(['again', 'hard', 'good'] as const).map((rating) => (
                  <button key={rating} type="button" onClick={() => { onChange(rateCard(library, current.id, rating)); setShown(false) }}>{rating[0].toUpperCase() + rating.slice(1)}</button>
                ))}
              </div>
            </>
          ) : <button type="button" onClick={() => setShown(true)}>Show answer</button>}
        </div>
      ) : <p className="study-empty">Nothing due. Come back later.</p>) : (
        <div className="study-grid">
          {matches.map((card) => (
            <details key={card.id} className="study-card">
              <summary>{renderMarkdown(card.front)}</summary>
              {renderMarkdown(card.back)}
              <small>{card.topic}</small>
              <button type="button" onClick={() => edit(card)}>Edit</button>
              <button type="button" onClick={() => onChange({ ...library, cards: library.cards.filter((item) => item.id !== card.id) })}>Delete</button>
            </details>
          ))}
        </div>
      )}
    </>
  )
}

function QuizRunner({ quiz, onScore, cbt = false }: { quiz: SavedQuiz; onScore: (score: number) => void; cbt?: boolean }) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [checked, setChecked] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [minutes, setMinutes] = useState(cbt ? 30 : 10)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (!started || checked || seconds <= 0) return
    const timer = window.setInterval(() => setSeconds((left) => left - 1), 1000)
    return () => window.clearInterval(timer)
  }, [started, checked, seconds])
  useEffect(() => { if (started && seconds === 0 && !checked) { setChecked(true); onScore(quiz.questions.filter((q, i) => answers[i] === q.answer).length) } }, [seconds, started, checked, answers, onScore, quiz.questions])
  const score = quiz.questions.filter((q, i) => answers[i] === q.answer).length
  return (
    <details className="study-card">
      <summary>{quiz.title} · {quiz.questions.length} questions{quiz.best !== undefined && ` · best ${quiz.best}`}</summary>
      {!started && !checked ? <div className="plan-toolbar"><label>Time limit <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}><option value={5}>5 minutes</option><option value={10}>10 minutes</option><option value={20}>20 minutes</option><option value={30}>30 minutes</option></select></label><button type="button" onClick={() => { setSeconds(minutes * 60); setStarted(true) }}>Start timed {cbt ? 'CBT' : 'quiz'}</button></div> : <p className="study-timer" role="timer">{checked ? 'Attempt finished' : `Time left ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</p>}
      {started && quiz.questions.map((q, i) => (
        <fieldset key={i} disabled={checked}>
          <legend>{renderMarkdown(q.question)}</legend>
          {q.options.map((option, n) => (
            <label key={n} className={checked && n === q.answer ? 'study-right' : checked && n === answers[i] ? 'study-wrong' : ''}>
              <input type="radio" name={`${quiz.id}-${i}`} checked={answers[i] === n} onChange={() => setAnswers({ ...answers, [i]: n })} />
              {renderMarkdown(option)}
            </label>
          ))}
          {checked && q.explanation && <div className="study-empty">{renderMarkdown(q.explanation)}</div>}
        </fieldset>
      ))}
      <div className="plan-toolbar">
        {checked
          ? <><strong>{score} / {quiz.questions.length} · {percentOf(score, quiz.questions.length)}% · {gradeOf(percentOf(score, quiz.questions.length))}</strong><button type="button" onClick={() => { setAnswers({}); setChecked(false); setStarted(false) }}>Try again</button></>
          : <button type="button" disabled={!started} onClick={() => { setChecked(true); onScore(score) }}>Submit and grade</button>}
      </div>
    </details>
  )
}

function ExamPaper({ exam }: { exam: SavedExam }) {
  const [marking, setMarking] = useState(false)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [given, setGiven] = useState<Record<number, number>>({})
  const total = exam.questions.reduce((sum, q) => sum + q.marks, 0)
  const scored = Object.values(given).reduce((sum, mark) => sum + mark, 0)
  const left = useCountdown(endsAt)
  const over = endsAt !== null && Date.now() >= endsAt
  return (
    <details className="study-card">
      <summary>{exam.title} · {total} marks</summary>
      <div className="plan-toolbar">
        {endsAt === null
          ? <button type="button" onClick={() => { setMarking(false); setEndsAt(Date.now() + Math.max(10, total) * 60_000) }}>Start timed exam ({Math.max(10, total)} min)</button>
          : <><strong className="cbt-timer">{over ? 'Time is up' : clock(left)}</strong><button type="button" onClick={() => { setEndsAt(null); setMarking(true) }}>Finish and mark</button></>}
      </div>
      {exam.questions.map((q, i) => (
        <section key={i}>
          <strong>{i + 1}. ({q.marks} marks, {q.difficulty})</strong>
          {renderMarkdown(q.question)}
          <textarea aria-label={`Answer to question ${i + 1}`} rows={3} readOnly={over} />
          {marking && (
            <div>
              <div className="study-right">{renderMarkdown(q.answer)}{q.markingPoints.map((point) => <div key={point}>✓ {point}</div>)}</div>
              <label>Your marks <input type="number" min={0} max={q.marks} value={given[i] ?? ''} onChange={(event) => setGiven({ ...given, [i]: Math.min(q.marks, Math.max(0, Number(event.target.value))) })} /> / {q.marks}</label>
            </div>
          )}
        </section>
      ))}
      <div className="plan-toolbar">
        <button type="button" disabled={endsAt !== null} onClick={() => setMarking(!marking)}>{marking ? 'Hide' : 'Show'} marking scheme</button>
        {marking && <strong>Score: {scored} / {total} · {percentOf(scored, total)}% · {gradeOf(percentOf(scored, total))}</strong>}
      </div>
    </details>
  )
}

function Todos({ todos, onUpdate, onAddTodo, onOpenTasks }: Omit<Props, 'onOpenPipelines'>) {
  const [title, setTitle] = useState('')
  return (
    <>
      <form className="plan-toolbar" onSubmit={(event) => { event.preventDefault(); if (title.trim()) onAddTodo(title.trim()); setTitle('') }}>
        <input aria-label="New to-do" placeholder="Add a to-do…" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button type="submit">Add</button>
        <button type="button" onClick={onOpenTasks}>Board and calendar</button>
      </form>
      {todos.map((todo) => (
        <label key={todo.id} className="study-todo">
          <input
            type="checkbox"
            checked={todo.properties?.status === 'Done'}
            onChange={(event) => onUpdate({ ...todo, properties: { ...todo.properties, status: event.target.checked ? 'Done' : 'Not started' }, updatedAt: Date.now() })}
          />
          <span>{todo.title}</span>
          <small>{[todo.properties?.priority, todo.properties?.date].filter(Boolean).join(' · ')}</small>
        </label>
      ))}
      {!todos.length && <p className="study-empty">No to-dos yet.</p>}
    </>
  )
}
