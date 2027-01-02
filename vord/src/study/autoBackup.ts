import { createStore, get, set } from 'idb-keyval'
import { makeBackup } from '../history/store'
import { openStore } from '../storage'

const db = createStore('vord-autobackup', 'backups')
type Saved = { at: number; json: string }

export const savedBackups = async () => (await get<Saved[]>('list', db)) ?? []

/** Keeps the three newest daily copies on this device. */
export async function autoBackup() {
  const old = await savedBackups()
  if (old[0] && Date.now() - old[0].at < 86_400_000) return
  const store = await openStore()
  const json = JSON.stringify(await makeBackup(await store.all(), await store.loadPipelines()))
  await set('list', [{ at: Date.now(), json }, ...old].slice(0, 3), db)
}
