import { expect, test } from 'vitest'
import type { Note } from './types'
import { findTaskFromPage } from './taskLinks'

const task = (id: string, sourcePageId: string, sourceTaskId: string): Note => ({
  id,
  title: 'Task',
  kind: 'database-row',
  databaseId: 'tasks-database',
  properties: { sourcePageId, sourceTaskId },
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  createdAt: 0,
  updatedAt: 0,
})

test('finds an existing task by its source page and checklist item', () => {
  const notes = [task('task-1', 'page-1', 'item-1')]
  expect(findTaskFromPage(notes, 'page-1', 'item-1')?.id).toBe('task-1')
  expect(findTaskFromPage(notes, 'page-2', 'item-1')).toBeUndefined()
  expect(findTaskFromPage(notes, 'page-1', 'item-2')).toBeUndefined()
})

test('keeps a trashed task linked to its source checklist item', () => {
  const trashed = { ...task('task-1', 'page-1', 'item-1'), deletedAt: 1 }
  expect(findTaskFromPage([trashed], 'page-1', 'item-1')?.id).toBe('task-1')
})
