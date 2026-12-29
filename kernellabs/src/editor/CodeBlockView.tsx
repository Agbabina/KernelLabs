import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, StreamLanguage, syntaxHighlighting, syntaxTree, type StreamParser } from '@codemirror/language'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { cpp, csharp, java, kotlin } from '@codemirror/legacy-modes/mode/clike'
import { go } from '@codemirror/legacy-modes/mode/go'
import { haskell } from '@codemirror/legacy-modes/mode/haskell'
import { json } from '@codemirror/legacy-modes/mode/javascript'
import { julia } from '@codemirror/legacy-modes/mode/julia'
import { lua } from '@codemirror/legacy-modes/mode/lua'
import { octave } from '@codemirror/legacy-modes/mode/octave'
import { r } from '@codemirror/legacy-modes/mode/r'
import { ruby } from '@codemirror/legacy-modes/mode/ruby'
import { rust } from '@codemirror/legacy-modes/mode/rust'
import { shell } from '@codemirror/legacy-modes/mode/shell'
import { sql } from '@codemirror/legacy-modes/mode/sql'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { swift } from '@codemirror/legacy-modes/mode/swift'
import { xml } from '@codemirror/legacy-modes/mode/xml'
import { css } from '@codemirror/legacy-modes/mode/css'
import { yaml } from '@codemirror/legacy-modes/mode/yaml'
import { tags } from '@lezer/highlight'
import { Check, Copy } from 'lucide-react'
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import { useEffect, useRef, useState } from 'react'
import { CODE_LANGUAGES, codeCompletions, detectCodeLanguage, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'

const codeTheme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--side)', fontSize: '13.5px', fontFamily: 'var(--code-font)' },
  '.cm-content': { minHeight: '150px', padding: '12px 10px' },
  '.cm-gutters': { color: 'var(--muted)', backgroundColor: 'var(--side)', border: 'none', borderRadius: '8px 0 0 8px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--code-selection)' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--code-bracket)', outline: 'none', textDecoration: 'underline' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '26px', padding: '0 8px 0 12px' },
})

/** Colours come from the `--code-*` tokens in styles.css, so they follow the theme. */
const codeHighlight = HighlightStyle.define([
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--code-comment)', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.modifier, tags.self, tags.definitionKeyword], color: 'var(--code-keyword)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: tags.regexp, color: 'var(--code-regexp)' },
  { tag: [tags.number, tags.integer, tags.float], color: 'var(--code-number)' },
  { tag: [tags.bool, tags.null, tags.atom, tags.constant(tags.variableName)], color: 'var(--code-atom)' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: 'var(--code-type)' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName), tags.macroName], color: 'var(--code-function)' },
  { tag: [tags.propertyName, tags.attributeName, tags.attributeValue], color: 'var(--code-property)' },
  { tag: [tags.operator, tags.punctuation], color: 'var(--code-operator)' },
  { tag: [tags.meta, tags.annotation, tags.labelName, tags.processingInstruction], color: 'var(--code-meta)' },
  { tag: [tags.variableName, tags.definition(tags.propertyName)], color: 'var(--code-variable)' },
  { tag: [tags.heading, tags.strong], color: 'var(--code-type)', fontWeight: '700' },
  { tag: [tags.emphasis, tags.link], color: 'var(--code-function)', fontStyle: 'italic' },
  { tag: tags.contentSeparator, color: 'var(--code-meta)' },
  { tag: tags.invalid, color: 'var(--code-invalid)', textDecoration: 'underline wavy' },
])

const legacy = (parser: StreamParser<unknown>) => StreamLanguage.define(parser)

function parserFor(language: string): Extension {
  switch (language) {
    case 'javascript': return javascript()
    case 'typescript': return javascript({ typescript: true })
    case 'python': return python()
    case 'java': return legacy(java)
    case 'cpp': return legacy(cpp)
    case 'csharp': return legacy(csharp)
    case 'kotlin': return legacy(kotlin)
    case 'go': return legacy(go)
    case 'rust': return legacy(rust)
    case 'r': return legacy(r)
    case 'ruby': return legacy(ruby)
    case 'swift': return legacy(swift)
    case 'sql': return legacy(sql({}))
    case 'shell': return legacy(shell)
    case 'html': return legacy(xml)
    case 'css': return legacy(css)
    case 'json': return legacy(json)
    case 'yaml': return legacy(yaml)
    case 'lua': return legacy(lua)
    case 'haskell': return legacy(haskell)
    case 'julia': return legacy(julia)
    case 'latex': return legacy(stex)
    case 'matlab': return legacy(octave)
    default: return javascript()
  }
}

const TABS = new Set(['go', 'yaml'])
const FOUR = new Set(['python', 'rust'])
const indentation = (language: string) => TABS.has(language) ? '\t' : ' '.repeat(FOUR.has(language) ? 4 : 2)

function languageSupport(language: string, source = ''): Extension {
  const selected = language || detectCodeLanguage(source)
  return [parserFor(selected), indentUnit.of(indentation(selected))]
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

export function CodeBlockView({ node, updateAttributes, extension, editor, getPos }: NodeViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const language = useRef(normalizeCodeLanguage(node.attrs.language))
  const languageSlot = useRef(new Compartment())
  const [copied, setCopied] = useState(false)
  const code: string = node.textContent
  language.current = normalizeCodeLanguage(node.attrs.language) || detectCodeLanguage(code)

  useEffect(() => {
    if (!host.current) return
    const codeView = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code,
        extensions: [
          // No spell-check squiggles or auto-capitalisation inside code.
          EditorView.contentAttributes.of({ spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
          lineNumbers(),
          drawSelection(),
          highlightActiveLine(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          syntaxHighlighting(codeHighlight, { fallback: true }),
          languageSlot.current.of(languageSupport(language.current, code)),
          autocompletion({ override: [(context) => completionSource(context, language.current)] }),
          linter((currentView) => diagnostics(currentView, language.current), { delay: 250 }),
          lintGutter(),
          codeTheme,
          keymap.of([...completionKeymap, ...closeBracketsKeymap, indentWithTab, ...historyKeymap, ...defaultKeymap]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged && !update.selectionSet) return
            const position = getPos()
            if (typeof position !== 'number') return
            const codeNode = editor.state.doc.nodeAt(position)
            if (!codeNode) return
            const start = position + 1

            if (update.docChanged) {
              const transaction = editor.state.tr.insertText(
                update.state.doc.toString(),
                start,
                start + codeNode.content.size,
              )
              const cursor = start + update.state.selection.main.head
              transaction.setSelection(TextSelection.create(transaction.doc, Math.min(cursor, transaction.doc.content.size)))
              editor.view.dispatch(transaction)
              return
            }

            const { anchor, head } = update.state.selection.main
            const from = start + anchor
            const to = start + head
            const current = editor.state.selection
            if (current.anchor !== from || current.head !== to) {
              editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)))
            }
          }),
        ],
      }),
    })
    view.current = codeView

    const syncSelection = () => {
      const position = getPos()
      if (typeof position !== 'number') return
      const codeNode = editor.state.doc.nodeAt(position)
      if (!codeNode) return
      const start = position + 1
      const selection = editor.state.selection
      if (selection.from < start || selection.to > start + codeNode.content.size) {
        if (codeView.hasFocus) codeView.contentDOM.blur()
        return
      }
      const anchor = Math.max(0, Math.min(selection.anchor - start, codeView.state.doc.length))
      const head = Math.max(0, Math.min(selection.head - start, codeView.state.doc.length))
      const current = codeView.state.selection.main
      if (current.anchor !== anchor || current.head !== head) codeView.dispatch({ selection: { anchor, head } })
    }

    editor.on('selectionUpdate', syncSelection)
    return () => {
      editor.off('selectionUpdate', syncSelection)
      codeView.destroy()
      view.current = null
    }
  }, [])

  useEffect(() => {
    const codeView = view.current
    if (!codeView || codeView.state.doc.toString() === code) return
    codeView.dispatch({
      changes: { from: 0, to: codeView.state.doc.length, insert: code },
    })
  }, [code])

  useEffect(() => {
    view.current?.dispatch({
      effects: languageSlot.current.reconfigure(languageSupport(language.current, code)),
    })
  }, [node.attrs.language, code])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // Clipboard access can be refused; the code stays selectable.
    }
  }

  return (
    <NodeViewWrapper className="code-block">
      <div className="code-toolbar" contentEditable={false}>
        <select
          aria-label="Code language"
          value={node.attrs.language ?? ''}
          onChange={(event) => updateAttributes({ language: event.target.value || null })}
        >
          <option value="">auto</option>
          {CODE_LANGUAGES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <button type="button" className="code-copy" onClick={() => void copy()} title="Copy code" aria-label="Copy code">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span className="code-copy-label">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div ref={host} className="code-editor" />
    </NodeViewWrapper>
  )
}
