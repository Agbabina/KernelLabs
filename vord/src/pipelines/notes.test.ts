import { expect, test } from 'vitest'
import { newNoteContent, noteTitleFor, noteToText } from './notes'

test('picks a note title', () => {
  expect(noteTitleFor(' Algebra ', '# Other', 'Create Note 1')).toBe('Algebra')
  expect(noteTitleFor('', '\n## **Quadratics**\ntext', 'Create Note 1')).toBe('Quadratics')
  expect(noteTitleFor('', '', 'Create Note 1')).toBe('Create Note 1')
})

test('a created note can be read back by a Note card', () => {
  const content = newNoteContent('Algebra', [
    { cardId: 'a', title: 'Generate Content', markdown: '$x^2$ notes', targetNoteId: 'n', targetNoteTitle: 'Algebra' },
  ])
  expect(noteToText(content)).toBe('# Algebra\n$x^2$ notes')
})
