import type { Editor } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { blockContent, type BlockTemplate } from './templates'

/** Adds a block with a line after it, and never on top of a block that is selected. */
export function insertCustomBlock(editor: Editor, template: BlockTemplate) {
  const { selection } = editor.state
  const where = selection instanceof NodeSelection ? selection.to : { from: selection.from, to: selection.to }
  editor.chain().focus().insertContentAt(where, [blockContent(template), { type: 'paragraph' }]).run()
}
