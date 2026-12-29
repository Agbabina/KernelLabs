import type { JSONContent } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import type { Level } from '@tiptap/extension-heading'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import {
  Bold, Code, Heading1, Heading2, Heading3, Italic, List, ListOrdered, ListTodo, Maximize, MessageSquare, Quote, Strikethrough, Sigma, Type,
} from 'lucide-react'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AiMenu } from './AiMenu'
import { askAi, textToBlocks } from './aiText'
import { renderMarkdown } from '../pipelines/Markdown'
import { docText } from '../storage/text'
import { BlockHandle, dropHandlers } from './BlockHandle'
import { HoverCard } from './HoverCard'
import { createEmptyProblem } from './problemData'
import { PagesContext } from './pages'
import { createExtensions, type MathTarget } from './extensions'
import { MathDialog } from './MathDialog'
import type { CalloutType } from './Callout'

/** A new equation or template that the user has not filled in yet. */
const isUnfilled = (latex: string) => !latex || latex.includes('\\placeholder')

interface Props { pageId: string; content: JSONContent; onChange: (content: JSONContent) => void }

const callouts: [CalloutType, string][] = [
  ['example', 'Exercise callout'],
  ['tip', 'Hint callout'],
  ['definition', 'Definition callout'],
  ['theorem', 'Theorem callout'],
  ['proof', 'Proof callout'],
  ['note', 'Note callout'],
  ['warning', 'Warning callout'],
  ['question', 'Question callout'],
]

/** Mounted once per note (keyed by id), so undo history never crosses notes. */
export function Editor({ pageId, content, onChange }: Props) {
  const [math, setMath] = useState<MathTarget | null>(null)
  const [insertBlock, setInsertBlock] = useState('')
  const [focusMode, setFocusMode] = useState(false)
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null)
  const [typewriter, setTypewriter] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatText, setChatText] = useState('')
  const [reply, setReply] = useState<{ text?: string; error?: string; busy?: boolean }>({})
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

  // Live states for the toolbar and the status line.
  const live = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current) return null
      const text = current.getText()
      return {
        bold: current.isActive('bold'),
        italic: current.isActive('italic'),
        strike: current.isActive('strike'),
        heading: current.isActive('heading') ? Number(current.getAttributes('heading').level) || 0 : 0,
        bullet: current.isActive('bulletList'),
        ordered: current.isActive('orderedList'),
        tasks: current.isActive('taskList'),
        quote: current.isActive('blockquote'),
        code: current.isActive('codeBlock'),
        callout: current.isActive('callout'),
        words: text.split(/\s+/).filter(Boolean).length,
        characters: text.replace(/\s/g, '').length,
      }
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
      const top = editor.view.coordsAtPos(editor.state.selection.head).top
      editor.view.dom.closest('main')?.scrollBy({ top: top - window.innerHeight / 2 })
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
    } else if (value === 'code') {
      chain.setCodeBlock().run()
    } else if (value === 'equation') {
      // An empty display equation opens its editor straight away.
      chain.insertContent({ type: 'blockMath', attrs: { latex: '' } }).run()
    } else if (value === 'table') {
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    } else if (value === 'divider') {
      chain.setHorizontalRule().run()
    } else if (value) {
      chain.setCallout({ type: value as CalloutType }).run()
    }
    setInsertBlock('')
  }

  const run = (label: string, command: () => void) => ({
    type: 'button' as const,
    title: label,
    'aria-label': label,
    disabled: !editor,
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onClick: command,
  })
  const pressed = (on: boolean) => ({ 'aria-pressed': on, className: `tool ${on ? 'is-on' : ''}` })
  const tool = (label: string, on: boolean, command: () => void, Icon: typeof Bold, shortcut = '') => (
    <button {...run(`${label}${shortcut ? ` (${shortcut})` : ''}`, command)} {...pressed(on)}>
      <Icon size={16} aria-hidden="true" />
      <span className="tool-label">{label}</span>
    </button>
  )

  return (
    <>
      <div className="format-toolbar" role="toolbar" aria-label="Text formatting">
        <div className="toolbar-group" role="group" aria-label="Marks">
          {tool('Bold', live?.bold ?? false, () => editor?.chain().focus().toggleBold().run(), Bold, 'Ctrl+B')}
          {tool('Italic', live?.italic ?? false, () => editor?.chain().focus().toggleItalic().run(), Italic, 'Ctrl+I')}
          {tool('Strikethrough', live?.strike ?? false, () => editor?.chain().focus().toggleStrike().run(), Strikethrough, 'Ctrl+Shift+S')}
        </div>
        <span className="toolbar-divider" aria-hidden="true" />
        <div className="toolbar-group" role="group" aria-label="Headings">
          {[1, 2, 3].map((level) => (
            <button key={level} {...run(`Heading ${level} (Ctrl+Alt+${level})`, () => editor?.chain().focus().toggleHeading({ level: level as Level }).run())} {...pressed(live?.heading === level)}>
              {level === 1 ? <Heading1 size={16} aria-hidden="true" /> : level === 2 ? <Heading2 size={16} aria-hidden="true" /> : <Heading3 size={16} aria-hidden="true" />}
              <span className="tool-label">H{level}</span>
            </button>
          ))}
        </div>
        <span className="toolbar-divider" aria-hidden="true" />
        <div className="toolbar-group" role="group" aria-label="Lists">
          {tool('Bullet list', live?.bullet ?? false, () => editor?.chain().focus().toggleBulletList().run(), List, 'Ctrl+Shift+8')}
          {tool('Numbered list', live?.ordered ?? false, () => editor?.chain().focus().toggleOrderedList().run(), ListOrdered, 'Ctrl+Shift+7')}
          {tool('To-do list', live?.tasks ?? false, () => editor?.chain().focus().toggleTaskList().run(), ListTodo, 'Ctrl+Shift+9')}
          {tool('Quote', live?.quote ?? false, () => editor?.chain().focus().toggleBlockquote().run(), Quote, 'Ctrl+Shift+B')}
        </div>
        <span className="toolbar-divider" aria-hidden="true" />
        <div className="toolbar-group" role="group" aria-label="Blocks">
          {tool('Code block', live?.code ?? false, () => editor?.chain().focus().toggleCodeBlock().run(), Code, 'Ctrl+Alt+C')}
          <button {...run('Display equation', () => addBlock('equation'))} className="tool"><Sigma size={16} aria-hidden="true" /><span className="tool-label">Equation</span></button>
          <select
            aria-label="Insert block"
            title="Insert a problem, callout or table"
            value={insertBlock}
            disabled={!editor}
            onMouseDown={(event) => event.stopPropagation()}
            onChange={(event) => addBlock(event.target.value)}
          >
            <option value="">Insert block…</option>
            <optgroup label="Study">
              <option value="problem">Problem</option>
              {callouts.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </optgroup>
            <optgroup label="Layout">
              <option value="table">Table</option>
              <option value="divider">Divider</option>
            </optgroup>
          </select>
        </div>
        <span className="toolbar-divider" aria-hidden="true" />
        <div className="toolbar-group" role="group" aria-label="Modes">
          <button type="button" className={`tool ${typewriter ? 'is-on' : ''}`} aria-pressed={typewriter} onClick={() => setTypewriter((value) => !value)} title="Typewriter keeps the current line mid-screen">
            <Type size={16} aria-hidden="true" /><span className="tool-label">Typewriter</span>
          </button>
          <button type="button" className={`tool ${chatOpen ? 'is-on' : ''}`} aria-pressed={chatOpen} onClick={() => setChatOpen((value) => !value)} title="Ask about this note">
            <MessageSquare size={16} aria-hidden="true" /><span className="tool-label">Chat</span>
          </button>
          <button type="button" className={`tool ${focusMode ? 'is-on' : ''}`} title="Focus mode (Ctrl+Shift+F)" aria-pressed={focusMode} onClick={() => setFocusMode((on) => !on)}>
            <Maximize size={16} aria-hidden="true" /><span className="tool-label">{focusMode ? 'Exit focus' : 'Focus'}</span>
          </button>
        </div>
      </div>
      <div className="editor-wrap" ref={setWrap} {...dropHandlers(editor)}>
        <EditorContent editor={editor} className="editor" />
        {editor && <BlockHandle editor={editor} wrap={wrap} />}
        {editor && <AiMenu editor={editor} pages={() => pages.current.list()} />}
        <HoverCard wrap={wrap} pages={() => pages.current} />
      </div>
      {live && (
        <footer className="editor-status" aria-label="Document statistics">
          <span>{live.words} {live.words === 1 ? 'word' : 'words'} · {live.characters.toLocaleString()} characters</span>
          <span className="status-hints"><kbd>Esc</kbd> select block · <kbd>/</kbd> commands · <kbd>[[</kbd> link page</span>
        </footer>
      )}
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
      {math && <MathDialog key={math.pos} target={math} onSave={save} onCancel={cancel} />}
    </>
  )
}
