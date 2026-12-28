import { expect, test } from 'vitest'
import type { Note } from '../storage/types'
import { filterAndSortRows } from './databaseRows'

const row = (id: string, title: string, priority: string, status: string, updatedAt: number): Note => ({
  id,
  databaseId: 'tasks',
  kind: 'database-row',
  title,
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  properties: { priority, status, area: 'General' },
  createdAt: 0,
  updatedAt,
})

const rows = [
  row('low', 'Write docs', 'Low', 'Not started', 3),
  row('high', 'Ship release', 'High', 'In progress', 1),
  row('urgent', 'Fix crash', 'Urgent', 'In progress', 2),
]

test('filters rows by title, property value, and status', () => {
  expect(filterAndSortRows(rows, 'crash', '', 'high').map((item) => item.id)).toEqual(['urgent'])
  expect(filterAndSortRows(rows, 'general', 'In progress', 'high').map((item) => item.id)).toEqual(['urgent', 'high'])
})

test('sorts priorities in either direction without mutating source rows', () => {
  expect(filterAndSortRows(rows, '', '', 'high').map((item) => item.id)).toEqual(['urgent', 'high', 'low'])
  expect(filterAndSortRows(rows, '', '', 'low').map((item) => item.id)).toEqual(['low', 'high', 'urgent'])
  expect(rows.map((item) => item.id)).toEqual(['low', 'high', 'urgent'])
})

test('does not include trashed rows in the active table', () => {
  const trashed = { ...row('trashed', 'Old task', 'Urgent', 'Not started', 4), deletedAt: 5 }
  expect(filterAndSortRows([...rows, trashed], '', '', 'high').map((item) => item.id))
    .not.toContain('trashed')
})
