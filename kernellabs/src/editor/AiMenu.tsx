import type { Editor } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import { AI_TASKS, askAi, canReplace, selectedText, textToBlocks } from './aiText'
import type { PageRef } from './pages'

interface Target { from: number; to: number; text: string; top: number; left: number }
interface State { busy?: string; output?: string; error?: string }

/** Buttons above selected text. Nothing changes until the user accepts the answer. */
export function AiMenu({ editor, pages }: { editor: Editor; pages: () => PageRef[] }) {
  const [target, setTarget] = useState<Target | null>(null)
  const [state, setState] = useState<State>({})
  const request = useRef(0)
  const open = useRef(false)
  open.current = Boolean(state.busy || state.output || state.error)

  useEffect(() => {
    const read = () => {
      if (open.current) return // keep the answer on screen
      const { from, to } = editor.state.selection
      const text = selectedText(editor.state.doc, from, to)
      const wrap = editor.view.dom.closest('.editor-wrap')
      if (!text.trim() || !wrap) return setTarget(null)
      let top = 0
      let left = 0
      try {
        const at = editor.view.coordsAtPos(from)
        const box = wrap.getBoundingClientRect()
        top = at.top - box.top
        left = Math.max(0, at.left - box.left)
      } catch {
        // No layout (tests): the menu stays in the corner.
      }
      setTarget({ from, to, text, top, left })
    }
    editor.on('selectionUpdate', read)
    return () => { editor.off('selectionUpdate', read) }
  }, [editor])

  if (!target) return null

  function close() {
    request.current++
    open.current = false
    setState({})
    setTarget(null)
  }

  async function run(task: (typeof AI_TASKS)[number]) {
    const id = ++request.current
    setState({ busy: task.label })
    try {
      const output = await askAi(task.prompt, task.action, target!.text)
      if (id === request.current) setState({ output })
    } catch (error) {
      if (id === request.current) setState({ error: (error as Error).message })
    }
  }

  // The note may have changed while the AI was working.
  const size = editor.state.doc.content.size
  const unchanged = target.to <= size && selectedText(editor.state.doc, target.from, target.to) === target.text

  function apply(replace: boolean) {
    const blocks = textToBlocks(state.output!, pages())
    if (replace) {
      const only = blocks.length === 1 && blocks[0].type === 'paragraph'
      editor.chain().focus().insertContentAt({ from: target!.from, to: target!.to }, only ? blocks[0].content! : blocks).run()
    } else {
      const end = editor.state.doc.resolve(Math.min(target!.to, size))
      editor.chain().focus().insertContentAt(end.depth ? end.after(1) : end.pos, blocks).run()
    }
    close()
  }

  return (
    <div className="ai-menu" style={{ top: target.top, left: target.left }} onMouseDown={(event) => event.preventDefault()}>
      {state.output !== undefined ? (
        <>
          <pre>{state.output}</pre>
          {unchanged && canReplace(editor.state.doc, target.from, target.to) && (
            <button type="button" onClick={() => apply(true)}>Replace</button>
          )}
          <button type="button" onClick={() => apply(false)}>Insert below</button>
          <button type="button" onClick={close}>Discard</button>
        </>
      ) : state.busy ? (
        <><span>{state.busy}…</span><button type="button" onClick={close}>Cancel</button></>
      ) : state.error ? (
        <><span role="alert">{state.error}</span><button type="button" onClick={close}>Close</button></>
      ) : (
        AI_TASKS.map((task) => <button key={task.label} type="button" onClick={() => void run(task)}>{task.label}</button>)
      )}
    </div>
  )
}
