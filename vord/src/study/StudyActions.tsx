import { useState } from 'react'
import { addToStudy, type StudyKind } from './convert'

export const OPEN_STUDY = 'vord:open-study'

const BUTTONS: [StudyKind, string][] = [['flashcards', 'Flashcards'], ['quiz', 'Quiz / CBT'], ['exam', 'Exam']]

export function StudyActions({ text, source }: { text: string; source: string }) {
  const [busy, setBusy] = useState<StudyKind | null>(null)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  async function run(kind: StudyKind) {
    setBusy(kind)
    setMessage('')
    setFailed(false)
    try {
      setMessage(await addToStudy(kind, text, source))
    } catch (error) {
      setFailed(true)
      setMessage(error instanceof Error ? error.message : 'Could not add to Study.')
    }
    setBusy(null)
  }

  return (
    <div className="study-actions nodrag nopan" contentEditable={false} onKeyDown={(event) => event.stopPropagation()}>
      <span>Add to Study:</span>
      {BUTTONS.map(([kind, label]) => (
        <button key={kind} type="button" disabled={busy !== null} onClick={(event) => { event.stopPropagation(); void run(kind) }}>
          {busy === kind ? 'Making…' : label}
        </button>
      ))}
      {message && <p role="status" className={failed ? 'study-wrong' : 'study-right'}>{message}</p>}
      {message && !failed && <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_STUDY))}>Open Study</button>}
    </div>
  )
}
