import type { JSONContent } from '@tiptap/core'
import type { PipelineBoard } from '../pipelines/types'

export interface Note {
  id: string
  /** The page this one sits inside. Missing or null means top level. */
  parentId?: string | null
  kind?: 'database' | 'database-row' | 'book'
  databaseType?: 'tasks' | 'table'
  databaseId?: string
  properties?: Record<string, string>
  databaseProperties?: DatabaseProperty[]
  deletedAt?: number
  /** Shared identifier for every item moved to Trash as one collection. */
  trashRootId?: string
  taggedNoteId?: string
  title: string
  content: JSONContent
  createdAt: number
  updatedAt: number
}

export interface DatabaseProperty {
  key: string
  name: string
  type: 'area' | 'subject' | 'status' | 'priority' | 'date' | 'text'
}

/** Everything the UI knows about storage. Swap the implementation per platform. */
export interface NoteStore {
  all(): Promise<Note[]>
  save(note: Note): Promise<void>
  remove(id: string): Promise<void>
  loadPipelines(): Promise<PipelineBoard[]>
  savePipeline(pipeline: PipelineBoard): Promise<void>
  deletePipeline(id: string): Promise<void>
}
