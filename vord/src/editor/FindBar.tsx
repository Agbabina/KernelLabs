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

  function next() {
    const matches = findMatches(editor.state.doc, query)
    if (!matches.length) return
    const at = (index + 1) % matches.length
    setIndex(at)
    editor.chain().setTextSelection(matches[at]).scrollIntoView().run()
  }

  return (
    <div className="find-bar">
      <input type="search" aria-label="Search this page and its tables" placeholder="Search page and tables…" value={query}
        onChange={(e) => search(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') next() }} />
      {query && <button type="button" onClick={next}>{index + 1}/{total} · Next</button>}
    </div>
  )
}
