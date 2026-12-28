import { isTauri } from '@tauri-apps/api/core'
import { createIdbStore } from './idbStore'
import { createSqliteStore } from './sqliteStore'
import type { NoteStore } from './types'

/** SQLite in the desktop app, IndexedDB in the browser. */
export const openStore = async (): Promise<NoteStore> =>
  isTauri() ? createSqliteStore() : createIdbStore()
