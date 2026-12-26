import type { Editor, Range } from '@tiptap/core'

export interface SlashCommand {
  title: string
  keywords: string
  run: (editor: Editor, range: Range) => void
}

const at = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range)

export const SLASH_COMMANDS: SlashCommand[] = [
  { title: 'Link to page', keywords: 'wiki backlink new subpage', run: (e, r) => at(e, r).insertContent('[[').run() },
  { title: 'Heading 1', keywords: 'h1 title', run: (e, r) => at(e, r).setHeading({ level: 1 }).run() },
  { title: 'Heading 2', keywords: 'h2', run: (e, r) => at(e, r).setHeading({ level: 2 }).run() },
  { title: 'Heading 3', keywords: 'h3', run: (e, r) => at(e, r).setHeading({ level: 3 }).run() },
  { title: 'Equation', keywords: 'math latex display', run: (e, r) => at(e, r).insertContent({ type: 'blockMath', attrs: { latex: '' } }).run() },
  { title: 'Inline maths', keywords: 'math latex', run: (e, r) => at(e, r).insertContent({ type: 'inlineMath', attrs: { latex: 'x' } }).run() },
  { title: 'Code block', keywords: 'code snippet', run: (e, r) => at(e, r).setCodeBlock().run() },
  { title: 'Table', keywords: 'grid rows', run: (e, r) => at(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { title: 'Bullet list', keywords: 'ul', run: (e, r) => at(e, r).toggleBulletList().run() },
  { title: 'Numbered list', keywords: 'ol', run: (e, r) => at(e, r).toggleOrderedList().run() },
  { title: 'Quote', keywords: 'blockquote theorem', run: (e, r) => at(e, r).toggleBlockquote().run() },
  { title: 'Divider', keywords: 'hr line', run: (e, r) => at(e, r).setHorizontalRule().run() },
]

export const filterCommands = (query: string) =>
  SLASH_COMMANDS.filter((c) => `${c.title} ${c.keywords}`.toLowerCase().includes(query.toLowerCase()))
