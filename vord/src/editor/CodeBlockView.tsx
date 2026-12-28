import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, StreamLanguage, bracketMatching, indentOnInput, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { cpp, csharp, java } from '@codemirror/legacy-modes/mode/clike'
import { tags } from '@lezer/highlight'
import type { NodeViewRendererProps } from '@tiptap/core'
import type { Node as ProsemirrorNode } from '@tiptap/pm/model'
import { Selection, TextSelection } from '@tiptap/pm/state'
import { codeCompletions, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'

const codeTheme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--side)', fontSize: '13px' },
  '.cm-content': { minHeight: '150px', padding: '12px 10px', fontFamily: 'var(--code-font)' },
  '.cm-gutters': { color: 'var(--muted)', backgroundColor: 'var(--side)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '&.cm-focused': { outline: 'none' },
})

const codeHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--code-keyword)' },
  { tag: tags.string, color: 'var(--code-string)' },
  { tag: tags.number, color: 'var(--code-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: tags.function(tags.variableName), color: 'var(--accent)' },
  { tag: tags.typeName, color: 'var(--code-type)' },
])

function languageSupport(language: string): Extension {
  switch (language) {
    case 'javascript': return javascript()
    case 'typescript': return javascript({ typescript: true })
    case 'python': return python()
    case 'java': return StreamLanguage.define(java)
    case 'cpp': return StreamLanguage.define(cpp)
    case 'csharp': return StreamLanguage.define(csharp)
    default: return []
  }
}

function completionSource(context: CompletionContext, language: string) {
  const before = context.matchBefore(/[\w#]*/)
  if (!before || (!before.text && !context.explicit)) return null
  return {
    from: before.from,
    options: codeCompletions(language).map((label) => ({ label, type: 'keyword' })),
    validFor: /^[\w#]*$/,
  }
}

function diagnostics(view: EditorView, language: string): Diagnostic[] {
  const source = view.state.doc.toString()
  const found = findDelimiterIssues(source, language).map((issue) => ({
    ...issue,
    severity: 'error' as const,
    source: 'Syntax',
  }))

  if (language === 'javascript' || language === 'typescript' || language === 'python') {
    syntaxTree(view.state).iterate({
      enter(node) {
        if (node.type.isError) {
          found.push({
            from: node.from,
            to: Math.max(node.from + 1, node.to),
            severity: 'error',
            source: 'Syntax',
            message: 'Unexpected or incomplete syntax',
          })
        }
      },
    })
  }

  const unique = new Map(found.map((issue) => [`${issue.from}:${issue.to}:${issue.message}`, issue]))
  return [...unique.values()]
}

/**
 * A vanilla ProseMirror node view. CodeMirror owns the whole block:
 * there is no contentDOM, so ProseMirror never renders a second,
 * competing copy of the code and never races CodeMirror for the caret.
 * ProseMirror stores the text; this view keeps both directions in sync.
 */
class CodeMirrorBlockView {
  dom: HTMLElement
  /** No contentDOM on purpose: the block is opaque to ProseMirror. */
  host: HTMLElement
  private select: HTMLSelectElement
  private cm: EditorView
  private languageSlot = new Compartment()
  private language: string

  constructor(
    private props: NodeViewRendererProps,
    private languages: () => string[],
  ) {
    const { node } = props
    this.dom = document.createElement('div')
    this.dom.className = 'code-block'
    this.host = document.createElement('div')
    this.host.className = 'code-editor'
    this.language = normalizeCodeLanguage(node.attrs.language)

    this.select = document.createElement('select')
    this.select.setAttribute('aria-label', 'Code language')
    this.select.setAttribute('contenteditable', 'false')
    const options: [string, string][] = [['', 'auto']]
    for (const language of [...this.languages()].sort()) {
      options.push([language, language === 'cpp' ? 'C++' : language === 'csharp' ? 'C#' : language])
    }
    for (const [value, label] of options) {
      const option = document.createElement('option')
      option.value = value
      option.textContent = label
      this.select.append(option)
    }
    this.select.value = node.attrs.language ?? ''
    this.select.addEventListener('change', () => {
      this.updateNodeAttributes({ language: this.select.value || null })
    })

    this.cm = new EditorView({
      parent: this.host,
      state: EditorState.create({
        doc: node.textContent,
        extensions: [
          lineNumbers(),
          drawSelection(),
          highlightActiveLine(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          syntaxHighlighting(codeHighlight, { fallback: true }),
          this.languageSlot.of(languageSupport(this.language)),
          autocompletion({ override: [(context) => completionSource(context, this.language)] }),
          linter((currentView) => diagnostics(currentView, this.language), { delay: 250 }),
          lintGutter(),
          codeTheme,
          keymap.of(this.keymap()),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            this.pushToDocument()
          }),
        ],
      }),
    })

    this.dom.append(this.select, this.host)
    // A handle for tests and debugging.
    ;(this.dom as HTMLDivElement & { cm?: EditorView }).cm = this.cm
    this.dom.addEventListener('mousedown', this.onMouseDown, true)
  }

  /** Keep ProseMirror's own mousedown handler away, so the click gives CodeMirror the caret. */
  private onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || this.cm.hasFocus) return
    event.preventDefault()
    event.stopPropagation()
    this.cm.focus()
    const pos = this.cm.posAtCoords({ x: event.clientX, y: event.clientY })
    if (pos != null) this.cm.dispatch({ selection: { anchor: pos } })
  }

  /** Move the ProseMirror selection out of the block (called from key bindings). */
  private exitTo(direction: -1 | 1) {
    const { view, getPos } = this.props
    const position = getPos()
    if (typeof position !== 'number') return false
    const { state } = view
    const target = direction < 0
      ? Selection.near(state.doc.resolve(Math.max(0, position - 1)), -1)
      : Selection.near(state.doc.resolve(Math.min(state.doc.content.size, position + 1)), 1)
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, target.from)))
    view.focus()
    return true
  }

  private keymap() {
    return [
      ...completionKeymap,
      ...closeBracketsKeymap,
      indentWithTab,
      ...historyKeymap,
      ...defaultKeymap,
      {
        key: 'ArrowUp',
        run: (view: EditorView) => {
          const { head } = view.state.selection.main
          if (head <= view.state.doc.line(1).to) return this.exitTo(-1)
          return false
        },
      },
      {
        key: 'ArrowDown',
        run: (view: EditorView) => {
          const { head } = view.state.selection.main
          const lastLine = view.state.doc.line(view.state.doc.lines)
          if (head >= lastLine.from) return this.exitTo(1)
          return false
        },
      },
      {
        key: 'Escape',
        run: () => this.exitTo(1),
      },
      {
        key: 'Backspace',
        run: (view: EditorView) => {
          // An empty block deletes itself instead of trapping the cursor.
          if (view.state.doc.length === 0 && view.state.selection.main.empty) {
            this.deleteSelf()
            return true
          }
          return false
        },
      },
    ]
  }

  /** CodeMirror changed: replace the node's text in the ProseMirror document. */
  private pushToDocument() {
    const { editor, getPos } = this.props
    const position = getPos()
    if (typeof position !== 'number') return
    const node = editor.state.doc.nodeAt(position)
    if (!node) return
    const start = position + 1
    const tr = editor.state.tr.insertText(
      this.cm.state.doc.toString(),
      start,
      start + node.content.size,
    )
    editor.view.dispatch(tr)
  }

  /** Update this node's attributes (language) in the document. */
  private updateNodeAttributes(attributes: Record<string, unknown>) {
    const { editor, getPos } = this.props
    const position = getPos()
    if (typeof position !== 'number') return
    editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...this.props.node.attrs, ...attributes }))
  }

  private deleteSelf() {
    const { editor, getPos } = this.props
    const position = getPos()
    if (typeof position !== 'number') return
    editor.view.dispatch(editor.state.tr.delete(position, position + this.props.node.nodeSize))
  }

  /** The document changed elsewhere: mirror it into CodeMirror (never while the user is typing here). */
  update(node: ProsemirrorNode) {
    if (node.type !== this.props.node.type) return false
    this.props.node = node

    const text = node.textContent
    if (text !== this.cm.state.doc.toString() && !this.cm.hasFocus) {
      this.cm.dispatch({ changes: { from: 0, to: this.cm.state.doc.length, insert: text } })
    }

    if (normalizeCodeLanguage(node.attrs.language) !== this.language) {
      this.language = normalizeCodeLanguage(node.attrs.language)
      this.cm.dispatch({ effects: this.languageSlot.reconfigure(languageSupport(this.language)) })
      this.select.value = node.attrs.language ?? ''
    }
    return true
  }

  selectNode() {
    this.dom.dataset.selected = 'true'
  }

  deselectNode() {
    delete this.dom.dataset.selected
  }

  stopEvent(event: Event) {
    // Everything inside this block belongs to CodeMirror (or the language picker).
    return event.target instanceof Node && this.dom.contains(event.target)
  }

  ignoreMutation() {
    return true
  }

  destroy() {
    this.dom.removeEventListener('mousedown', this.onMouseDown, true)
    this.cm.destroy()
  }
}

/**
 * Node view factory for the code block.
 * @param languages Supplies the languages offered in the picker.
 */
export function codeBlockNodeView(languages: () => string[]) {
  return (props: NodeViewRendererProps) => new CodeMirrorBlockView(props, languages)
}
