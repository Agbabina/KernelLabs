import { Extension } from '@tiptap/core'

/** Ctrl+M starts a new equation in the maths editor. */
export const MathKeys = Extension.create({
  name: 'mathKeys',
  addKeyboardShortcuts() {
    return {
      'Mod-m': () =>
        !this.editor.isActive('codeBlock') &&
        this.editor.commands.insertContent({ type: 'inlineMath', attrs: { latex: '' } }),
    }
  },
})
