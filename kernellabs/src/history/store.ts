import { createStore, set, values } from 'idb-keyval'
import { loadSolutions, saveSolution } from '../solutions/store'
import type { Solution } from '../solutions/types'
import type { PipelineBoard } from '../pipelines/types'
import type { Note } from '../storage/types'

export interface Commit { id: string; message: string; time: number; notes: Note[] }

let db: ReturnType<typeof createStore> | undefined
const commits = () => (db ??= createStore('vord-history', 'commits'))

export const loadCommits = async () => (await values<Commit>(commits())).sort((a, b) => b.time - a.time)

export async function saveCommit(message: string, notes: Note[]): Promise<Commit> {
  const commit = { id: crypto.randomUUID(), message, time: Date.now(), notes: structuredClone(notes) }
  await set(commit.id, commit, commits())
  return commit
}

export interface Backup {
  app: 'vord'
  version: 1
  notes: Note[]
  pipelines: PipelineBoard[]
  solutions: Solution[]
  commits: Commit[]
  settings: Record<string, string>
}

// Study sets, goals, block templates and preferences live in localStorage.
const ours = (key: string) => key.startsWith('kernellabs.') || key.startsWith('vord.')

export async function makeBackup(notes: Note[], pipelines: PipelineBoard[]): Promise<Backup> {
  const settings = Object.fromEntries(Object.keys(localStorage).filter(ours).map((key) => [key, localStorage.getItem(key)!]))
  return { app: 'vord', version: 1, notes, pipelines, solutions: await loadSolutions(), commits: await loadCommits(), settings }
}

export function readBackup(text: string): Backup {
  const data = JSON.parse(text) as Partial<Backup>
  const isNote = (n: Note) => typeof n?.id === 'string' && typeof n.title === 'string' && typeof n.content === 'object'
  if (data?.app !== 'vord' || !Array.isArray(data.notes) || !data.notes.every(isNote)) throw new Error('This is not a Vord backup file.')
  return { app: 'vord', version: 1, notes: data.notes, pipelines: data.pipelines ?? [], solutions: data.solutions ?? [], commits: data.commits ?? [], settings: data.settings ?? {} }
}

/** Puts back what is outside the notes store. Nothing that is missing from the file gets removed. */
export async function restoreExtras(backup: Backup) {
  for (const solution of backup.solutions) await saveSolution(solution)
  for (const commit of backup.commits) await set(commit.id, commit, commits())
  for (const [key, value] of Object.entries(backup.settings)) if (ours(key)) localStorage.setItem(key, value)
}
