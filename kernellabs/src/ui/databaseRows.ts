import type { Note } from '../storage/types'

export type PrioritySort = 'high' | 'low' | 'none'

const PRIORITY_RANK: Record<string, number> = { Low: 1, Normal: 2, High: 3, Urgent: 4 }

export function filterAndSortRows(
  rows: Note[],
  query: string,
  status: string,
  sort: PrioritySort,
): Note[] {
  const search = query.trim().toLowerCase()
  return rows
    .filter((row) => !row.deletedAt)
    .filter((row) => !status || row.properties?.status === status)
    .filter((row) => {
      if (!search) return true
      return [row.title, ...Object.values(row.properties ?? {})]
        .some((value) => value.toLowerCase().includes(search))
    })
    .sort((a, b) => {
      if (sort === 'none') return b.updatedAt - a.updatedAt
      const direction = sort === 'high' ? -1 : 1
      const priority = (PRIORITY_RANK[a.properties?.priority ?? ''] ?? 0)
        - (PRIORITY_RANK[b.properties?.priority ?? ''] ?? 0)
      return priority * direction || b.updatedAt - a.updatedAt
    })
}
