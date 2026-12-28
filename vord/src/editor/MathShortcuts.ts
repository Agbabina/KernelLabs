import { Extension, InputRule, PasteRule } from '@tiptap/core'
import { asciiToLatex } from './ascii'
import { SHORTCUTS } from './mathRules'

/** Press Backspace straight after a conversion to get your typed text back. */
export const MathShortcuts = Extension.create({
  name: 'mathShortcuts',
  // Pasting "$x^2$" (from a chat or a README) gives a rendered equation.
  addPasteRules() {
    return [
      new PasteRule({
        find: /\$\$?(?!\s)([^$\n]+?)(?<!\s)\$\$?(?!\d)/g,
        handler: ({ state, range, match }) => {
          const node = state.schema.nodes.inlineMath.create({ latex: asciiToLatex(match[1]) })
          state.tr.replaceWith(range.from, range.to, node)
        },
      }),
    ]
  },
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
