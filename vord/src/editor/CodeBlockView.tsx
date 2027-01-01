import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { Annotation, Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import type { NodeViewRendererProps } from '@tiptap/core'
import type { Node as ProsemirrorNode } from '@tiptap/pm/model'
import { Selection, TextSelection } from '@tiptap/pm/state'
import { codeCompletions, detectCodeLanguage, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'
import { cleanCode, runCode, RUNNABLE } from './runCode'
import { findLanguage, LANGUAGE_OPTIONS } from './languages'

/** Marks changes copied in from the note, so they are not written straight back. */
const fromNote = Annotation.define<boolean>()
const RECENT_KEY = 'vord.recentCodeLanguages'
function recentLanguages(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}
function rememberLanguage(id: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recentLanguages().filter((other) => other !== id)].slice(0, 3)))
  } catch {
    // Storage can be unavailable; the selector still works.
  }
}

const codeTheme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--side)', fontSize: '13px' },
  '.cm-content': { padding: '8px 10px', fontFamily: 'var(--code-font)' },
  '.cm-gutters': { color: 'var(--muted)', backgroundColor: 'var(--side)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '&.cm-focused': { outline: 'none' },
})

const codeHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp, tags.attributeValue], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom, tags.attributeName], color: 'var(--code-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.definition(tags.variableName), tags.labelName, tags.heading], color: 'var(--accent)' },
  { tag: [tags.typeName, tags.className, tags.namespace, tags.standard(tags.name)], color: 'var(--code-type)' },
  { tag: [tags.tagName, tags.propertyName, tags.special(tags.variableName), tags.deleted], color: 'var(--code-name)' },
  { tag: tags.inserted, color: 'var(--code-string)' },
  { tag: [tags.meta, tags.operator], color: 'var(--code-meta)' },
  { tag: tags.link, textDecoration: 'underline' },
  { tag: tags.strong, fontWeight: 'bold' },
  { tag: tags.emphasis, fontStyle: 'italic' },
])

const LINTED = ['javascript', 'typescript', 'python', 'java', 'cpp', 'csharp']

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
  if (!LINTED.includes(language)) return []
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
    for (const { id, label } of LANGUAGE_OPTIONS) options.push([id, label])
    const recent = recentLanguages()
    options.splice(1, 0, ...recent.flatMap((id) => options.filter(([value]) => value === id).map(([value, label]): [string, string] => [value, `★ ${label}`])))
    for (const [value, label] of options) {
      const option = document.createElement('option')
      option.value = value
      option.textContent = label
      this.select.append(option)
    }
    this.select.value = normalizeCodeLanguage(node.attrs.language)
    this.select.addEventListener('change', () => {
      if (this.select.value) rememberLanguage(this.select.value)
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
          this.languageSlot.of([]),
          EditorState.languageData.of(() => [{ autocomplete: (context: CompletionContext) => completionSource(context, this.language) }]),
          autocompletion(),
          linter((currentView) => diagnostics(currentView, this.language), { delay: 250 }),
          lintGutter(),
          codeTheme,
          keymap.of(this.keymap()),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged || update.transactions.some((tr) => tr.annotation(fromNote))) return
            this.pushToDocument()
          }),
        ],
      }),
    })

    this.applyLanguage()
    const bar = document.createElement('div')
    bar.className = 'code-actions'
    bar.contentEditable = 'false'
    const output = document.createElement('pre')
    output.className = 'code-output'
    output.contentEditable = 'false'
    output.hidden = true
    output.title = 'Click to close'
    output.addEventListener('click', () => { output.hidden = true })
    const button = (label: string, title: string, onClick: () => void) => {
      const element = document.createElement('button')
      element.type = 'button'
      element.textContent = label
      element.title = title
      element.addEventListener('click', onClick)
      bar.append(element)
      return element
    }
    const run = button('Run', 'Run JavaScript, TypeScript, Python or C# (C# is sent to wandbox.org)', () => {
      output.hidden = false
      if (!RUNNABLE.has(this.language)) {
        output.textContent = 'Run works with JavaScript, TypeScript, Python and C#.'
        return
      }
      run.disabled = true
      output.textContent = 'Running…'
      void runCode(this.language, this.cm.state.doc.toString()).then((text) => {
        output.textContent = text
        run.disabled = false
      })
    })
    button('Clean', 'Tidy spacing and indentation', () => {
      this.cm.dispatch({ changes: { from: 0, to: this.cm.state.doc.length, insert: cleanCode(this.cm.state.doc.toString()) } })
    })
    bar.append(this.select)
    this.dom.append(bar, this.host, output)

    // A new, empty block starts in the language used last.
    if (recent[0] && !node.textContent && !node.attrs.language) {
      queueMicrotask(() => this.updateNodeAttributes({ language: recent[0] }))
    }
    // A handle for tests and debugging.
    ;(this.dom as HTMLDivElement & { cm?: EditorView }).cm = this.cm
    this.dom.addEventListener('mousedown', this.onMouseDown, true)

    // A block that was just typed holds the cursor: carry on typing inside it.
    const { editor, getPos } = props
    const position = getPos()
    const cursor = editor.state.selection.from
    if (typeof position === 'number' && props.view.hasFocus() && cursor > position && cursor < position + node.nodeSize) {
      requestAnimationFrame(() => this.cm.focus())
    }
  }

  private loaded = ''

  /** Load the chosen (or guessed) language only when it is first needed. */
  private applyLanguage() {
    this.language = normalizeCodeLanguage(this.props.node.attrs.language)
      || detectCodeLanguage(this.cm?.state.doc.toString() ?? this.props.node.textContent)
    const wanted = this.language
    if (!this.cm || wanted === this.loaded) return
    this.loaded = wanted
    const apply = (support: Extension) => {
      queueMicrotask(() => {
        if (this.loaded === wanted) this.cm.dispatch({ effects: this.languageSlot.reconfigure(support) })
      })
    }
    const description = findLanguage(wanted)
    if (description?.support) apply(description.support)
    else {
      apply([])
      void description?.load().then(apply, () => { this.loaded = '' })
    }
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
      this.cm.dispatch({ changes: { from: 0, to: this.cm.state.doc.length, insert: text }, annotations: fromNote.of(true) })
    }

    this.applyLanguage()
    this.select.value = normalizeCodeLanguage(node.attrs.language)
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
