import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Note } from '../storage/types'
import { dayKey, monthDays } from './planning'

interface Props {
  rows: Note[]
  selected: string
  onPickDay: (day: string) => void
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/**
 * A compact month calendar for the sidebar. Days that carry tasks show a dot;
 * picking a day filters the task list beneath it.
 */
export function SidebarCalendar({ rows, selected, onPickDay }: Props) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  const byDay = new Map<string, { open: number; done: number }>()
  for (const row of rows) {
    const date = row.properties?.date
    if (!date) continue
    const tally = byDay.get(date) ?? { open: 0, done: 0 }
    if (row.properties?.status === 'Done') tally.done += 1
    else tally.open += 1
    byDay.set(date, tally)
  }

  const today = dayKey(new Date())

  return (
    <section className="sidebar-calendar" aria-label="Calendar">
      <div className="sidebar-section-heading">
        <span>{month.toLocaleDateString(undefined, { month: 'long' })}</span>
        <div className="sidebar-calendar-nav">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={13} /></button>
          <button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={13} /></button>
        </div>
      </div>
      <div className="sidebar-calendar-grid" role="grid">
        {WEEKDAYS.map((day, i) => <span key={`${day}${i}`} className="sidebar-calendar-weekday">{day}</span>)}
        {monthDays(month.getFullYear(), month.getMonth()).map((date) => {
          const key = dayKey(date)
          const tally = byDay.get(key)
          const inMonth = date.getMonth() === month.getMonth()
          return (
            <button
              key={key}
              type="button"
              className="sidebar-calendar-day"
              data-today={key === today || undefined}
              data-selected={key === selected || undefined}
              data-outside={!inMonth || undefined}
              aria-label={`Tasks for ${key}${tally ? ` (${tally.open} open)` : ''}`}
              disabled={!inMonth}
              onClick={() => onPickDay(key)}
            >
              {date.getDate()}
              {tally && <i className="sidebar-calendar-dot" data-done={tally.open === 0 || undefined} />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
