import { expect, test } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import type { Note } from './types'
import { reconcilePageTodos, trashTasksFromPage } from './todoAutomation'

const page: Note = {
  id: 'page-1',
  title: 'Linear algebra',
  content: { type: 'doc', content: [] },
  createdAt: 1,
  updatedAt: 1,
}

const database: Note = {
  id: 'tasks',
  kind: 'database',
  databaseType: 'tasks',
  title: 'Tasks',
  content: { type: 'doc', content: [] },
  createdAt: 1,
  updatedAt: 1,
}

const todo = (id: string, title: string, checked = false): JSONContent => ({
  type: 'taskItem',
  attrs: { taskId: id, checked },
  content: [{ type: 'paragraph', content: [{ type: 'text', text: title }] }],
})

const linkedTask = (overrides: Partial<Note> = {}): Note => ({
  id: 'task-1',
  parentId: database.id,
  kind: 'database-row',
  databaseId: database.id,
  title: 'Old title',
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  properties: {
    area: 'Analysis',
    subject: 'Old subject',
    status: 'Not started',
    priority: 'Urgent',
    sourcePageId: page.id,
    sourceTaskId: 'todo-1',
  },
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
})

test('creates a stable Tasks row with title, subject, and checked status', () => {
  const note = { ...page, content: { type: 'doc', content: [todo('todo-1', 'Prove linearity', true)] } }
  const [created] = reconcilePageTodos(note, [note, database], database, 10)

  expect(created).toMatchObject({
    id: 'page-1:todo-1',
    kind: 'database-row',
    databaseId: database.id,
    title: 'Prove linearity',
    properties: {
      area: 'General',
      subject: 'Linear algebra',
      status: 'Done',
      priority: 'Normal',
      sourcePageId: page.id,
      sourceTaskId: 'todo-1',
    },
  })
})

test('updates synced fields without overwriting hand-set task properties', () => {
  const note = { ...page, content: { type: 'doc', content: [todo('todo-1', 'New title', true)] } }
  const [updated] = reconcilePageTodos(note, [note, database, linkedTask()], database, 10)

  expect(updated).toMatchObject({
    title: 'New title',
    properties: {
      area: 'Analysis',
      subject: 'Linear algebra',
      status: 'Done',
      priority: 'Urgent',
    },
  })
})

test('moves removed todos to trash and restores a task when its todo returns', () => {
  const removed = reconcilePageTodos(page, [page, database, linkedTask()], database, 10)
  expect(removed[0]).toMatchObject({ deletedAt: 10, updatedAt: 10 })

  const note = { ...page, content: { type: 'doc', content: [todo('todo-1', 'Back again')] } }
  const restored = reconcilePageTodos(note, [note, database, linkedTask({ deletedAt: 5 })], database, 10)
  expect(restored[0]).toMatchObject({ title: 'Back again' })
  expect(restored[0]).not.toHaveProperty('deletedAt')
})

test('does not trash linked tasks while a todo has no persisted ID', () => {
  const note = {
    ...page,
    content: { type: 'doc', content: [{ type: 'taskItem', attrs: { taskId: null }, content: [] }] },
  }
  expect(reconcilePageTodos(note, [note, database, linkedTask()], database, 10)).toEqual([])
})

test('trashes active tasks when their source page is deleted', () => {
  expect(trashTasksFromPage(page.id, [linkedTask()], 10)[0]).toMatchObject({ deletedAt: 10 })
  expect(trashTasksFromPage(page.id, [linkedTask({ deletedAt: 5 })], 10)).toEqual([])
})
