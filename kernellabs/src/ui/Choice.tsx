import { useState } from 'react'

const NEW = '__new__'

interface Props { value: string; options: string[]; label: string; color?: string; onChange: (value: string) => void }

/** A dropdown that always works, including on phones, and still lets you type a new value. */
export function Choice({ value, options, label, color, onChange }: Props) {
  const [typing, setTyping] = useState<string | null>(null)
  const all = value && !options.includes(value) ? [...options, value] : options
  const finish = () => {
    if (typing?.trim()) onChange(typing.trim())
    setTyping(null)
  }
  if (typing !== null) {
    return (
      <input
        autoFocus
        className="database-value-select"
        aria-label={`New ${label}`}
        placeholder="Type, then Enter"
        value={typing}
        onChange={(e) => setTyping(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); finish() }
          if (e.key === 'Escape') setTyping(null)
        }}
      />
    )
  }
  return (
    <select
      className="database-value-select"
      data-color={color}
      aria-label={label}
      value={value}
      onChange={(e) => e.target.value === NEW ? setTyping('') : onChange(e.target.value)}
    >
      <option value="">—</option>
      {all.map((option) => <option key={option}>{option}</option>)}
      <option value={NEW}>+ New…</option>
    </select>
  )
}
