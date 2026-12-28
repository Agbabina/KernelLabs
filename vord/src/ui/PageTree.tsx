import { useState } from 'react'
import { ChevronDown, ChevronRight, Database, FileText, BookOpen } from 'lucide-react'
import type { Note } from '../storage/types'

interface Props { notes: Note[]; activeId: string; onOpen: (id: string) => void; onAdd: (parentId: string) => void }

export function PageTree({ notes, activeId, onOpen, onAdd }: Props) {
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const visibleNotes = notes.filter((note) => note.kind !== 'database-row' && !note.deletedAt)
  const ids = new Set(visibleNotes.map((n) => n.id))
  const byId = new Map(notes.map((note) => [note.id, note]))
  const children = new Map<string, Note[]>()
  // Oldest first, so pages stay put while you type.
  for (const n of [...visibleNotes].sort((a, b) => a.createdAt - b.createdAt)) {
    const originalParent = n.parentId ? byId.get(n.parentId) : undefined
    const parentId = originalParent?.kind === 'database-row'
      ? originalParent.databaseId ?? originalParent.parentId
      : n.parentId
    const parent = parentId && ids.has(parentId) ? parentId : ''
    children.set(parent, [...(children.get(parent) ?? []), n])
  }

  const setOpen = (id: string, open: boolean) =>
    setClosed((all) => {
      const next = new Set(all)
      if (open) next.delete(id)
      else next.add(id)
      return next
    })

  const rows = (parent: string, depth: number): React.ReactNode =>
    children.get(parent)?.map((n) => {
      const hasChildren = children.has(n.id)
      const open = !closed.has(n.id)
      return (
        <div key={n.id}>
          <div className="row" data-active={n.id === activeId} style={{ '--depth': depth } as React.CSSProperties}>
            <button className="small" disabled={!hasChildren} aria-label={open ? 'Collapse' : 'Expand'} onClick={() => setOpen(n.id, !open)}>
              {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="row-leaf" />}
            </button>
            <button className="title" aria-current={n.id === activeId} onClick={() => onOpen(n.id)}>
              {n.kind === 'book' ? <BookOpen size={14} /> : n.kind === 'database' ? <Database size={14} /> : <FileText size={14} />}
              <span>{n.title}</span>
            </button>
            <button className="small add" aria-label={`Add page inside ${n.title}`} onClick={() => { setOpen(n.id, true); onAdd(n.id) }}>+</button>
          </div>
          {open && rows(n.id, depth + 1)}
        </div>
      )
    })

  return <nav aria-label="Pages">{rows('', 0)}</nav>
}
