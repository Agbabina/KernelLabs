import type { Editor } from '@tiptap/core'
import { useState } from 'react'
import { findKey, findMatches } from './Find'

export function FindBar({ editor }: { editor: Editor }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(-1)
  const total = findMatches(editor.state.doc, query).length

  function search(next: string) {
    setQuery(next)
    setIndex(-1)
    editor.view.dispatch(editor.state.tr.setMeta(findKey, next))
  }

  function next(step = 1) {
    const matches = findMatches(editor.state.doc, query)
    if (!matches.length) return
    const at = index < 0 && step < 0 ? matches.length - 1 : (index + step + matches.length) % matches.length
    setIndex(at)
    editor.chain().setTextSelection(matches[at]).scrollIntoView().run()
  }

  return (
    <div className="find-bar">
      <input type="search" aria-label="Search this page and its tables" placeholder="Search page and tables…" value={query}
        onChange={(e) => search(e.target.value)} onKeyDown={(e) => {
          const step = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0
          if (step) { e.preventDefault(); next(step) }
        }} />
      {query && (
        <>
          <span aria-live="polite">{total ? `${index + 1}/${total}` : 'No matches'}</span>
          <button type="button" aria-label="Previous match" disabled={!total} onClick={() => next(-1)}>↑</button>
          <button type="button" aria-label="Next match" disabled={!total} onClick={() => next(1)}>↓</button>
        </>
      )}
    </div>
  )
}
