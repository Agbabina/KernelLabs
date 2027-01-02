import { useEffect, useState } from 'react'
import { autoBackup } from '../study/autoBackup'
import { dueCards, review, type Rating } from '../study/review'
import { loadLibrary, saveLibrary, type SavedCard } from '../study/store'

export const GATE_KEY = 'vord.reviewOnOpen'
const due = () => {
  try {
    return localStorage.getItem(GATE_KEY) ? dueCards<SavedCard>(loadLibrary().cards, Date.now()) : []
  } catch {
    return []
  }
}

/** Shows due flashcards each time the app is opened or returned to. */
export function ReviewGate() {
  const [cards, setCards] = useState(due)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const backup = () => void autoBackup().catch(() => {})
    backup()
    const onChange = () => {
      if (document.visibilityState === 'hidden') backup()
      else setCards(due())
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  const card = cards[0]
  if (!card) return null

  function rate(rating: Rating) {
    const library = loadLibrary()
    saveLibrary({ ...library, cards: library.cards.map((c) => (c.id === card.id ? { ...c, schedule: review(c.schedule, rating, Date.now()) } : c)) })
    setShown(false)
    setCards(cards.slice(1))
  }

  return (
    <div className="review-gate" role="dialog" aria-modal="true" aria-label="Flashcard review">
      <p>{cards.length} to review · {card.topic}</p>
      <h2>{card.front}</h2>
      {shown ? (
        <>
          <p className="answer">{card.back}</p>
          <div>{(['again', 'hard', 'good'] as const).map((r) => <button key={r} type="button" onClick={() => rate(r)}>{r}</button>)}</div>
        </>
      ) : <button type="button" onClick={() => setShown(true)}>Show answer</button>}
      <button type="button" className="later" onClick={() => setCards([])}>Not now</button>
    </div>
  )
}
