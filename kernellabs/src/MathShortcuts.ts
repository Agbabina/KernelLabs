import { Extension, InputRule } from '@tiptap/core'
import { SHORTCUTS } from './mathRules'

/** Press Backspace straight after a conversion to get your typed text back. */
export const MathShortcuts = Extension.create({
  name: 'mathShortcuts',
  addInputRules() {
    const rules = SHORTCUTS.map(
      (s) =>
        new InputRule({
          find: s.find,
          handler: ({ state, range, match }) => {
            const prefix = match[0].indexOf(match[1])
            const from = range.from + prefix
            const node = state.schema.nodes.inlineMath.create({ latex: s.latex(match) })
            state.tr.replaceWith(from, range.to, node)
            if (s.space) state.tr.insertText(' ', from + node.nodeSize)
          },
        }),
    )
    // $$ then space on an empty line makes a display equation
    const block = new InputRule({
      find: /^\$\$\s$/,
      handler: ({ state, range }) => {
        const node = state.schema.nodes.blockMath.create({ latex: '' })
        state.tr.replaceRangeWith(range.from, range.to, node)
      },
    })
    return [block, ...rules]
  },
})
