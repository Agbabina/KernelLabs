import { useEffect, useState } from 'react'
import { renderMarkdown } from '../pipelines/Markdown'
import { clock, gradeOf, percentOf, scoreQuiz } from '../study/cbt'
import type { SavedQuiz } from '../study/store'
import { useCountdown } from '../study/useCountdown'

interface Props { quiz: SavedQuiz; onScore: (score: number) => void; onClose: () => void }

export function CbtTest({ quiz, onScore, onClose }: Props) {
  const total = quiz.questions.length
  const [minutes, setMinutes] = useState(total)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [flags, setFlags] = useState<Record<number, boolean>>({})
  const [confirming, setConfirming] = useState(false)
  const left = useCountdown(endsAt)
  const running = endsAt !== null && !done

  function submit() {
    setDone(true)
    onScore(scoreQuiz(quiz, answers))
  }

  useEffect(() => {
    if (running && Date.now() >= endsAt) submit()
  }, [left])

  const start = () => {
    setEndsAt(Date.now() + Math.max(1, minutes) * 60_000)
    setDone(false)
    setIndex(0)
    setAnswers({})
    setFlags({})
    setConfirming(false)
  }
  const question = quiz.questions[index]
  const answered = Object.keys(answers).length

  return (
    <div className="cbt" role="dialog" aria-modal="true" aria-label={`CBT: ${quiz.title}`}>
      <header className="cbt-bar">
        <strong>{quiz.title}</strong>
        {running && <span className={left <= 60 ? 'cbt-timer cbt-low' : 'cbt-timer'} aria-label="Time left">{clock(left)}</span>}
        {!running && <button type="button" onClick={onClose}>Close</button>}
      </header>
      {endsAt === null ? (
        <div className="cbt-body cbt-centre">
          <p>{total} questions. The test submits itself when time runs out.</p>
          <label>Minutes <input type="number" min={1} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></label>
          <button type="button" className="primary" onClick={start}>Start test</button>
        </div>
      ) : done ? (
        <div className="cbt-body">
          <h2>{scoreQuiz(quiz, answers)} / {total} · {percentOf(scoreQuiz(quiz, answers), total)}% · {gradeOf(percentOf(scoreQuiz(quiz, answers), total))}</h2>
          <button type="button" className="primary" onClick={() => { setEndsAt(null); setDone(false) }}>Try again</button>
          {quiz.questions.map((q, i) => (
            <section key={i} className="study-card">
              <small>Question {i + 1} · <span className={answers[i] === q.answer ? 'study-right' : 'study-wrong'}>{answers[i] === q.answer ? 'Correct' : answers[i] === undefined ? 'Not answered' : 'Wrong'}</span></small>
              {renderMarkdown(q.question)}
              {answers[i] !== undefined && answers[i] !== q.answer && <div className="study-wrong">Your answer: {renderMarkdown(q.options[answers[i]])}</div>}
              <div className="study-right">Correct answer: {renderMarkdown(q.options[q.answer])}</div>
              {q.explanation && <div className="study-empty">{renderMarkdown(q.explanation)}</div>}
            </section>
          ))}
        </div>
      ) : (
        <div className="cbt-body">
          <p className="study-empty">Question {index + 1} of {total} · {answered} answered</p>
          {renderMarkdown(question.question)}
          <div className="cbt-options" role="radiogroup" aria-label="Options">
            {question.options.map((option, n) => (
              <button key={n} type="button" role="radio" aria-checked={answers[index] === n} onClick={() => setAnswers({ ...answers, [index]: n })}>
                <b>{String.fromCharCode(65 + n)}</b>
                <span>{renderMarkdown(option)}</span>
              </button>
            ))}
          </div>
          <div className="cbt-nav">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
            <button type="button" aria-pressed={Boolean(flags[index])} onClick={() => setFlags({ ...flags, [index]: !flags[index] })}>{flags[index] ? 'Unflag' : 'Flag'}</button>
            <button type="button" disabled={index === total - 1} onClick={() => setIndex(index + 1)}>Next</button>
          </div>
          <nav className="cbt-grid" aria-label="Questions">
            {quiz.questions.map((_, i) => (
              <button key={i} type="button" aria-current={i === index} className={`${answers[i] !== undefined ? 'answered' : ''} ${flags[i] ? 'flagged' : ''}`} onClick={() => setIndex(i)}>{i + 1}</button>
            ))}
          </nav>
          {confirming ? (
            <p>
              {total - answered} unanswered. Submit now?{' '}
              <button type="button" className="primary" onClick={submit}>Yes, submit</button>{' '}
              <button type="button" onClick={() => setConfirming(false)}>Keep going</button>
            </p>
          ) : <button type="button" className="primary" onClick={() => setConfirming(true)}>Submit test</button>}
        </div>
      )}
    </div>
  )
}
