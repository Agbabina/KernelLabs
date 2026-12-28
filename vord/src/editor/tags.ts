import { Extension, type JSONContent } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/** A tag starts with a letter and follows a space or the start of the line. */
export const TAG = /(?<=^|\s)#\p{L}[\p{L}\p{N}_/-]*/gu

export function findTags(doc: JSONContent): string[] {
  if (doc.type === 'codeBlock') return []
  if (doc.type === 'text') return (doc.text?.match(TAG) ?? []).map((tag) => tag.toLowerCase())
  return [...new Set((doc.content ?? []).flatMap(findTags))]
}

export const Hashtags = Extension.create({
  name: 'hashtags',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('hashtags'),
      props: {
        decorations: (state) => {
          const marks: Decoration[] = []
          state.doc.descendants((node, pos) => {
            if (node.type.spec.code) return false
            if (!node.isText) return true
            for (const match of node.text!.matchAll(TAG)) {
              const from = pos + match.index
              marks.push(Decoration.inline(from, from + match[0].length, { class: 'hashtag', 'data-tag': match[0].toLowerCase() }))
            }
            return false
          })
          return DecorationSet.create(state.doc, marks)
        },
      },
    }),
  ],
})

/** Marks the block being written, for focus mode. */
export const CurrentBlock = Extension.create({
  name: 'currentBlock',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('currentBlock'),
      props: {
        decorations: (state) => {
          const { $from } = state.selection
          if (!$from.depth) return null
          return DecorationSet.create(state.doc, [
            Decoration.node($from.before(1), $from.after(1), { class: 'focus-current' }),
          ])
        },
      },
    }),
  ],
})
