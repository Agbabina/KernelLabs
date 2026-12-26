import type { JSONContent } from '@tiptap/core'
import type { Note } from './types'

interface Todo {
  id: string
  title: string
  checked: boolean
}

function textContent(node: JSONContent, isRoot = false): string {
  if (!isRoot && node.type === 'taskItem') return ''
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return ' '
  return (node.content ?? []).map((child) => textContent(child)).join('')
}

function collectTodos(node: JSONContent, todos: Todo[], hasUnidentifiedTodo: { value: boolean }) {
  if (node.type === 'taskItem') {
    const id = node.attrs?.taskId
    if (typeof id !== 'string' || !id.trim()) {
      hasUnidentifiedTodo.value = true
    } else {
      todos.push({
        id,
        title: textContent(node, true).trim(),
        checked: Boolean(node.attrs?.checked),
      })
    }
  }

  node.content?.forEach((child) => collectTodos(child, todos, hasUnidentifiedTodo))
}

export function reconcilePageTodos(page: Note, notes: Note[], tasksDatabase: Note, now = Date.now()): Note[] {
  const todos: Todo[] = []
  const hasUnidentifiedTodo = { value: false }
  collectTodos(page.content, todos, hasUnidentifiedTodo)

  const tasksBySourceId = new Map<string, Note>()
  for (const task of notes) {
    if (task.kind !== 'database-row' || task.properties?.sourcePageId !== page.id) continue
    const sourceTaskId = task.properties.sourceTaskId
    if (sourceTaskId && !tasksBySourceId.has(sourceTaskId)) tasksBySourceId.set(sourceTaskId, task)
  }

  const updates: Note[] = []
  const currentIds = new Set<string>()

  for (const todo of todos) {
    if (!todo.title) continue
    currentIds.add(todo.id)
    const existing = tasksBySourceId.get(todo.id)
    const status = todo.checked ? 'Done' : 'Not started'

    if (existing) {
      const properties = {
        ...existing.properties,
        subject: page.title,
        status,
      }
      const { deletedAt: _deletedAt, ...activeTask } = existing
      const updated = {
        ...activeTask,
        title: todo.title,
        properties,
        updatedAt: now,
      }
      if (
        existing.title !== updated.title ||
        existing.properties?.subject !== page.title ||
        existing.properties?.status !== status ||
        existing.deletedAt !== undefined
      ) {
        updates.push(updated)
      }
      continue
    }

    updates.push({
      id: `${page.id}:${todo.id}`,
      parentId: tasksDatabase.id,
      kind: 'database-row',
      databaseId: tasksDatabase.id,
      title: todo.title,
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      properties: {
        area: 'General',
        subject: page.title,
        status,
        priority: 'Normal',
        sourcePageId: page.id,
        sourceTaskId: todo.id,
      },
      createdAt: now,
      updatedAt: now,
    })
  }

  if (!hasUnidentifiedTodo.value) {
    for (const [sourceTaskId, existing] of tasksBySourceId) {
      if (currentIds.has(sourceTaskId) || existing.deletedAt !== undefined) continue
      updates.push({ ...existing, deletedAt: now, updatedAt: now })
    }
  }

  return updates
}

export function trashTasksFromPage(pageId: string, notes: Note[], now = Date.now()): Note[] {
  return notes
    .filter((note) =>
      note.kind === 'database-row' &&
      note.properties?.sourcePageId === pageId &&
      note.deletedAt === undefined,
    )
    .map((note) => ({ ...note, deletedAt: now, updatedAt: now }))
}
