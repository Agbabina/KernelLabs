import Heading from '@tiptap/extension-heading'
import type { Node as PmNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'

/** Index of the last block under the heading at `index`. */
export function headingSection(doc: PmNode, index: number): number {
  const level = doc.child(index).attrs.level
  let last = index
  for (let i = index + 1; i < doc.childCount; i++) {
    const next = doc.child(i)
    if (next.type.name === 'heading' && next.attrs.level <= level) break
    last = i
  }
  return last
}

/** A collapsed heading acts as one block together with everything it hides. */
export function sectionEnd(doc: PmNode, index: number): number {
  const node = doc.child(index)
  return node.type.name === 'heading' && node.attrs.collapsed ? headingSection(doc, index) : index
}

function hiddenRanges(doc: PmNode) {
  const ranges: { from: number; to: number; heading: number }[] = []
  let hiddenUntil = -1
  let heading = 0
  doc.forEach((node, offset, index) => {
    if (index <= hiddenUntil) {
      ranges.push({ from: offset, to: offset + node.nodeSize, heading })
    } else if (node.type.name === 'heading' && node.attrs.collapsed) {
      hiddenUntil = headingSection(doc, index)
      heading = offset
    }
  })
  return ranges
}

function toggle(view: EditorView, pos: number) {
  const node = view.state.doc.nodeAt(pos)
  if (!node) return
  const collapsed = !node.attrs.collapsed
  const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, collapsed })
  // Keep the cursor out of the part being hidden.
  if (collapsed && tr.selection.from > pos + node.nodeSize - 1) {
    tr.setSelection(Selection.near(tr.doc.resolve(pos + node.nodeSize - 1), -1))
  }
  view.dispatch(tr)
}

export const ToggleHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      collapsed: {
        default: false,
        keepOnSplit: false,
        parseHTML: (element) => element.hasAttribute('data-collapsed'),
        renderHTML: ({ collapsed }) => (collapsed ? { 'data-collapsed': 'true' } : {}),
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        key: new PluginKey('toggleHeading'),
        props: {
          decorations: (state) => {
            const marks: Decoration[] = hiddenRanges(state.doc)
              .map(({ from, to }) => Decoration.node(from, to, { class: 'toggle-hidden' }))
            state.doc.forEach((node, offset) => {
              if (node.type.name !== 'heading') return
              const open = !node.attrs.collapsed
              marks.push(Decoration.widget(offset + 1, (view, getPos) => {
                const button = document.createElement('button')
                button.type = 'button'
                button.className = 'toggle-heading'
                button.textContent = open ? '▾' : '▸'
                button.setAttribute('aria-label', open ? 'Collapse section' : 'Expand section')
                button.contentEditable = 'false'
                button.addEventListener('mousedown', (event) => {
                  event.preventDefault()
                  const at = getPos()
                  if (at !== undefined) toggle(view, at - 1)
                })
                return button
              }, { side: -1, key: `toggle-${open}`, ignoreSelection: true, stopEvent: () => true }))
            })
            return DecorationSet.create(state.doc, marks)
          },
        },
        // Moving or typing into a hidden part opens it, so text is never edited unseen.
        appendTransaction: (_transactions, _old, state) => {
          const { from } = state.selection
          const hit = hiddenRanges(state.doc).find((range) => from > range.from && from < range.to)
          if (!hit) return null
          const node = state.doc.nodeAt(hit.heading)!
          return state.tr.setNodeMarkup(hit.heading, undefined, { ...node.attrs, collapsed: false })
        },
      }),
    ]
  },
})
