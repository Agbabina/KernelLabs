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
}

export function PageTree({ notes, activeId, onOpen, onAdd, onTrash }: Props) {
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

  const rows = (parent: string, depth: number): React.ReactNode =>
    children.get(parent)?.map((note) => {
      const hasChildren = children.has(note.id)
      const open = !closed.has(note.id)
      return (
        <div key={note.id}>
          <div className="row" onContextMenu={openMenu(note)} data-active={note.id === activeId} style={{ '--depth': depth } as React.CSSProperties}>
            <button className="small" disabled={!hasChildren} aria-label={open ? 'Collapse' : 'Expand'} aria-expanded={open} onClick={() => setOpen(note.id, !open)}>
              {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="row-leaf" />}
            </button>
            <button className="title" aria-current={note.id === activeId} onClick={() => onOpen(note.id)}>
              {note.kind === 'book' ? <BookOpen size={14} /> : note.kind === 'database' ? <Database size={14} /> : <FileText size={14} />}
              <span>{note.title}</span>
            </button>
            <button className="small add" aria-label={`Add page inside ${note.title}`} title="Add inside" onClick={() => { setOpen(note.id, true); onAdd(note.id) }}><Plus size={13} /></button>
            <button className="small tree-trash" aria-label={`Move ${note.title} to Trash`} title="Move to Trash" onClick={() => onTrash(note)}><Trash2 size={13} /></button>
          </div>
          {open && rows(note.id, depth + 1)}
        </div>
      )
    })

  return <nav aria-label="Pages">{rows('', 0)}{menu}</nav>
}
