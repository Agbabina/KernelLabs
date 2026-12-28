import type { JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { useContext, useMemo, useRef, useState } from 'react'
import { PagesContext } from './pages'
import { createExtensions, type MathTarget } from './extensions'
import { MathDialog } from './MathDialog'

interface Props { content: JSONContent; onChange: (content: JSONContent) => void }

/** Mounted once per note (keyed by id), so undo history never crosses notes. */
export function Editor({ content, onChange }: Props) {
  const [math, setMath] = useState<MathTarget | null>(null)
  // The editor is created once, so it reads the newest page list through a ref.
  const pages = useRef(useContext(PagesContext))
  pages.current = useContext(PagesContext)
  const extensions = useMemo(() => createExtensions(setMath, () => pages.current), [])
  const editor = useEditor({
    extensions,
    content,
    autofocus: 'end',
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
    // A new, empty equation opens its editor straight away.
    onTransaction: ({ editor, transaction }) => {
      if (!transaction.docChanged) return
      transaction.doc.descendants((node, pos) => {
        if (node.type.name === 'blockMath' && !node.attrs.latex && editor.isEditable) {
          queueMicrotask(() => setMath({ type: 'blockMath', pos, latex: '' }))
        }
      })
    },
  })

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
    chain.focus().run()
    setMath(null)
  }

  function cancel() {
    if (math && !math.latex) editor?.commands.deleteBlockMath({ pos: math.pos })
    setMath(null)
    editor?.commands.focus()
  }

  return (
    <>
      <EditorContent editor={editor} className="editor" />
      {math && <MathDialog key={math.pos} target={math} onSave={save} onCancel={cancel} />}
    </>
  )
}
