import type { Note } from './types'

export function findTaskFromPage(notes: Note[], pageId: string, taskId: string): Note | undefined {
  return notes.find((note) =>
    note.kind === 'database-row' &&
    note.properties?.sourcePageId === pageId &&
    note.properties?.sourceTaskId === taskId,
  )
}
