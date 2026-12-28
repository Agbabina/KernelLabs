// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { afterEach, expect, test } from 'vitest'
import { textToBlocks } from './aiText'
import { BlockSelection, moveBlocks, selectBlocks } from './blocks'
import { findTags } from './tags'
import { ToggleHeading } from './ToggleHeading'

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const h = (text: string, collapsed = false) => ({ type: 'heading', attrs: { level: 2, collapsed }, content: [{ type: 'text', text }] })
// Every editor is closed after its test, so none of its timers fire once the page is gone.
const editors: Editor[] = []
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()))
const make = (...content: object[]) => {
  const editor = new Editor({ extensions: [StarterKit.configure({ heading: false, trailingNode: false }), ToggleHeading, BlockSelection], content: { type: 'doc', content } })
  editors.push(editor)
  return editor
}
const texts = (editor: Editor) => editor.state.doc.content.content.map((node) => node.textContent)

test('moves several blocks together', () => {
  const editor = make(p('a'), p('b'), p('c'), p('d'))
  editor.view.dispatch(moveBlocks(editor.state.tr, 0, 1, 4)!)
  expect(texts(editor)).toEqual(['c', 'd', 'a', 'b'])
  expect(moveBlocks(editor.state.tr, 1, 2, 3)).toBeNull()
})

test('a collapsed heading is selected with its hidden blocks', () => {
  const editor = make(h('one', true), p('a'), h('two'), p('b'))
  editor.view.dispatch(selectBlocks(editor.state, { anchor: 0, head: 0 }))
  expect(editor.view.dom.querySelectorAll('.block-selected')).toHaveLength(2)
  expect(editor.view.dom.querySelectorAll('.toggle-hidden')).toHaveLength(1)
})

test('putting the cursor in a hidden block opens the section', () => {
  const editor = make(h('one', true), p('hidden'), h('two'))
  editor.commands.setTextSelection(7)
  expect(editor.state.doc.child(0).attrs.collapsed).toBe(false)
})

test('finds tags but not headings or code', () => {
  expect(findTags({ type: 'doc', content: [p('#Maths and a#b #2 # x #sss/physics'), { type: 'codeBlock', content: [{ type: 'text', text: '#include' }] }] }))
    .toEqual(['#maths', '#sss/physics'])
})

test('AI markdown becomes lists, to-dos and maths', () => {
  const blocks = textToBlocks('- one\n- two\n- [ ] revise $x^2$')
  expect(blocks.map((block) => block.type)).toEqual(['bulletList', 'taskList'])
  expect(blocks[1].content![0].content![0].content![1]).toEqual({ type: 'inlineMath', attrs: { latex: 'x^2' } })
})

test('AI tables become real tables with maths kept in one cell', () => {
  const [table] = textToBlocks('| Goal | Why it matters |\n|---|---:|\n| **Solve** $|x|$ | exams |')
  expect(table.type).toBe('table')
  expect(table.content).toHaveLength(2)
  expect(table.content![1].content).toHaveLength(2)
  expect(table.content![1].content![0].content![0].content!.at(-1)).toEqual({ type: 'inlineMath', attrs: { latex: '|x|' } })
})
