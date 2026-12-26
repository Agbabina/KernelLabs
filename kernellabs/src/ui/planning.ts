import type { Note } from '../storage/types'

// Rows keep their plan in properties: date "2026-12-26", start "09:00", minutes "60".
export const BOARD_COLUMNS = ['', 'Not started', 'In progress', 'Review', 'Done', 'Blocked']
export const HOURS = Array.from({ length: 17 }, (_, i) => `${String(i + 6).padStart(2, '0')}:00`)
export const DURATIONS = ['30', '60', '90', '120']

/** Local date, not UTC, so late-night tasks stay on the right day. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** Six weeks starting on the Monday on or before the 1st of the month. */
export function monthDays(year: number, month: number): Date[] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i))
}

/** The hour row a block belongs in; times outside the grid use its first or last row. */
export function hourSlot(start: string): string {
  const hour = Math.min(22, Math.max(6, Number(start.slice(0, 2))))
  return `${String(hour).padStart(2, '0')}:00`
}

export function patchRow(row: Note, patch: Record<string, string>): Note {
  return { ...row, properties: { ...row.properties, ...patch }, updatedAt: Date.now() }
}
