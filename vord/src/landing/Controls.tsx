import type { CSSProperties } from 'react'
import { clamp } from './calculus'

const defaultFormat = (value: number) => value.toFixed(2)

interface RangeProps {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  format?: (value: number) => string
  disabled?: boolean
  wide?: boolean
}

/** A labelled slider with a filled track. */
export function Range({ label, min, max, step, value, onChange, format = defaultFormat, disabled, wide }: RangeProps) {
  const fill = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 100
  return (
    <label className={`range ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ '--fill': `${fill}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="mono">{format(value)}</span>
    </label>
  )
}

export function Select<T extends string>({ label, value, onChange, options }: {
  label: string
  value: T
  onChange: (value: T) => void
  options: [T, string][]
}) {
  return (
    <label className="select">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
