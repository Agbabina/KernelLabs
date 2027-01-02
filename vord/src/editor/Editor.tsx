import type { JSONContent } from '@tiptap/core'
import { ClipboardCopy } from 'lucide-react'
import { ACCEPT, fileToHtml } from '../files/toHtml'
import { tableToCards } from '../study/tableCards'
import { FindBar } from './FindBar'
import { noteMarkdown } from './noteMarkdown'
import { Selection } from '@tiptap/pm/state'
import { EditorContent, useEditor } from '@tiptap/react'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { keepScroll } from './keepScroll'
import { AiMenu } from './AiMenu'
import { askAi, textToBlocks } from './aiText'
import { renderMarkdown } from '../pipelines/Markdown'
import { docText } from '../storage/text'
import { BlockHandle, dropHandlers } from './BlockHandle'
import { HoverCard } from './HoverCard'
import { createEmptyProblem } from './problemData'
import { PagesContext } from './pages'
import { BlockMaker } from '../blocks/BlockMaker'
import { insertCustomBlock } from '../blocks/insert'
import { allTemplates } from '../blocks/templates'
import { NEW_BLOCK } from './commands'
import { createExtensions, type MathTarget } from './extensions'
import { MathDialog } from './MathDialog'
import { HandwritingPad } from '../ui/HandwritingPad'

/** A new equation or template that the user has not filled in yet. */
const isUnfilled = (latex: string) => !latex || latex.includes('\\placeholder')

interface Props { pageId: string; content: JSONContent; onChange: (content: JSONContent) => void; mathematics?: boolean }

/** Mounted once per note (keyed by id), so undo history never crosses notes. */
export function Editor({ pageId, content, onChange, mathematics }: Props) {
  const [math, setMath] = useState<MathTarget | null>(null)
  // Editing an equation must leave the page where the reader was.
  const restoreScroll = useRef<() => void>(() => {})
  const openMath = useCallback((target: MathTarget) => {
    const active = document.querySelector('.tiptap')
    if (active) restoreScroll.current = keepScroll(active)
    setMath(target)
  }, [])
  const [insertBlock, setInsertBlock] = useState('')
  const [making, setMaking] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null)
  const [typewriter, setTypewriter] = useState(false)
  const [noteCopied, setNoteCopied] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatText, setChatText] = useState('')
  const [handwriting, setHandwriting] = useState(false)
  const [reply, setReply] = useState<{ text?: string; error?: string; busy?: boolean }>({})
  // The editor is created once, so it reads the newest page list through a ref.
  const pages = useRef(useContext(PagesContext))
  pages.current = useContext(PagesContext)
  const extensions = useMemo(
    () => createExtensions(openMath, () => pages.current, pageId, mathematics ? 'Write the reasoning; press $ or use the toolbar for equations' : undefined),
    [pageId, mathematics],
  )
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
          queueMicrotask(() => openMath({ type, pos, latex: node.attrs.latex }))
        }
      })
    },
  })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setFocusMode((on) => !on)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const open = () => setMaking(true)
    window.addEventListener(NEW_BLOCK, open)
    return () => window.removeEventListener(NEW_BLOCK, open)
  }, [])

  // Focus mode hides the rest of the app.
  useEffect(() => {
    if (!focusMode) return
    document.documentElement.dataset.focus = 'true'
    return () => { delete document.documentElement.dataset.focus }
  }, [focusMode])

  // Typewriter mode keeps the current line mid-screen.
  useEffect(() => {
    if (!typewriter || !editor) return
    document.documentElement.dataset.typewriter = 'true'
    const centre = () => {
      const main = editor.view.dom.closest('main')
      if (!main) return
      const top = editor.view.coordsAtPos(editor.state.selection.head).top
      const centre = main.getBoundingClientRect().top + main.clientHeight / 2
      main.scrollBy({ top: top - centre, behavior: 'auto' })
    }
    editor.on('selectionUpdate', centre)
    editor.on('update', centre)
    return () => {
      delete document.documentElement.dataset.typewriter
      editor.off('selectionUpdate', centre)
      editor.off('update', centre)
    }
  }, [typewriter, editor])

  async function askChat() {
    const question = chatText.trim()
    if (!editor || !question || reply.busy) return
    const note = docText(editor.getJSON()).trim()
    if (!note) return setReply({ error: 'Write something in the note first.' })
    setReply({ busy: true })
    try {
      setReply({ text: await askAi(`Answer the question using the note. Question: ${question}`, 'custom', note) })
    } catch (error) {
      setReply({ error: (error as Error).message })
    }
  }

  function insertReply() {
    if (!editor || !reply.text) return
    editor.chain().focus().insertContentAt(editor.state.doc.content.size, textToBlocks(reply.text, pages.current.list())).run()
    setReply({})
    setChatText('')
  }

  const [inTable, setInTable] = useState(false)
  useEffect(() => {
    if (!editor) return
    const check = () => setInTable(editor.isActive('table'))
    editor.on('selectionUpdate', check)
    return () => { editor.off('selectionUpdate', check) }
  }, [editor])

  // Leaving an equation selected would let the next keystroke replace it.
  function moveAfter(pos: number) {
    editor?.chain().command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(Math.min(pos + 1, tr.doc.content.size)), 1))
      return true
    }).focus(undefined, { scrollIntoView: false }).run()
    restoreScroll.current()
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
    else { editor.commands.focus(undefined, { scrollIntoView: false }); restoreScroll.current() }
  }

  function cancel() {
    if (math && isUnfilled(math.latex)) {
      if (math.type === 'inlineMath') editor?.commands.deleteInlineMath({ pos: math.pos })
      else editor?.commands.deleteBlockMath({ pos: math.pos })
    }
    setMath(null)
    if (math && !isUnfilled(math.latex)) moveAfter(math.pos)
    else { editor?.commands.focus(undefined, { scrollIntoView: false }); restoreScroll.current() }
  }

  async function copyNote() {
    if (!editor) return
    try {
      await navigator.clipboard.writeText(noteMarkdown(editor.getJSON()))
      setNoteCopied(true)
      window.setTimeout(() => setNoteCopied(false), 1400)
    } catch {
      // Clipboard access can be refused; leave the button unchanged.
    }
  }

  async function importFile(file: File) {
    try {
      const html = await fileToHtml(file)
      if (!html) return window.alert('No text was found. Scanned PDFs are pictures, so they cannot be imported.')
      editor?.chain().focus('end').insertContent(html).run()
    } catch {
      window.alert('That file could not be read.')
    }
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
    } else if (value === 'drawing') {
      chain.insertContent({ type: 'excalidraw', attrs: { scene: '' } }).run()
    } else if (value === 'handwrite') {
      setHandwriting(true)
    } else if (value === 'new') {
      setMaking(true)
    } else {
      const template = allTemplates().find((t) => t.id === value)
      if (template && editor) insertCustomBlock(editor, template)
    }
    setInsertBlock('')
  }

  return (
    <>
      <div className="format-toolbar" role="toolbar" aria-label="Text formatting">
        <button type="button" title="Bold" aria-label="Bold" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBold().run()}><strong>B</strong></button>
        <button type="button" title="Italic" aria-label="Italic" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleItalic().run()}><em>I</em></button>
        <button type="button" title="Highlight (Ctrl+Shift+M, or type ==text==)" aria-label="Highlight" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHighlight().run()}><mark>H</mark></button>
        <button type="button" title="Strikethrough" aria-label="Strikethrough" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleStrike().run()}><s>S</s></button>
        <button type="button" title="Inline code (Ctrl+E)" aria-label="Inline code" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleCode().run()}><code>{'</>'}</code></button>
        <span className="toolbar-divider" aria-hidden="true" />
        <button type="button" title="Heading 1" aria-label="Heading 1" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>H1</button>
        <button type="button" title="Heading 2" aria-label="Heading 2" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
        <button type="button" title="Heading 3" aria-label="Heading 3" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>H3</button>
        <span className="toolbar-divider" aria-hidden="true" />
        <button type="button" title="Bullet list" aria-label="Bullet list" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBulletList().run()}>• List</button>
        <button type="button" title="Quote" aria-label="Quote" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>“ Quote</button>
        <button type="button" title="To-do list" aria-label="To-do list" disabled={!editor} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleTaskList().run()}>☑ To-dos</button>
        <button type="button" title="Click inside a table first" onMouseDown={(e) => e.preventDefault()} onClick={() => {
          if (!editor) return
          const made = tableToCards(editor)
          window.alert(made < 0 ? 'Click inside a table first.' : `Added ${made} flashcards. Find them in Study.`)
        }}>Table → cards</button>
        <label className="import-file">Import<input type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = '' }} /></label>
        <button type="button" title="Copy note as Markdown for an LLM" onClick={() => void copyNote()}><ClipboardCopy size={14} aria-hidden="true" /> {noteCopied ? 'Copied' : 'Copy for AI'}</button>
        <button type="button" className={typewriter ? 'toolbar-active' : undefined} title="Keep the writing line centred while you type" aria-label="Toggle typewriter mode" aria-pressed={typewriter} onClick={() => setTypewriter((value) => !value)}>⌖ Typewriter</button>
        <button type="button" className={chatOpen ? 'toolbar-active' : undefined} title="Ask a question about this note" aria-pressed={chatOpen} onClick={() => setChatOpen((value) => !value)}>Chat</button>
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
          <option value="drawing">Drawing</option>
          <option value="handwrite">Handwritten note…</option>
          {allTemplates().map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          <option value="new">Make your own…</option>
        </select>
        <button type="button" title="Handwrite math with your cursor" aria-pressed={handwriting} onClick={() => setHandwriting((value) => !value)}>✎ Handwrite</button>
        <button type="button" className={focusMode ? 'toolbar-active' : undefined} title="Focus mode (Ctrl+Shift+F)" aria-pressed={focusMode} onClick={() => setFocusMode((on) => !on)}>{focusMode ? 'Exit focus' : 'Focus'}</button>
      </div>
      {inTable && (
        <div className="table-tools" role="toolbar" aria-label="Table">
          {([['+ Row', 'addRowAfter'], ['+ Column', 'addColumnAfter'], ['Delete row', 'deleteRow'], ['Delete column', 'deleteColumn'], ['Delete table', 'deleteTable']] as const).map(([label, command]) => (
            <button key={command} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus()[command]().run()}>{label}</button>
          ))}
        </div>
      )}
      {editor && <FindBar editor={editor} />}
      <div className="editor-wrap" ref={setWrap} {...dropHandlers(editor)}>
        <EditorContent editor={editor} className="editor" />
        {editor && <BlockHandle editor={editor} wrap={wrap} />}
        {editor && <AiMenu editor={editor} pages={() => pages.current.list()} />}
        <HoverCard wrap={wrap} pages={() => pages.current} />
      </div>
      {chatOpen && (
        <div className="note-chat" aria-label="Chat with note">
          <strong>Ask about this note</strong>
          {reply.busy && <p>Thinking…</p>}
          {reply.error && <p role="alert">{reply.error}</p>}
          {reply.text && <><div className="note-chat-reply">{renderMarkdown(reply.text)}</div><button type="button" onClick={insertReply}>Add to note</button></>}
          <div>
            <input aria-label="Question" value={chatText} onChange={(event) => setChatText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void askChat() }} placeholder="Ask a question…" />
            <button type="button" disabled={reply.busy} onClick={() => void askChat()}>Ask</button>
          </div>
        </div>
      )}
      {making && (
        <BlockMaker
          onClose={() => setMaking(false)}
          onDone={(template) => { setMaking(false); if (editor) insertCustomBlock(editor, template) }}
        />
      )}
      {math && <MathDialog key={math.pos} target={math} onSave={save} onCancel={cancel} />}
      {handwriting && (
        <HandwritingPad
          onClose={() => setHandwriting(false)}
          onInsert={(dataUrl) => {
            setHandwriting(false)
            editor?.chain().focus().insertContent({ type: 'image', attrs: { src: dataUrl, alt: 'Handwritten note' } }).run()
          }}
        />
      )}
    </>
  )
}
