import type { Editor } from '@tiptap/core'
import { useEffect, useState, type DragEvent } from 'react'
import { blockKey, bounds, moveBlocks, selectBlocks } from './blocks'

const DRAG = 'application/kernellabs-block'

function visibleBlocks(editor: Editor) {
  const blocks: { index: number; box: DOMRect }[] = []
  editor.state.doc.forEach((_node, offset, index) => {
    const dom = editor.view.nodeDOM(offset)
    if (!(dom instanceof HTMLElement)) return
    const box = dom.getBoundingClientRect()
    if (box.height) blocks.push({ index, box })
  })
  return blocks
}

/** The ⋮⋮ handle: click selects (Shift for a range), dragging moves the selection. */
export function BlockHandle({ editor, wrap }: { editor: Editor; wrap: HTMLDivElement | null }) {
  const [hover, setHover] = useState<{ index: number; top: number; left: number } | null>(null)

  useEffect(() => {
    if (!wrap) return
    const onMove = (event: MouseEvent) => {
      const hit = visibleBlocks(editor).find(({ box }) => event.clientY >= box.top && event.clientY <= box.bottom)
      if (!hit) return
      const outer = wrap.getBoundingClientRect()
      setHover({ index: hit.index, top: hit.box.top - outer.top, left: hit.box.left - outer.left - 24 })
    }
    const hide = () => setHover(null)
    wrap.addEventListener('mousemove', onMove)
    editor.on('update', hide)
    return () => {
      wrap.removeEventListener('mousemove', onMove)
      editor.off('update', hide)
    }
  }, [editor, wrap])

  if (!hover || hover.index >= editor.state.doc.childCount) return null

  function select(extend: boolean) {
    const current = blockKey.getState(editor.state)
    const anchor = extend && current ? current.anchor : hover!.index
    editor.view.focus()
    editor.view.dispatch(selectBlocks(editor.state, { anchor, head: hover!.index }))
  }

  function start(event: DragEvent) {
    const current = blockKey.getState(editor.state)
    const range = current && bounds(editor.state.doc, current)
    if (!range || hover!.index < range.first || hover!.index > range.last) select(false)
    event.dataTransfer.setData(DRAG, 'move')
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <button
      type="button"
      className="block-handle"
      aria-label="Drag or select block"
      title="Drag to move. Click to select, Shift+click for several."
      style={{ top: hover.top, left: hover.left }}
      draggable
      onDragStart={start}
      onClick={(event) => select(event.shiftKey)}
    >⋮⋮</button>
  )
}

export function dropHandlers(editor: Editor | null) {
  const ours = (event: DragEvent) => event.dataTransfer.types.includes(DRAG)
  return {
    onDragOverCapture: (event: DragEvent) => {
      if (!ours(event)) return
      event.preventDefault()
      event.stopPropagation()
    },
    onDropCapture: (event: DragEvent) => {
      const current = editor && blockKey.getState(editor.state)
      if (!editor || !current || !ours(event)) return
      event.preventDefault()
      event.stopPropagation()
      const after = visibleBlocks(editor).find(({ box }) => event.clientY < box.top + box.height / 2)
      const { first, last } = bounds(editor.state.doc, current)
      const tr = moveBlocks(editor.state.tr, first, last, after ? after.index : editor.state.doc.childCount)
      if (tr) editor.view.dispatch(tr)
    },
  }
}
