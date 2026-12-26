import { expect, test } from 'vitest'
import { cardInputs, normalizePipeline, resetCardAndDependents, updateCardStatus, type PipelineData } from './types'

const pipeline: PipelineData = {
  cards: [
    { id: 'first', type: 'ask', x: 0, y: 0, title: 'First', prompt: 'One', targetNoteId: null, output: 'result', status: 'success', action: 'custom', studyLevel: 'intermediate' },
    { id: 'second', type: 'ask', x: 0, y: 0, title: 'Second', prompt: 'Two', targetNoteId: null, output: 'result', status: 'success', action: 'custom', studyLevel: 'intermediate' },
    { id: 'third', type: 'insert', x: 0, y: 0, title: 'Third', prompt: '', targetNoteId: null, output: 'result', status: 'error', error: 'Failed', action: 'custom', studyLevel: 'intermediate' },
  ],
  connections: [
    { id: 'first-second', source: 'first', target: 'second' },
    { id: 'second-third', source: 'second', target: 'third' },
  ],
}

test('editing a card resets it and every downstream card to idle', () => {
  const updated = resetCardAndDependents(pipeline, 'first')

  expect(updated.cards.map((card) => card.status)).toEqual(['idle', 'idle', 'idle'])
  expect(updated.cards[2].error).toBeUndefined()
})

test('saved running cards recover as idle and invalid connections are discarded', () => {
  const restored = normalizePipeline({
    cards: [
      { ...pipeline.cards[0], status: 'running' },
      { ...pipeline.cards[1] },
    ],
    connections: [
      { id: 'valid', source: 'first', target: 'second' },
      { id: 'missing', source: 'first', target: 'absent' },
    ],
  })

  expect(restored.cards[0].status).toBe('idle')
  expect(restored.connections.map((connection) => connection.id)).toEqual(['valid'])
})

test('collects only successful upstream outputs and reports blocked inputs by title', () => {
  const state = {
    ...pipeline,
    cards: pipeline.cards.map((card) => card.id === 'second' ? { ...card, status: 'idle' as const } : card),
  }

  expect(cardInputs(state, 'third')).toEqual({
    inputs: [],
    blockedBy: ['Second'],
    hasConnections: true,
    successfulSources: [],
  })
  expect(cardInputs(pipeline, 'third')).toEqual({
    inputs: ['result'],
    blockedBy: [],
    hasConnections: true,
    successfulSources: [pipeline.cards[1]],
  })
})

test('records running, success, and error states with output and message', () => {
  const running = updateCardStatus(pipeline, 'first', 'running')
  expect(running.cards[0]).toMatchObject({ status: 'running', output: 'result' })

  const success = updateCardStatus(running, 'first', 'success', undefined, 'new result')
  expect(success.cards[0]).toMatchObject({ status: 'success', output: 'new result' })

  const error = updateCardStatus(success, 'first', 'error', 'AI unavailable')
  expect(error.cards[0]).toMatchObject({ status: 'error', error: 'AI unavailable' })
})

test('a live canvas keeps running cards, loading a saved one does not', () => {
  const data = { cards: [{ id: 'a', type: 'ask', x: 0, y: 0, title: '', prompt: '', targetNoteId: null, output: '', status: 'running' }], connections: [] }
  expect(normalizePipeline(data, true).cards[0].status).toBe('running')
  expect(normalizePipeline(data).cards[0].status).toBe('idle')
})
