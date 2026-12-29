import { Command } from 'cmdk'
import { useState } from 'react'
import type { Note } from '../storage/types'

interface Props {
  notes: Note[]
  search: (query: string) => string[]
  onOpen: (id: string) => void
  onNew: () => void
  onDelete: () => void
  onClose: () => void
  onGo?: (view: 'home' | 'pipelines' | 'study') => void
  currentView?: string
}

const PLACES = [
  { view: 'home', label: 'Home' },
  { view: 'pipelines', label: 'Pipelines' },
  { view: 'study', label: 'Study' },
] as const

/** Search notes or run a command; navigation comes first so `pipelines` is two keystrokes away. */
export function Palette({ notes, search, onOpen, onNew, onDelete, onClose, onGo, currentView }: Props) {
  const [query, setQuery] = useState('')
  const byId = new Map(notes.map((n) => [n.id, n]))
  const results = query.trim()
    ? search(query).flatMap((id) => byId.get(id) ?? [])
    : notes.slice(0, 20)
  const matches = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase())
  const act = (fn: () => void) => () => { onClose(); fn() }

  return (
    <Command.Dialog open onOpenChange={(open) => !open && onClose()} shouldFilter={false} label="Command palette">
      <Command.Input value={query} onValueChange={setQuery} placeholder="Search notes or run a command" />
      <Command.List>
        <Command.Empty>Nothing found</Command.Empty>
        {onGo && PLACES.filter((place) => matches(place.label) && place.view !== currentView).map((place) => (
          <Command.Item key={`go-${place.view}`} value={`go ${place.view}`} onSelect={act(() => onGo(place.view))}>
            Go to {place.label}
          </Command.Item>
        ))}
        {results.slice(0, 30).map((n) => (
          <Command.Item key={n.id} value={n.id} onSelect={act(() => onOpen(n.id))}>{n.title}</Command.Item>
        ))}
        {matches('New note') && <Command.Item value="new" onSelect={act(onNew)}>+ New note</Command.Item>}
        {matches('Delete current note') && <Command.Item value="delete" onSelect={act(onDelete)}>Delete current note</Command.Item>}
      </Command.List>
    </Command.Dialog>
  )
}
