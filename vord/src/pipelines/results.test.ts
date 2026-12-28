import { expect, test } from 'vitest'
import { upsertPipelineResult } from './results'

test('updates an existing generated note block instead of appending a duplicate', () => {
  const document = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
      { type: 'pipelineResult', attrs: { cardId: 'ask-1', title: 'Old title', markdown: 'Old output' } },
    ],
  }
  const result = {
    cardId: 'ask-1',
    title: 'New title',
    markdown: '**new output**',
    targetNoteId: 'note-1',
    targetNoteTitle: 'Algebra',
  }

  const updated = upsertPipelineResult(document, result)

  expect(updated.content).toHaveLength(2)
  expect(updated.content?.[1]).toEqual({ type: 'pipelineResult', attrs: result })
})
