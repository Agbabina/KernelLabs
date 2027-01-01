import { Extension } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export const findKey = new PluginKey<string>('find')

export function findMatches(doc: Node, query: string) {
  const found: { from: number; to: number }[] = []
  const needle = query.toLowerCase()
  if (!needle) return found
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return
    // Leaves such as equations take one position, so offsets stay aligned.
    const text = node.textBetween(0, node.content.size, undefined, '\ufffc').toLowerCase()
    for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
      found.push({ from: pos + 1 + at, to: pos + 1 + at + needle.length })
    }
  })
  return found
}

/** Highlights matches and hides table rows without one. Never edits the note. */
export const Find = Extension.create({
  name: 'find',
  addProseMirrorPlugins: () => [new Plugin<string>({
    key: findKey,
    state: { init: () => '', apply: (tr, query) => tr.getMeta(findKey) ?? query },
    props: {
      decorations(state) {
        const query = findKey.getState(state) ?? ''
        const matches = findMatches(state.doc, query)
        const marks = matches.map((m) => Decoration.inline(m.from, m.to, { class: 'find-hit' }))
        state.doc.descendants((node, pos) => {
          if (node.type.name !== 'table' || !matches.some((m) => m.from > pos && m.to < pos + node.nodeSize)) return
          node.forEach((row, offset, index) => {
            const from = pos + 1 + offset
            const to = from + row.nodeSize
            if (index > 0 && !matches.some((m) => m.from > from && m.to < to)) marks.push(Decoration.node(from, to, { class: 'find-hidden' }))
          })
        })
        return DecorationSet.create(state.doc, marks)
      },
    },
  })],
})
