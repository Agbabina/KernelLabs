// @vitest-environment jsdom
// jsdom does not implement getClientRects, which ProseMirror needs when it scrolls to the selection.
if (typeof Element !== 'undefined' && !Element.prototype.getClientRects) {
  Element.prototype.getClientRects = () => [] as unknown as DOMRectList
}
if (typeof Range !== 'undefined') {
  const rangeProto = Range.prototype as unknown as Record<string, unknown>
  if (!rangeProto.getClientRects) rangeProto.getClientRects = () => []
  if (!rangeProto.getBoundingClientRect) rangeProto.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 })
}
import type { JSONContent } from '@tiptap/core'
import { act, render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { EditorView } from '@codemirror/view'
import { Editor } from './Editor'
import { PagesContext, type PagesApi } from './pages'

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

const start: JSONContent = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Intro' }] },
    { type: 'codeBlock', attrs: { language: 'python' }, content: [{ type: 'text', text: 'print()' }] },
  ],
}

async function mount() {
  let doc: JSONContent = start
  const utils = await act(async () => render(
    <PagesContext.Provider value={pages}>
      <Editor pageId="p1" content={doc} onChange={(next) => { doc = next }} />
    </PagesContext.Provider>,
  ))
  // The React node view renders on a microtask after the editor mounts.
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)) })
  return {
    doc: () => doc,
    codeMirror: (): EditorView => {
      const block = utils.container.querySelector('.code-block') as (HTMLElement & { cm?: EditorView }) | null
      const view = block?.cm
      if (!view) throw new Error('CodeMirror view not mounted')
      return view
    },
  }
}

const codeText = (doc: JSONContent): string => {
  const block = doc.content?.find((node) => node.type === 'codeBlock')
  return block?.content?.map((node) => node.text ?? '').join('') ?? ''
}

describe('code block typing sync', () => {
  test('one keystroke reaches the document', async () => {
    const app = await mount()
    const before = app.codeMirror().state.doc.toString()
    await act(async () => {
      app.codeMirror().dispatch({ changes: { from: before.length, insert: 'a' } })
    })
    expect(app.codeMirror().state.doc.toString()).toBe('print()a')
    expect(codeText(app.doc())).toBe('print()a')
  })

  test('fast typing is not eaten by a stale render', async () => {
    const app = await mount()
    const view = app.codeMirror()
    // Two keystrokes land before React flushes the node view update.
    act(() => {
      view.dispatch({ changes: { from: 7, insert: 'a' } })
      view.dispatch({ changes: { from: 8, insert: 'b' } })
      view.dispatch({ changes: { from: 9, insert: 'c' } })
    })
    // Let every scheduled effect run.
    await act(async () => { await Promise.resolve() })
    expect(view.state.doc.toString()).toBe('print()abc')
    expect(codeText(app.doc())).toBe('print()abc')
  })

  test('auto-closed brackets are not doubled', async () => {
    const app = await mount()
    const view = app.codeMirror()
    await act(async () => {
      // What CM's closeBrackets does when "(" is typed at position 1.
      view.dispatch({
        changes: [{ from: 1, insert: '(' }, { from: 1, insert: ')' }],
        selection: { anchor: 2 },
      })
    })
    expect(view.state.doc.toString()).toBe('p()rint()')
    expect(codeText(app.doc())).toBe('p()rint()')
  })

  test('Enter adds a newline instead of leaving the block', async () => {
    const app = await mount()
    const view = app.codeMirror()
    await act(async () => {
      view.dispatch({ changes: { from: 7, insert: '\n' }, selection: { anchor: 8 } })
    })
    expect(view.state.doc.toString()).toBe('print()\n')
    expect(codeText(app.doc())).toBe('print()\n')
  })

  test('an outside edit still syncs into the editor', async () => {
    const app = await mount()
    const view = app.codeMirror()
    await act(async () => {
      app.codeMirror().dispatch({ changes: { from: 7, insert: 'x' } })
    })
    expect(view.state.doc.toString()).toBe('print()x')
    expect(codeText(app.doc())).toBe('print()x')
  })
})
