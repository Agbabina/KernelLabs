import type { JSONContent } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import { EditorContent, useEditor } from '@tiptap/react'
import { useContext, useMemo, useRef, useState } from 'react'
import { createEmptyProblem } from './problemData'
import { PagesContext } from './pages'
import { createExtensions, type MathTarget } from './extensions'
import { MathDialog } from './MathDialog'

/** A new equation or template that the user has not filled in yet. */
const isUnfilled = (latex: string) => !latex || latex.includes('\\placeholder')

interface Props { pageId: string; content: JSONContent; onChange: (content: JSONContent) => void }

/** Mounted once per note (keyed by id), so undo history never crosses notes. */
export function Editor({ pageId, content, onChange }: Props) {
  const [math, setMath] = useState<MathTarget | null>(null)
  const [insertBlock, setInsertBlock] = useState('')
  // The editor is created once, so it reads the newest page list through a ref.
  const pages = useRef(useContext(PagesContext))
  pages.current = useContext(PagesContext)
  const extensions = useMemo(() => createExtensions(setMath, () => pages.current, pageId), [pageId])
  const editor = useEditor({
    extensions,
    content,
    autofocus: 'end',
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
    // A new, empty equation opens its editor straight away.
    onTransaction: ({ editor, transaction }) => {
      if (!transaction.docChanged) return
      transaction.doc.descendants((node, pos) => {
        const type = node.type.name
        if ((type === 'blockMath' || type === 'inlineMath') && isUnfilled(node.attrs.latex) && editor.isEditable) {
          queueMicrotask(() => setMath({ type, pos, latex: node.attrs.latex }))
        }
      })
    },
  })

  // Leaving an equation selected would let the next keystroke replace it.
  function moveAfter(pos: number) {
    editor?.chain().command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(Math.min(pos + 1, tr.doc.content.size)), 1))
      return true
    }).focus().run()
  }

  function save(latex: string) {
    if (!editor || !math) return
    const chain = editor.chain()
    const pos = math.pos
    if (math.type === 'inlineMath') {
      if (latex.trim()) chain.updateInlineMath({ latex, pos })
      else chain.deleteInlineMath({ pos })
    } else {
      if (latex.trim()) chain.updateBlockMath({ latex, pos })
      else chain.deleteBlockMath({ pos })
    }
    chain.run()
    setMath(null)
    if (latex.trim()) moveAfter(pos)
    else editor.commands.focus()
  }

  function cancel() {
    if (math && isUnfilled(math.latex)) {
      if (math.type === 'inlineMath') editor?.commands.deleteInlineMath({ pos: math.pos })
      else editor?.commands.deleteBlockMath({ pos: math.pos })
    }
    setMath(null)
    if (math && !isUnfilled(math.latex)) moveAfter(math.pos)
    else editor?.commands.focus()
  }

  function addBlock(value: string) {
    const chain = editor?.chain().focus()
    if (!chain) return
    if (value === 'problem') {
      chain.insertContent({ type: 'problem', attrs: { problem: createEmptyProblem() } }).run()
    } else if (value === 'exercise') {
      chain.setCallout({ type: 'example' }).run()
    } else if (value === 'hint') {
      chain.setCallout({ type: 'tip' }).run()
    }
    setInsertBlock('')
  }

  return (
    <>
      <div className="format-toolbar" role="toolbar" aria-label="Text formatting">
        <button type="button" title="Bold" aria-label="Bold" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBold().run()}><strong>B</strong></button>
        <button type="button" title="Italic" aria-label="Italic" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleItalic().run()}><em>I</em></button>
        <button type="button" title="Strikethrough" aria-label="Strikethrough" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleStrike().run()}><s>S</s></button>
        <span className="toolbar-divider" aria-hidden="true" />
        <button type="button" title="Heading 1" aria-label="Heading 1" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>H1</button>
        <button type="button" title="Heading 2" aria-label="Heading 2" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
        <button type="button" title="Heading 3" aria-label="Heading 3" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>H3</button>
        <span className="toolbar-divider" aria-hidden="true" />
        <button type="button" title="Bullet list" aria-label="Bullet list" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBulletList().run()}>• List</button>
        <button type="button" title="Quote" aria-label="Quote" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>“ Quote</button>
        <button type="button" title="To-do list" aria-label="To-do list" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleTaskList().run()}>☑ To-dos</button>
        <select
          aria-label="Insert block"
          title="Insert a problem or callout"
          value={insertBlock}
          disabled={!editor}
          onMouseDown={(event) => event.stopPropagation()}
          onChange={(event) => addBlock(event.target.value)}
        >
          <option value="">Insert block…</option>
          <option value="problem">Problem</option>
          <option value="exercise">Exercise callout</option>
          <option value="hint">Hint callout</option>
        </select>
      </div>
      <EditorContent editor={editor} className="editor" />
      {math && <MathDialog key={math.pos} target={math} onSave={save} onCancel={cancel} />}
    </>
  )
}
