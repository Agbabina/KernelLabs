import { useState } from 'react'
import { PACKS } from '../study/packs'
import type { Library } from '../study/store'
import { GATE_KEY } from './ReviewGate'

export function PackShelf({ library, onChange }: { library: Library; onChange: (next: Library) => void }) {
  const [gate, setGate] = useState(() => Boolean(localStorage.getItem(GATE_KEY)))
  return (
    <details className="pack-shelf">
      <summary>Problem packs and review setting</summary>
      <label>
        <input type="checkbox" checked={gate} onChange={(e) => {
          if (e.target.checked) localStorage.setItem(GATE_KEY, '1')
          else localStorage.removeItem(GATE_KEY)
          setGate(e.target.checked)
        }} /> Review due cards whenever I open Vord
      </label>
      <div>
        {Object.entries(PACKS).map(([name, items]) => {
          const added = library.cards.some((c) => c.source === `pack:${name}`)
          return (
            <button key={name} type="button" disabled={added} onClick={() => onChange({ ...library, cards: [...library.cards, ...items.map(([front, back]) => ({ id: crypto.randomUUID(), source: `pack:${name}`, topic: name, front, back }))] })}>
              {added ? '✓' : '+'} {name} ({items.length})
            </button>
          )
        })}
      </div>
    </details>
  )
}
