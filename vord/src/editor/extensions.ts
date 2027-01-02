import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Extension } from '@tiptap/core'
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics'
import { TableKit } from '@tiptap/extension-table'
import TaskList from '@tiptap/extension-task-list'
import { Placeholder } from '@tiptap/extensions'
import Image from '@tiptap/extension-image'
import StarterKit from '@tiptap/starter-kit'
import haskell from 'highlight.js/lib/languages/haskell'
import julia from 'highlight.js/lib/languages/julia'
import latex from 'highlight.js/lib/languages/latex'
import matlab from 'highlight.js/lib/languages/matlab'
import 'highlight.js/styles/github-dark.css'
import './blocks.css'
import { common, createLowlight } from 'lowlight'
import { codeBlockNodeView } from './CodeBlockView'
import { ExcalidrawBlock } from './ExcalidrawBlock'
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

// Ctrl/Cmd+E toggles inline code, like every other writing app.
const InlineCodeShortcut = Extension.create({
  name: 'inlineCodeShortcut',
  addKeyboardShortcuts() {
    return {
      'Mod-e': () => this.editor.commands.toggleCode(),
    }
  },
})

const CustomCodeBlock = CodeBlockLowlight.extend({
  // The CodeMirror node view owns the editing, so ProseMirror must not render
  // a second, competing copy of the code into its own content DOM.
  atom: true,
  // A vanilla node view (no contentDOM): CodeMirror fully owns the block.
  addNodeView: () => codeBlockNodeView(() => lowlight.listLanguages()),
}).configure({
  lowlight,
})

export interface MathTarget { type: 'inlineMath' | 'blockMath'; pos: number; latex: string }

import Highlight from '@tiptap/extension-highlight'
import { Find } from './Find'
import { MarkdownPaste } from './MarkdownPaste'

export const createExtensions = (
  editMath: (target: MathTarget) => void,
  pages: () => PagesApi,
  pageId: string,
  placeholder?: string,
) => [
  Find,
  MarkdownPaste,
  Highlight.extend({ addKeyboardShortcuts() { return { 'Mod-Shift-m': () => this.editor.commands.toggleHighlight() } } }),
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
  ExcalidrawBlock,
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
  InlineCodeShortcut,
]
