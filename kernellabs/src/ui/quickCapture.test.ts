import { expect, test } from 'vitest'
import { parseCaptureInput } from './quickCapture'

test('parses a tagged capture addressed by a wiki title', () => {
  expect(parseCaptureInput('tag to [[Project Alpha]] then Send the draft tomorrow')).toEqual({
    kind: 'tagged',
    targetTitle: 'Project Alpha',
    content: 'Send the draft tomorrow',
  })
})

test('parses an explicitly titled new note', () => {
  expect(parseCaptureInput('title Meeting notes then Discuss the launch')).toEqual({
    kind: 'note',
    title: 'Meeting notes',
    content: 'Discuss the launch',
  })
})

test('uses plain text as an untitled capture draft', () => {
  expect(parseCaptureInput('Remember to call Sam')).toEqual({
    kind: 'note',
    title: null,
    content: 'Remember to call Sam',
  })
})

test('rejects an incomplete tag command instead of saving it as a note', () => {
  expect(parseCaptureInput('tag to [[Project Alpha]]')).toMatchObject({ kind: 'invalid' })
})
