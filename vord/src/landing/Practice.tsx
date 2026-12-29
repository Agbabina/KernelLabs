import { CircleHelp, FilePlus2, Lightbulb } from 'lucide-react'
import { useState } from 'react'
import { MathText } from './Tex'
import { PRACTICE, TOPICS, type PracticeProblem } from './problems'

interface Revealed { hints: number; solution: boolean }

/** Applied problems: hints come one at a time, the answer last, and each opens as a note. */
export function Practice({ onPractice }: { onPractice: (problem: PracticeProblem) => void }) {
  const [revealed, setRevealed] = useState<Record<string, Revealed>>({})
  const state = (id: string) => revealed[id] ?? { hints: 0, solution: false }

  return (
    <section id="practice" className="land-section practice">
      <header className="section-head">
        <p className="eyebrow">Practice</p>
        <h2>Exam-ready, with hints</h2>
        <p className="prose">
          Six applied problems. Reveal a hint only when you are stuck, then send the problem to a note where it
          becomes a problem block with a hint ladder, a worked solution and a proof checklist.
        </p>
      </header>
      <div className="problems">
        {PRACTICE.map((problem) => {
          const shown = state(problem.id)
          const hints = problem.hints.slice(0, shown.hints)
          return (
            <article key={problem.id} className={`problem-card topic-${problem.topic}`} aria-label={problem.title}>
              <header className="problem-card-head">
                <span className="chip">{TOPICS[problem.topic]}</span>
                <span className={`chip ${problem.level === 'Stretch' ? 'stretch' : ''}`}>{problem.level}</span>
              </header>
              <h3>{problem.title}</h3>
              {problem.story && <p className="story"><MathText text={problem.story} /></p>}
              <p className="question"><MathText text={problem.statement} /></p>
              {hints.map((hint, index) => (
                <aside className="mini-callout" key={`${problem.id}-hint-${index}`} style={{ '--callout-color': 'var(--blue)' } as React.CSSProperties}>
                  <strong><Lightbulb size={15} aria-hidden="true" /> Hint {index + 1}</strong>
                  <MathText text={hint} />
                </aside>
              ))}
              {shown.solution && (
                <div className="solution" aria-label="Solution">
                  <strong>Solution</strong>
                  <ol>
                    {problem.solution.map((line, index) => <li key={index}><MathText text={line} /></li>)}
                  </ol>
                  <p className="answer"><span>Answer</span> <MathText text={problem.answer} /></p>
                </div>
              )}
              <footer className="problem-card-actions">
                {shown.hints < problem.hints.length && (
                  <button type="button" className="button small" onClick={() => setRevealed({ ...revealed, [problem.id]: { ...shown, hints: shown.hints + 1 } })}>
                    <CircleHelp size={15} /> Hint {shown.hints + 1}
                  </button>
                )}
                {!shown.solution && (
                  <button type="button" className="button small" onClick={() => setRevealed({ ...revealed, [problem.id]: { ...shown, solution: true } })}>
                    Show solution
                  </button>
                )}
                <button type="button" className="button small primary" onClick={() => onPractice(problem)}>
                  <FilePlus2 size={15} /> Practice in a note
                </button>
              </footer>
            </article>
          )
        })}
      </div>
      <p className="prose practice-note">
        Every answer is typeset with KaTeX from the same LaTeX you type in the editor.
      </p>
    </section>
  )
}
