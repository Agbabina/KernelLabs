import MiniSearch from 'minisearch'
import { docText } from './text'
import type { Note } from './types'

const toDoc = (n: Note) => ({ id: n.id, title: n.title, text: docText(n.content) })

export function createSearch() {
  const index = new MiniSearch<{ id: string; title: string; text: string }>({
    fields: ['title', 'text'],
    searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 3 }, combineWith: 'AND' },
  })
  return {
    put(n: Note) {
      if (index.has(n.id)) index.replace(toDoc(n))
      else index.add(toDoc(n))
    },
    remove(id: string) {
      if (index.has(id)) index.discard(id)
    },
    query: (q: string): string[] => index.search(q).map((r) => r.id as string),
  }
}
