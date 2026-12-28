import type { Note, NoteStore } from './types'

/**
 * Saves on every change without piling up writes: one write runs at a time,
 * and only the newest version of each note waits behind it.
 */
export function createSaver(store: NoteStore, onError: (e: unknown) => void) {
  const pending = new Map<string, Note>()
  let running: Promise<void> | null = null

  async function drain() {
    while (pending.size) {
      const [id, note] = pending.entries().next().value!
      pending.delete(id)
      try {
        await store.save(note)
      } catch (e) {
        if (!pending.has(id)) pending.set(id, note) // keep it for the next attempt
        onError(e)
        return
      }
    }
  }

  const flush = (): Promise<void> => (running ??= drain().finally(() => { running = null }))

  return {
    save(note: Note) {
      pending.set(note.id, note)
      void flush()
    },
    async remove(id: string) {
      pending.delete(id)
      await running
      await store.remove(id)
    },
    flush,
    isBusy: () => running !== null || pending.size > 0,
  }
}
