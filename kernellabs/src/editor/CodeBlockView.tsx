import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { StreamLanguage } from '@codemirror/language'
import { cpp, csharp, java } from '@codemirror/legacy-modes/mode/clike'
import { go } from '@codemirror/legacy-modes/mode/go'
import { rust } from '@codemirror/legacy-modes/mode/rust'
import { tags } from '@lezer/highlight'
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import { useEffect, useRef } from 'react'
import { codeCompletions, detectCodeLanguage, findDelimiterIssues, normalizeCodeLanguage } from './codeTools'

const codeTheme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--side)', fontSize: '13px' },
  '.cm-content': { minHeight: '150px', padding: '12px 10px', fontFamily: 'ui-monospace, Consolas, monospace' },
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

function languageSupport(language: string, source = ''): Extension {
  const selected = language || detectCodeLanguage(source)
  const parser: Extension = (() => {
    switch (selected) {
      case 'javascript': return javascript()
      case 'typescript': return javascript({ typescript: true })
      case 'python': return python()
      case 'java': return StreamLanguage.define(java)
      case 'cpp': return StreamLanguage.define(cpp)
      case 'csharp': return StreamLanguage.define(csharp)
      case 'go': return StreamLanguage.define(go)
      case 'rust': return StreamLanguage.define(rust)
      default: return javascript()
    }
  })()
  const indentation = selected === 'go' ? '\t' : ' '.repeat(selected === 'python' || selected === 'rust' ? 4 : 2)
  return [parser, indentUnit.of(indentation)]
}

function completionSource(context: CompletionContext, language: string) {
  const before = context.matchBefore(/[\w#]*/);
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
  const code: string = node.textContent
  language.current = normalizeCodeLanguage(node.attrs.language) || detectCodeLanguage(code)
  const languages: string[] = extension.options.lowlight.listLanguages()

  useEffect(() => {
    if (!host.current) return
    const codeView = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code,
        extensions: [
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

  return (
    <NodeViewWrapper className="code-block">
      <select
        contentEditable={false}
        aria-label="Code language"
        value={node.attrs.language ?? ''}
        onChange={(event) => updateAttributes({ language: event.target.value || null })}
      >
        <option value="">auto</option>
        {['javascript', 'typescript', 'python', 'java', 'cpp', 'csharp', 'go', 'rust']
          .filter((item) => languages.includes(item))
          .map((item) => (
            <option key={item} value={item}>
              {item === 'cpp' ? 'C++' : item === 'csharp' ? 'C#' : item}
            </option>
          ))}
      </select>
      <div ref={host} className="code-editor" />
    </NodeViewWrapper>
  )
}
