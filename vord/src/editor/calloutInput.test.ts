// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { expect, test } from 'vitest'
import { Callout } from './Callout'

function type(editor: Editor, text: string) {
  for (const char of text) {
    const { from, to } = editor.state.selection
    const insert = () => editor.state.tr.insertText(char, from, to)
    if (!editor.view.someProp('handleTextInput', (handle) => handle(editor.view, from, to, char, insert))) editor.view.dispatch(insert())
  }
}

test.each([['> [!tip] ', 'tip'], ['[!caution]- ', 'warning']])('typing %s makes a callout', (input, expected) => {
  const editor = new Editor({ extensions: [StarterKit, Callout.extend({ addNodeView: null })] })
  type(editor, `${input}body`)
  const first = editor.state.doc.firstChild!
  expect(first.type.name).toBe('callout')
  expect(first.attrs.type).toBe(expected)
  expect(first.textContent).toBe('body')
  editor.destroy()
})
