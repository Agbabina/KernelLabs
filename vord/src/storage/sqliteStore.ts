import Database from '@tauri-apps/plugin-sql'
import { normalizePipelineBoard, type PipelineBoard } from '../pipelines/types'
import type { DatabaseProperty, Note, NoteStore } from './types'

interface Row {
  id: string
  title: string
  content: string
  created_at: number
  updated_at: number
  parent_id: string | null
  kind: Note['kind'] | null
  database_type: Note['databaseType'] | null
  database_id: string | null
  properties: string | null
  database_properties: string | null
  deleted_at: number | null
  trash_root_id: string | null
  tagged_note_id: string | null
}

export async function createSqliteStore(): Promise<NoteStore> {
  const db = await Database.load('sqlite:notes.db')
  await db.execute('CREATE TABLE IF NOT EXISTS pipeline_board (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
  await db.execute(`CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    parent_id TEXT, kind TEXT, database_type TEXT, database_id TEXT, properties TEXT,
    database_properties TEXT, deleted_at INTEGER, trash_root_id TEXT, tagged_note_id TEXT)`)
  const columns = await db.select<{ name: string }[]>('PRAGMA table_info(notes)')
  const migrations = [
    ['parent_id', 'TEXT'],
    ['kind', 'TEXT'],
    ['database_type', 'TEXT'],
    ['database_id', 'TEXT'],
    ['properties', 'TEXT'],
    ['database_properties', 'TEXT'],
    ['deleted_at', 'INTEGER'],
    ['trash_root_id', 'TEXT'],
    ['tagged_note_id', 'TEXT'],
  ] as const
  for (const [name, type] of migrations) {
    if (!columns.some((column) => column.name === name)) {
      await db.execute(`ALTER TABLE notes ADD COLUMN ${name} ${type}`)
    }
  }
  return {
    async all() {
      const rows = await db.select<Row[]>('SELECT * FROM notes')
      return rows.map((r) => ({
        id: r.id, title: r.title, content: JSON.parse(r.content),
        createdAt: r.created_at, updatedAt: r.updated_at, parentId: r.parent_id,
        kind: r.kind ?? undefined,
        databaseType: r.database_type ?? undefined,
        databaseId: r.database_id ?? undefined,
        properties: r.properties ? JSON.parse(r.properties) as Record<string, string> : undefined,
        databaseProperties: r.database_properties ? JSON.parse(r.database_properties) as DatabaseProperty[] : undefined,
        deletedAt: r.deleted_at ?? undefined,
        trashRootId: r.trash_root_id ?? undefined,
        taggedNoteId: r.tagged_note_id ?? undefined,
      }))
    },
    async save(n) {
      await db.execute(
        `INSERT INTO notes (id, title, content, created_at, updated_at, parent_id, kind, database_type, database_id, properties, database_properties, deleted_at, trash_root_id, tagged_note_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT(id) DO UPDATE SET title = $2, content = $3, updated_at = $5, parent_id = $6,
           kind = $7, database_type = $8, database_id = $9, properties = $10,
           database_properties = $11, deleted_at = $12, trash_root_id = $13, tagged_note_id = $14`,
        [
          n.id, n.title, JSON.stringify(n.content), n.createdAt, n.updatedAt, n.parentId ?? null,
          n.kind ?? null, n.databaseType ?? null, n.databaseId ?? null, JSON.stringify(n.properties ?? {}),
          n.databaseProperties ? JSON.stringify(n.databaseProperties) : null, n.deletedAt ?? null,
          n.trashRootId ?? null, n.taggedNoteId ?? null,
        ],
      )
    },
    async remove(id) {
      await db.execute('DELETE FROM notes WHERE id = $1', [id])
    },
    async loadPipelines() {
      const rows = await db.select<{ id: string; data: string }[]>('SELECT id, data FROM pipeline_board')
      return rows.map((row) => normalizePipelineBoard(row.id, JSON.parse(row.data)))
    },
    async savePipeline(pipeline: PipelineBoard) {
      await db.execute(
        `INSERT INTO pipeline_board (id, data) VALUES ($1, $2)
         ON CONFLICT(id) DO UPDATE SET data = $2`,
        [pipeline.id, JSON.stringify(pipeline)],
      )
    },
    async deletePipeline(id) {
      await db.execute('DELETE FROM pipeline_board WHERE id = $1', [id])
    },
  }
}
