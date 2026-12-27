import { useState, type DragEvent } from 'react'
import type { Note } from '../storage/types'
import { QuickTask, type QuickAdd } from './QuickTask.tsx'
import { BOARD_COLUMNS, DURATIONS, HOURS, dayKey, hourSlot, monthDays, patchRow } from './planning'

const DRAG = 'application/kernellabs-row'

interface Props {
  rows: Note[]
  onUpdate: (note: Note) => void
}

function dragProps(row: Note) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent) => event.dataTransfer.setData(DRAG, row.id),
  }
}

function dropProps(rows: Note[], drop: (row: Note) => void) {
  return {
    onDragOver: (event: DragEvent) => { if (event.dataTransfer.types.includes(DRAG)) event.preventDefault() },
    onDrop: (event: DragEvent) => {
      const row = rows.find((item) => item.id === event.dataTransfer.getData(DRAG))
      if (!row) return
      event.preventDefault()
      drop(row)
    },
  }
}

export function BoardView({ rows, onUpdate, onAdd }: Props & { onAdd: QuickAdd }) {
  const move = (row: Note, status: string) => onUpdate(patchRow(row, { status }))
  const columns = BOARD_COLUMNS.filter((status) => status || rows.some((row) => !row.properties?.status))
  return (
    <div className="plan-board">
      {columns.map((status) => {
        const inColumn = rows.filter((row) => (row.properties?.status ?? '') === status)
        const name = status || 'No status'
        return (
          <section key={name} className="plan-column" data-status={name} aria-label={name} {...dropProps(rows, (row) => move(row, status))}>
            <h3>{name} {inColumn.length > 0 && <span>{inColumn.length}</span>}</h3>
            {inColumn.map((row) => {
              const { priority, area, subject, date } = row.properties ?? {}
              return (
                <article key={row.id} className="plan-card" data-priority={priority} {...dragProps(row)}>
                  <strong>{row.title || 'Untitled'}</strong>
                  <p className="plan-tags">
                    {[priority !== 'Normal' && priority, area !== 'General' && area, subject, date].filter(Boolean).map((tag, i) => <span key={i}>{tag}</span>)}
                  </p>
                  <div className="plan-card-actions">
                    <select aria-label={`Move ${row.title}`} value={status} onChange={(event) => move(row, event.target.value)}>
                      {BOARD_COLUMNS.map((option) => <option key={option} value={option}>{option || 'No status'}</option>)}
                    </select>
                    {status !== 'Done' && <button type="button" aria-label={`Finish ${row.title}`} onClick={() => move(row, 'Done')}>✓</button>}
                  </div>
                </article>
              )
            })}
            <QuickTask label={`Add to ${name}`} extra={{ status }} onAdd={onAdd} />
          </section>
        )
      })}
    </div>
  )
}

export function CalendarView({ rows, onUpdate }: Props) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))
  const setDate = (row: Note, date: string) => onUpdate(patchRow(row, { date }))
  const today = dayKey(new Date())
  const unscheduled = rows.filter((row) => !row.properties?.date)

  return (
    <div>
      <div className="plan-toolbar">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
        <strong>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" aria-label="Next month" onClick={() => shift(1)}>›</button>
      </div>
      <section className="plan-tray" aria-label="Unscheduled" {...dropProps(rows, (row) => setDate(row, ''))}>
        <span>Unscheduled: drag onto a day, or pick a date.</span>
        {unscheduled.map((row) => (
          <div key={row.id} className="plan-card" {...dragProps(row)}>
            <strong>{row.title || 'Untitled'}</strong>
            <input type="date" aria-label={`Date for ${row.title}`} value="" onChange={(event) => setDate(row, event.target.value)} />
          </div>
        ))}
      </section>
      <div className="plan-month">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <b key={day}>{day}</b>)}
        {monthDays(month.getFullYear(), month.getMonth()).map((date) => {
          const key = dayKey(date)
          return (
            <div
              key={key}
              data-date={key}
              className={`plan-day${date.getMonth() === month.getMonth() ? '' : ' plan-outside'}${key === today ? ' plan-today' : ''}`}
              {...dropProps(rows, (row) => setDate(row, key))}
            >
              <span>{date.getDate()}</span>
              {rows.filter((row) => row.properties?.date === key).map((row) => (
                <div key={row.id} className="plan-chip" title={row.title} {...dragProps(row)}>{row.title || 'Untitled'}</div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function TimeBlockView({ rows, onUpdate }: Props) {
  const [day, setDay] = useState(() => dayKey(new Date()))
  const planned = rows.filter((row) => row.properties?.date === day && row.properties?.start)
  const waiting = rows.filter((row) => row.properties?.status !== 'Done' && !planned.includes(row))
  const block = (row: Note, start: string) =>
    onUpdate(patchRow(row, { date: day, start, minutes: row.properties?.minutes || '60' }))

  return (
    <div>
      <div className="plan-toolbar">
        <label>Day <input type="date" value={day} onChange={(event) => { if (event.target.value) setDay(event.target.value) }} /></label>
      </div>
      <div className="plan-blocking">
        <section className="plan-tray" aria-label="Tasks to block">
          <span>Drag onto an hour, or choose a time.</span>
          {waiting.map((row) => (
            <div key={row.id} className="plan-card" {...dragProps(row)}>
              <strong>{row.title || 'Untitled'}</strong>
              <select aria-label={`Time for ${row.title}`} value="" onChange={(event) => block(row, event.target.value)}>
                <option value="">Choose time</option>
                {HOURS.map((hour) => <option key={hour}>{hour}</option>)}
              </select>
            </div>
          ))}
        </section>
        <div className="plan-hours">
          {HOURS.map((hour) => (
            <div key={hour} className="plan-hour" data-hour={hour} {...dropProps(rows, (row) => block(row, hour))}>
              <time>{hour}</time>
              {planned.filter((row) => hourSlot(row.properties!.start) === hour).map((row) => (
                <div key={row.id} className="plan-card plan-block" {...dragProps(row)}>
                  <strong>{row.title || 'Untitled'}</strong>
                  <select
                    aria-label={`Length of ${row.title}`}
                    value={row.properties?.minutes || '60'}
                    onChange={(event) => onUpdate(patchRow(row, { minutes: event.target.value }))}
                  >
                    {DURATIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
                  </select>
                  <button type="button" aria-label={`Unschedule ${row.title}`} onClick={() => onUpdate(patchRow(row, { start: '' }))}>×</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
