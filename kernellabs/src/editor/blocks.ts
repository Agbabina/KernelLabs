import { Extension } from '@tiptap/core'
import type { Node as PmNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, Selection, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { sectionEnd } from './ToggleHeading'

/** Selected top-level blocks, by index. `head` is the end that Shift+Arrow moves. */
export interface BlockRange { anchor: number; head: number }

export const blockKey = new PluginKey<BlockRange | null>('blockSelection')

export function blockStart(doc: PmNode, index: number): number {
  let pos = 0
  for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize
  return pos
}

export function bounds(doc: PmNode, range: BlockRange) {
  const first = Math.min(range.anchor, range.head)
  // A collapsed heading carries its hidden blocks with it.
  const last = sectionEnd(doc, Math.max(range.anchor, range.head))
  return { first, last, from: blockStart(doc, first), to: blockStart(doc, last + 1) }
}

/** Moves blocks first..last so they sit before the block now at `target`. */
export function moveBlocks(tr: Transaction, first: number, last: number, target: number): Transaction | null {
  if (target >= first && target <= last + 1) return null
  const from = blockStart(tr.doc, first)
  const to = blockStart(tr.doc, last + 1)
  const insertAt = blockStart(tr.doc, target)
  const content = tr.doc.slice(from, to).content
  tr.delete(from, to)
  const pos = tr.mapping.map(insertAt)
  tr.insert(pos, content)
  const movedTo = target > last ? target - (last - first + 1) : target
  return tr.setMeta(blockKey, { anchor: movedTo, head: movedTo + last - first })
}

export function selectBlocks(state: EditorState, range: BlockRange): Transaction {
  const { from, to } = bounds(state.doc, range)
  // A matching text selection keeps copy, cut and the AI menu working.
  const selection = TextSelection.between(state.doc.resolve(from), state.doc.resolve(to))
  return state.tr.setSelection(selection).setMeta(blockKey, range)
}

function onKey(view: EditorView, event: KeyboardEvent): boolean {
  const { state } = view
  const range = blockKey.getState(state)
  const count = state.doc.childCount
  if (!range) {
    if (event.key !== 'Escape') return false
    const index = state.selection.$from.index(0)
    view.dispatch(selectBlocks(state, { anchor: index, head: index }))
    return true
  }
  const { first, last, from, to } = bounds(state.doc, range)
  if (event.key === 'Escape') {
    view.dispatch(state.tr.setSelection(Selection.near(state.doc.resolve(to), -1)).setMeta(blockKey, null))
    return true
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    view.dispatch(state.tr.delete(from, to).setMeta(blockKey, null).scrollIntoView())
    return true
  }
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return false
  const step = event.key === 'ArrowUp' ? -1 : 1
  if (event.altKey) {
    const tr = moveBlocks(state.tr, first, last, step < 0 ? Math.max(0, first - 1) : Math.min(count, last + 2))
    if (tr) view.dispatch(tr.scrollIntoView())
    return true
  }
  const head = Math.min(count - 1, Math.max(0, range.head + step))
  view.dispatch(selectBlocks(state, { anchor: event.shiftKey ? range.anchor : head, head }).scrollIntoView())
  return true
}

export const BlockSelection = Extension.create({
  name: 'blockSelection',
  priority: 10, // open menus get Escape first
  addProseMirrorPlugins: () => [
    new Plugin<BlockRange | null>({
      key: blockKey,
      state: {
        init: () => null,
        apply: (tr, value) => {
          const meta = tr.getMeta(blockKey) as BlockRange | null | undefined
          if (meta !== undefined) return meta
          return tr.docChanged || tr.selectionSet ? null : value
        },
      },
      props: {
        handleKeyDown: onKey,
        decorations: (state) => {
          const range = blockKey.getState(state)
          if (!range) return null
          const { first, last } = bounds(state.doc, range)
          const marks: Decoration[] = []
          state.doc.forEach((node, offset, index) => {
            if (index >= first && index <= last) {
              marks.push(Decoration.node(offset, offset + node.nodeSize, { class: 'block-selected' }))
            }
          })
          return DecorationSet.create(state.doc, marks)
        },
      },
    }),
  ],
})
