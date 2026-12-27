import { useState } from 'react'
import { parseQuickTask } from './quickTask'

export type QuickAdd = (title: string, properties: Record<string, string>) => void

/** Type, press Enter, keep typing. */
export function QuickTask({ label, onAdd, extra }: { label: string; onAdd: QuickAdd; extra?: Record<string, string> }) {
  const [text, setText] = useState('')
  return (
    <form
      className="quick-task"
      onSubmit={(e) => {
        e.preventDefault()
        const task = parseQuickTask(text)
        if (!task.title) return
        onAdd(task.title, { ...task.properties, ...extra })
        setText('')
      }}
    >
      <input aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
      <button type="submit" disabled={!text.trim()}>Add</button>
    </form>
  )
}
