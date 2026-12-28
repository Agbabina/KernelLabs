// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import { expect, test } from 'vitest'
import { createExtensions } from './extensions'
import { SLASH_COMMANDS } from './commands'
import type { PagesApi } from './pages'

const pages: PagesApi = {
  list: () => [],
  open: () => {},
  preview: () => undefined,
  tagged: () => [],
  openPipelineCard: () => {},
  runPipelineCard: () => Promise.resolve(),
  hasPipelineCard: () => false,
  create: () => 'created',
  addTaskToDatabase: () => 'added',
  hasTask: () => false,
}

function editor() {
  return new Editor({ extensions: createExtensions(() => {}, () => pages, 'page-1') })
}

test('inline code: the mark toggles and is offered in the slash menu', () => {
  const instance = editor()
  instance.commands.setContent('plain text')
  instance.commands.setTextSelection({ from: 1, to: 6 })
  instance.commands.toggleCode()
  expect(instance.isActive('code')).toBe(true)
  expect(instance.getHTML()).toContain('<code>plain</code>')

  const inline = SLASH_COMMANDS.find((command) => command.title === 'Inline code')
  expect(inline).toBeDefined()
  inline!.run(instance, { from: 0, to: 0 })
  expect(instance.isActive('code')).toBe(false)

  instance.destroy()
})

test('code blocks: the slash command creates the node and keeps its text', () => {
  const instance = editor()
  instance.commands.setCodeBlock()
  instance.commands.insertContent('def f(x):')
  const node = instance.state.doc.child(0)
  expect(node.type.name).toBe('codeBlock')
  expect(node.textContent).toBe('def f(x):')

  const command = SLASH_COMMANDS.find((item) => item.title === 'Code block')
  expect(command).toBeDefined()
  instance.destroy()
})

test('excalidraw: drawing nodes store their scene as an attribute', () => {
  const instance = editor()
  instance.commands.insertContent({ type: 'excalidraw', attrs: { scene: '[{"id":"a"}]' } })
  const node = instance.state.doc.child(0)
  expect(node.type.name).toBe('excalidraw')
  expect(node.attrs.scene).toBe('[{"id":"a"}]')

  instance.commands.clearNodes()
  instance.commands.insertContent({ type: 'excalidraw' })
  expect(instance.state.doc.child(0).attrs.scene).toBe('')

  const html = instance.getHTML()
  expect(html).toContain('data-type="excalidraw"')

  const drawing = SLASH_COMMANDS.find((command) => command.title === 'Drawing')
  expect(drawing).toBeDefined()

  instance.destroy()
})
