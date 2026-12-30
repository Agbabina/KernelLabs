import type { Editor, Range } from '@tiptap/core'
import { insertCustomBlock } from '../blocks/insert'
import { allTemplates } from '../blocks/templates'
import { createEmptyProblem } from './problemData'

export interface SlashCommand {
  title: string
  keywords: string
  run: (editor: Editor, range: Range) => void
}

const at = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range)

// Each \placeholder{} is a box to fill in; Tab moves to the next one.
const box = '\\placeholder{}'
const grid = (env: string, rows: number, cols: number) =>
  `\\begin{${env}} ${Array(rows).fill(Array(cols).fill(box).join(' & ')).join(' \\\\ ')} \\end{${env}}`

const template = (title: string, keywords: string, latex: string): SlashCommand => ({
  title,
  keywords,
  run: (e, r) => at(e, r).insertContent({ type: 'blockMath', attrs: { latex } }).run(),
})

export const SLASH_COMMANDS: SlashCommand[] = [
  template('Matrix 2x2', 'math matrix', grid('pmatrix', 2, 2)),
  template('Matrix 3x3', 'math matrix', grid('pmatrix', 3, 3)),
  template('Integral', 'math integral', `\\int_{${box}}^{${box}} ${box}\\,d${box}`),
  template('Sum', 'math summation series', `\\sum_{${box}}^{${box}} ${box}`),
  template('Limit', 'math lim', `\\lim_{${box} \\to ${box}} ${box}`),
  template('Piecewise', 'math cases function', grid('cases', 2, 2)),
  template('Set', 'math braces curly', `\\{ ${box} \\mid ${box} \\}`),
  { title: 'Link to page', keywords: 'wiki backlink new subpage', run: (e, r) => at(e, r).insertContent('[[').run() },
  { title: 'Heading 1', keywords: 'h1 title', run: (e, r) => at(e, r).setHeading({ level: 1 }).run() },
  { title: 'Heading 2', keywords: 'h2', run: (e, r) => at(e, r).setHeading({ level: 2 }).run() },
  { title: 'Heading 3', keywords: 'h3', run: (e, r) => at(e, r).setHeading({ level: 3 }).run() },
  { title: 'Equation', keywords: 'math latex display', run: (e, r) => at(e, r).insertContent({ type: 'blockMath', attrs: { latex: '' } }).run() },
  { title: 'Inline maths', keywords: 'math latex', run: (e, r) => at(e, r).insertContent({ type: 'inlineMath', attrs: { latex: '' } }).run() },
  { title: 'Code block', keywords: 'code snippet', run: (e, r) => at(e, r).setCodeBlock().run() },
  { title: 'Inline code', keywords: 'code inline monospace', run: (e, r) => at(e, r).toggleCode().run() },
  { title: 'Drawing', keywords: 'excalidraw sketch draw whiteboard diagram', run: (e, r) => at(e, r).insertContent({ type: 'excalidraw', attrs: { scene: '' } }).run() },
  { title: 'Table', keywords: 'grid rows', run: (e, r) => at(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { title: 'Bullet list', keywords: 'ul', run: (e, r) => at(e, r).toggleBulletList().run() },
  { title: 'Numbered list', keywords: 'ol', run: (e, r) => at(e, r).toggleOrderedList().run() },
  { title: 'To-do list', keywords: 'task checklist checkbox todo', run: (e, r) => at(e, r).toggleTaskList().run() },
  { title: 'Problem', keywords: 'exercise proof hints solution checklist', run: (e, r) => at(e, r).insertContent({ type: 'problem', attrs: { problem: createEmptyProblem() } }).run() },
  { title: 'Note callout', keywords: 'callout note info', run: (e, r) => at(e, r).setCallout({ type: 'note' }).run() },
  { title: 'Tip callout', keywords: 'callout tip hint', run: (e, r) => at(e, r).setCallout({ type: 'tip' }).run() },
  { title: 'Warning callout', keywords: 'callout warning caution', run: (e, r) => at(e, r).setCallout({ type: 'warning' }).run() },
  { title: 'Example callout', keywords: 'example exercise problem maths', run: (e, r) => at(e, r).setCallout({ type: 'example' }).run() },
  { title: 'Definition callout', keywords: 'definition maths lemma', run: (e, r) => at(e, r).setCallout({ type: 'definition' }).run() },
  { title: 'Theorem callout', keywords: 'theorem law maths', run: (e, r) => at(e, r).setCallout({ type: 'theorem' }).run() },
  { title: 'Proof callout', keywords: 'proof qed maths', run: (e, r) => at(e, r).setCallout({ type: 'proof' }).run() },
  { title: 'Question callout', keywords: 'question ask', run: (e, r) => at(e, r).setCallout({ type: 'question' }).run() },
  { title: 'Quote', keywords: 'blockquote theorem', run: (e, r) => at(e, r).toggleBlockquote().run() },
  { title: 'Divider', keywords: 'hr line', run: (e, r) => at(e, r).setHorizontalRule().run() },
]

export const NEW_BLOCK = 'vord:new-block'

// Read each time, so a block made a moment ago is already in the menu.
const blockCommands = (): SlashCommand[] => [
  ...allTemplates().map((t) => ({ title: t.name, keywords: 'block template custom', run: (e: Editor, r: Range) => { at(e, r).run(); insertCustomBlock(e, t) } })),
  { title: 'Make your own block', keywords: 'new custom template', run: (e, r) => { at(e, r).run(); window.dispatchEvent(new Event(NEW_BLOCK)) } },
]

export const filterCommands = (query: string) =>
  [...SLASH_COMMANDS, ...blockCommands()].filter((c) => `${c.title} ${c.keywords}`.toLowerCase().includes(query.toLowerCase()))