import { docText } from '../storage/text'
import type { Note } from '../storage/types'

export interface Line { kind: 'same' | 'added' | 'removed'; text: string }
export interface Change { id: string; title: string; kind: 'new' | 'edited' | 'deleted'; lines: Line[] }

/** Line by line, keeping the longest run of unchanged lines. */
export function diffLines(before: string[], after: string[]): Line[] {
  // Very long pages would need too big a table, so show them as replaced.
  if (before.length * after.length > 4_000_000) {
    return [...before.map((text): Line => ({ kind: 'removed', text })), ...after.map((text): Line => ({ kind: 'added', text }))]
  }
  const size = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0))
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      size[i][j] = before[i] === after[j] ? size[i + 1][j + 1] + 1 : Math.max(size[i + 1][j], size[i][j + 1])
    }
  }
  const out: Line[] = []
  let i = 0
  let j = 0
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) { out.push({ kind: 'same', text: before[i] }); i++; j++ }
    else if (j >= after.length || (i < before.length && size[i + 1][j] >= size[i][j + 1])) out.push({ kind: 'removed', text: before[i++] })
    else out.push({ kind: 'added', text: after[j++] })
  }
  return out
}

/** What a reader would call the page: its title, task fields and words. */
const linesOf = (note: Note) => [
  `# ${note.title}`,
  ...Object.entries(note.properties ?? {}).filter(([key]) => !key.startsWith('source')).map(([key, value]) => `${key}: ${value}`).sort(),
  ...docText(note.content).split('\n').filter(Boolean),
]

export function changesBetween(before: Note[], after: Note[]): Change[] {
  const live = (notes: Note[]) => new Map(notes.filter((n) => !n.deletedAt).map((n) => [n.id, n]))
  const old = live(before)
  const now = live(after)
  const changes: Change[] = []
  for (const [id, note] of now) {
    const previous = old.get(id)
    const lines = diffLines(previous ? linesOf(previous) : [], linesOf(note))
    if (!previous || lines.some((line) => line.kind !== 'same')) changes.push({ id, title: note.title, kind: previous ? 'edited' : 'new', lines })
  }
  for (const [id, note] of old) {
    if (!now.has(id)) changes.push({ id, title: note.title, kind: 'deleted', lines: diffLines(linesOf(note), []) })
  }
  return changes
}
