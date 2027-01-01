import { useState } from 'react'
import { ChevronDown, ChevronRight, Database, FileText, BookOpen, Plus, Trash2 } from 'lucide-react'
import { useNoteMenu } from './useNoteMenu'
import type { Note } from '../storage/types'

interface Props {
  notes: Note[]
  activeId: string
  onOpen: (id: string) => void
  onAdd: (parentId: string) => void
  onTrash: (note: Note) => void
  onMove: (note: Note, parentId: string | null) => void
}

const DRAG = 'application/vord-page'
const PINS = 'vord.pinnedPages'

export function PageTree({ notes, activeId, onOpen, onAdd, onTrash, onMove }: Props) {
  const [pins, setPins] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(PINS) ?? '[]')
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
    } catch {
      return []
    }
  })
  function savePins(next: string[]) {
    setPins(next)
    try {
      localStorage.setItem(PINS, JSON.stringify(next))
    } catch {
      // Pins then last only for this visit.
    }
  }
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const { openMenu, menu } = useNoteMenu(onOpen, (id) => { setOpen(id, true); onAdd(id) }, onTrash)
  const visibleNotes = notes.filter((note) => note.kind !== 'database-row' && !note.deletedAt)
  const ids = new Set(visibleNotes.map((note) => note.id))
  const byId = new Map(notes.map((note) => [note.id, note]))
  const children = new Map<string, Note[]>()

  for (const note of [...visibleNotes].sort((a, b) => a.createdAt - b.createdAt)) {
    const originalParent = note.parentId ? byId.get(note.parentId) : undefined
    const parentId = originalParent?.kind === 'database-row'
      ? originalParent.databaseId ?? originalParent.parentId
      : note.parentId
    const parent = parentId && ids.has(parentId) ? parentId : ''
    children.set(parent, [...(children.get(parent) ?? []), note])
  }

  const setOpen = (id: string, open: boolean) =>
    setClosed((all) => {
      const next = new Set(all)
      if (open) next.delete(id)
      else next.add(id)
      return next
    })

  /** Nest the dragged page under `parentId`, never inside itself. */
  function move(id: string, parentId: string | null) {
    const note = byId.get(id)
    for (let at = parentId, seen = 0; at && seen <= notes.length; at = byId.get(at)?.parentId ?? null, seen++) {
      if (at === id) return
    }
    if (note && (note.parentId ?? null) !== parentId) onMove(note, parentId)
  }
  const dropTarget = (onDrop: (id: string) => void) => ({
    onDragOver: (event: React.DragEvent) => { if (event.dataTransfer.types.includes(DRAG)) event.preventDefault() },
    onDrop: (event: React.DragEvent) => {
      const id = event.dataTransfer.getData(DRAG)
      if (!id) return
      event.preventDefault()
      event.stopPropagation()
      onDrop(id)
    },
  })

  const rows = (parent: string, depth: number): React.ReactNode =>
    children.get(parent)?.map((note) => {
      const hasChildren = children.has(note.id)
      const open = !closed.has(note.id)
      return (
        <div key={note.id}>
          <div className="row" draggable onDragStart={(event) => event.dataTransfer.setData(DRAG, note.id)} {...dropTarget((id) => { setOpen(note.id, true); move(id, note.id) })} onContextMenu={openMenu(note)} data-active={note.id === activeId} style={{ '--depth': depth } as React.CSSProperties}>
            <button className="small" disabled={!hasChildren} aria-label={open ? 'Collapse' : 'Expand'} aria-expanded={open} onClick={() => setOpen(note.id, !open)}>
              {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="row-leaf" />}
            </button>
            <button className="title" aria-current={note.id === activeId} onClick={() => onOpen(note.id)}>
              {note.kind === 'book' ? <BookOpen size={14} /> : note.kind === 'database' ? <Database size={14} /> : <FileText size={14} />}
              <span>{note.title}</span>
            </button>
            <button className="small add" aria-label={`Add page inside ${note.title}`} title="Add inside" onClick={() => { setOpen(note.id, true); onAdd(note.id) }}><Plus size={13} /></button>
            <select className="tree-move" aria-label={`Move ${note.title} to`} title="Move to" value="" onChange={(event) => move(note.id, event.target.value === 'top' ? null : event.target.value)}>
              <option value="" disabled>⇄</option>
              <option value="top">Top level</option>
              {visibleNotes.filter((other) => other.id !== note.id).map((other) => <option key={other.id} value={other.id}>{other.title}</option>)}
            </select>
            <button className="small tree-trash" aria-label={`Move ${note.title} to Trash`} title="Move to Trash" onClick={() => onTrash(note)}><Trash2 size={13} /></button>
          </div>
          {open && rows(note.id, depth + 1)}
        </div>
      )
    })

  return (
    <nav aria-label="Pages">
      <div className="pins" {...dropTarget((id) => { if (!pins.includes(id)) savePins([...pins, id]) })}>
        {!visibleNotes.some((note) => pins.includes(note.id)) && <p className="drop-hint">Drag a page here to pin it</p>}
        {visibleNotes.filter((note) => pins.includes(note.id)).map((note) => (
          <div className="row" key={note.id} data-active={note.id === activeId}>
            <button className="title" onClick={() => onOpen(note.id)}>★ <span>{note.title}</span></button>
            <button className="small" aria-label={`Unpin ${note.title}`} onClick={() => savePins(pins.filter((id) => id !== note.id))}>×</button>
          </div>
        ))}
      </div>
      {rows('', 0)}
      <div className="drop-hint" {...dropTarget((id) => move(id, null))}>Drop here for top level</div>
      {menu}
    </nav>
  )
}
