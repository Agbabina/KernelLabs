// @vitest-environment jsdom
import { Editor, Extension } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Suggestion from '@tiptap/suggestion'
import { EditorContent } from '@tiptap/react'
import { act, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { suggestionMenu } from './suggestionMenu'

const items = Array.from({ length: 20 }, (_, index) => ({ title: `Option ${index + 1}` }))
let chosen = ''

const MenuExtension = Extension.create({
  name: 'suggestionMenuTest',
  addProseMirrorPlugins() {
    return [
      Suggestion<{ title: string }>({
        editor: this.editor,
        char: '/',
        items: () => items,
        command: ({ editor, range, props }) => {
          chosen = props.title
          editor.chain().focus().deleteRange(range).insertContent(props.title).run()
        },
        render: suggestionMenu(),
      }),
    ]
  },
})

function createEditor() {
  const editor = new Editor({
    extensions: [StarterKit, MenuExtension],
    content: '<p></p>',
  })
  return editor
}

test('the slash menu opens, navigates, scrolls, inserts, closes, and keeps mouse selection available', async () => {
  const user = userEvent.setup()
  const scrollIntoView = vi.fn()
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scrollIntoView,
  })
  chosen = ''
  const editor = createEditor()
  const { unmount } = render(<EditorContent editor={editor} />)

  try {
    act(() => { editor.commands.insertContent('/') })
    await waitFor(() => expect(document.querySelector('.slash-menu')).not.toBeNull())
    expect(document.querySelector('.slash-menu')?.classList.contains('nodrag')).toBe(true)
    expect(document.querySelector('.slash-menu')?.classList.contains('nowheel')).toBe(true)

    editor.commands.focus()
    const press = async (key: string) => act(async () => {
      editor.view.dom.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
    await press('ArrowDown')
    expect(document.querySelector('[aria-selected="true"]')?.textContent).toBe('Option 2')
    await press('ArrowUp')
    expect(document.querySelector('[aria-selected="true"]')?.textContent).toBe('Option 1')
    for (let index = 0; index < 15; index += 1) await press('ArrowDown')
    expect(document.querySelector('[aria-selected="true"]')?.textContent).toBe('Option 16')
    expect(scrollIntoView).toHaveBeenCalled()
    await press('Enter')
    expect(chosen).toBe('Option 16')
    expect(editor.getText()).toBe('Option 16')
    expect(document.querySelector('.slash-menu')).toBeNull()

    act(() => { editor.commands.insertContent(' /') })
    await waitFor(() => expect(document.querySelector('.slash-menu')).not.toBeNull())
    await press('Escape')
    expect(document.querySelector('.slash-menu')).toBeNull()

    act(() => { editor.commands.insertContent(' /') })
    await waitFor(() => expect(document.querySelector('.slash-menu')).not.toBeNull())
    await user.click(document.querySelector('[role="option"]') as HTMLElement)
    expect(chosen).toBe('Option 1')
    expect(editor.getText()).toBe('Option 16 / Option 1')
  } finally {
    unmount()
    editor.destroy()
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  }
})
