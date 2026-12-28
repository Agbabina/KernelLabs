import type { JSONContent } from '@tiptap/core'

export interface PipelineResult {
  cardId: string
  title: string
  markdown: string
  targetNoteId: string
  targetNoteTitle: string
}

export function upsertPipelineResult(document: JSONContent, result: PipelineResult): JSONContent {
  const blocks: JSONContent[] = []
  let updated = false

  for (const block of document.content ?? []) {
    if (block.type !== 'pipelineResult' || block.attrs?.cardId !== result.cardId) {
      blocks.push(block)
    } else if (!updated) {
      blocks.push({ type: 'pipelineResult', attrs: result })
      updated = true
    }
  }

  if (!updated) blocks.push({ type: 'pipelineResult', attrs: result })
  return { ...document, content: blocks }
}
