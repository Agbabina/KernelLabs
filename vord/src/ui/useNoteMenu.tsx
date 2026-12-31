import { useEffect, useState, type MouseEvent } from 'react'
import type { Note } from '../storage/types'

export function useNoteMenu(onOpen: (id: string) => void, onAdd: (parentId: string) => void, onTrash: (note: Note) => void) {
  const [at, setAt] = useState<{ note: Note; x: number; y: number } | null>(null)

  useEffect(() => {
    if (!at) return
    const close = () => setAt(null)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('click', close)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('keydown', key)
    }
  }, [at])

  const openMenu = (note: Note) => (e: MouseEvent) => {
    e.preventDefault()
    setAt({ note, x: Math.min(e.clientX, window.innerWidth - 190), y: Math.min(e.clientY, window.innerHeight - 130) })
  }

  const menu = at && (
    <div className="note-menu" role="menu" style={{ left: at.x, top: at.y }}>
      <button type="button" role="menuitem" autoFocus onClick={() => onOpen(at.note.id)}>Open</button>
      <button type="button" role="menuitem" onClick={() => onAdd(at.note.id)}>Add page inside</button>
      <button type="button" role="menuitem" onClick={() => onTrash(at.note)}>Move to Trash</button>
    </div>
  )

  return { openMenu, menu }
}
