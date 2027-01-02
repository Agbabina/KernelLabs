import type { Editor } from '@tiptap/core'
import { loadLibrary, saveLibrary } from './store'

/** One card per row of the table at the cursor: first column is the front. */
export function tableToCards(editor: Editor): number {
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const table = $from.node(depth)
    if (table.type.name !== 'table') continue
    const names: string[] = []
    const cards: { front: string; back: string; topic: string }[] = []
    table.forEach((row) => {
      const cells: string[] = []
      let header = true
      row.forEach((cell) => {
        cells.push(cell.textContent.trim())
        if (cell.type.name !== 'tableHeader') header = false
      })
      if (header && !cards.length) return void names.push(...cells)
      const back = cells.slice(1)
        .map((value, i) => (cells.length > 2 && names[i + 1] ? `${names[i + 1]}: ${value}` : value))
        .filter(Boolean).join('\n')
      if (cells[0] && back) cards.push({ front: cells[0], back, topic: names[0] ?? 'Table' })
    })
    const library = loadLibrary()
    const fresh = cards.filter((card) => !library.cards.some((old) => old.front === card.front && old.back === card.back))
    saveLibrary({ ...library, cards: [...library.cards, ...fresh.map((card) => ({ ...card, id: crypto.randomUUID(), source: 'Table' }))] })
    return fresh.length
  }
  return -1
}
