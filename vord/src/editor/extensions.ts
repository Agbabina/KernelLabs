import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics'
import { TableKit } from '@tiptap/extension-table'
import TaskList from '@tiptap/extension-task-list'
import { Placeholder } from '@tiptap/extensions'
import Image from '@tiptap/extension-image'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import haskell from 'highlight.js/lib/languages/haskell'
import julia from 'highlight.js/lib/languages/julia'
import latex from 'highlight.js/lib/languages/latex'
import matlab from 'highlight.js/lib/languages/matlab'
import 'highlight.js/styles/github-dark.css'
import { common, createLowlight } from 'lowlight'
import { CodeBlockView } from './CodeBlockView'
import { MathShortcuts } from './MathShortcuts'
import { PageLink } from './PageLink'
import { ProblemBlock } from './Problem'
import type { PagesApi } from './pages'
import { SlashMenu } from './SlashMenu'
import { Callout } from './Callout'
import { PipelineResultBlock } from '../pipelines/PipelineResult'
import { createTaskItem } from './TaskItem'
import { BlockSelection } from './blocks'
import { CustomBlock } from '../blocks/CustomBlock'
import { CurrentBlock, Hashtags } from './tags'
import { ToggleHeading } from './ToggleHeading'

const lowlight = createLowlight(common)
lowlight.register({ haskell, julia, latex, matlab })

const BRACKET_PAIRS: Record<string, string> = {
  '{': '}',
  '(': ')',
  '[': ']',
  '"': '"',
  "'": "'",
  '`': '`',
}

const CustomCodeBlock = CodeBlockLowlight.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockView, {
    stopEvent: ({ event }) => event.target instanceof Element && event.target.closest('.cm-editor') !== null,
  }),

  addProseMirrorPlugins() {
    const tabSize = this.options.tabSize ?? 2

    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        key: new PluginKey('codeBlockAutoComplete'),
        props: {
          // 1. Auto-close brackets and quotes
          handleTextInput(view, from, to, text) {
            const { state } = view
            const { $from } = state.selection
            if ($from.parent.type.name !== 'codeBlock') return false

            const closing = BRACKET_PAIRS[text]
            const nextChar = state.doc.textBetween(to, Math.min(to + 1, state.doc.content.size))

            // Skip over closing char if user types it manually right before an existing one
            if (Object.values(BRACKET_PAIRS).includes(text) && nextChar === text && from === to) {
              view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, to + 1)))
              return true
            }

            if (!closing) return false

            // Wrap selected text if highlighted, or insert pair and center cursor
            const selectedText = state.doc.textBetween(from, to)
            const tr = state.tr.insertText(`${text}${selectedText}${closing}`, from, to)
            tr.setSelection(TextSelection.create(tr.doc, from + 1 + selectedText.length))
            view.dispatch(tr)
            return true
          },

          // 2. Auto-indent on Enter & delete empty pairs on Backspace
          handleKeyDown(view, event) {
            const { state } = view
            const { $from, empty } = state.selection
            if ($from.parent.type.name !== 'codeBlock' || !empty) return false

            const pos = $from.pos
            const textBefore = $from.parent.textBetween(0, $from.parentOffset)
            const currentLine = textBefore.split('\n').pop() ?? ''
            const currentIndent = currentLine.match(/^\s*/)?.[0] ?? ''
            const charBefore = state.doc.textBetween(Math.max(0, pos - 1), pos)
            const charAfter = state.doc.textBetween(pos, Math.min(state.doc.content.size, pos + 1))

            // Delete both characters if Backspace is pressed inside an empty pair like {}
            if (event.key === 'Backspace' && BRACKET_PAIRS[charBefore] === charAfter) {
              view.dispatch(state.tr.delete(pos - 1, pos + 1))
              return true
            }

            if (event.key === 'Enter') {
              const tab = ' '.repeat(tabSize)

              // Pressing Enter inside {} splits onto 3 lines with cursor indented in the middle
              if (BRACKET_PAIRS[charBefore] === charAfter) {
                const insert = `\n${currentIndent}${tab}\n${currentIndent}`
                const tr = state.tr.insertText(insert, pos, pos)
                tr.setSelection(TextSelection.create(tr.doc, pos + 1 + currentIndent.length + tab.length))
                view.dispatch(tr)
                return true
              }

              // Increase indent if line ends with {, (, or [, otherwise preserve current indent
              const extraIndent = /[{(\[]\s*$/.test(currentLine) ? tab : ''
              const tr = state.tr.insertText(`\n${currentIndent}${extraIndent}`, pos, pos)
              view.dispatch(tr)
              return true
            }

            return false
          },
        },
      }),
    ]
  },
}).configure({
  lowlight,
  enableTabIndentation: true,
  tabSize: 2,
})

export interface MathTarget { type: 'inlineMath' | 'blockMath'; pos: number; latex: string }

export const createExtensions = (
  editMath: (target: MathTarget) => void,
  pages: () => PagesApi,
  pageId: string,
  placeholder?: string,
) => [
    Callout,
    ProblemBlock,
    CustomBlock,
    PipelineResultBlock,
  PageLink.configure({ pages }),
  StarterKit.configure({ codeBlock: false, heading: false }),
  ToggleHeading,
  BlockSelection,
  Hashtags,
  CurrentBlock,
  TaskList,
  createTaskItem(pages, pageId),
  CustomCodeBlock,
  Image.configure({ inline: false, allowBase64: true }),
  InlineMath.configure({
    katexOptions: { throwOnError: false },
    onClick: (node, pos) => editMath({ type: 'inlineMath', pos, latex: node.attrs.latex }),
  }),
  BlockMath.configure({
    katexOptions: { throwOnError: false, displayMode: true },
    onClick: (node, pos) => editMath({ type: 'blockMath', pos, latex: node.attrs.latex }),
  }),
  TableKit.configure({ table: { resizable: true } }),
  Placeholder.configure({ placeholder: placeholder ?? "Press ↓ for commands, '[[' to link a page" }),
  MathShortcuts,
  SlashMenu,
  // Excalidraw: add your drawing node extension here.
]
