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
}

export function Palette({ notes, search, onOpen, onNew, onDelete, onClose }: Props) {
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
        {results.slice(0, 30).map((n) => (
          <Command.Item key={n.id} value={n.id} onSelect={act(() => onOpen(n.id))}>{n.title}</Command.Item>
        ))}
        {matches('New note') && <Command.Item value="new" onSelect={act(onNew)}>+ New note</Command.Item>}
        {matches('Delete current note') && <Command.Item value="delete" onSelect={act(onDelete)}>Delete current note</Command.Item>}
      </Command.List>
    </Command.Dialog>
  )
}
