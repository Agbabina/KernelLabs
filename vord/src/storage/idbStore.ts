import { createStore, del, entries, set, values } from 'idb-keyval'
import { normalizePipelineBoard, type PipelineBoard } from '../pipelines/types'
import type { Note, NoteStore } from './types'

export function createIdbStore(): NoteStore {
  const db = createStore('notes-app', 'notes')
  const pipelineDb = createStore('notes-app-pipelines', 'pipelines')
  return {
    all: () => values<Note>(db),
    save: (note) => set(note.id, note, db),
    remove: (id) => del(id, db),
    async loadPipelines() {
      const stored = await entries<string, unknown>(pipelineDb)
      return stored.map(([id, value]) => normalizePipelineBoard(id, value))
    },
    savePipeline: (pipeline: PipelineBoard) => set(pipeline.id, pipeline, pipelineDb),
    deletePipeline: (id) => del(id, pipelineDb),
  }
}
