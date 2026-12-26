import { getSchema } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { expect, test } from 'vitest'
import { ProblemBlock } from './Problem'
import { alignCheckStates, createEmptyProblem, listFromText, normalizeProblem } from './problemData'

test('creates complete empty problem data and normalizes stored values', () => {
  expect(createEmptyProblem()).toEqual({
    statement: '',
    hints: [],
    solution: '',
    checks: [],
    attempt: '',
    checkedChecks: [],
  })
  expect(normalizeProblem({
    statement: 'Prove linearity',
    hints: ['Try additivity', 42],
    solution: 'Use the definition',
    checks: ['Additivity', 'Homogeneity'],
    attempt: 'First step',
    checkedChecks: [true, 'yes'],
  })).toEqual({
    statement: 'Prove linearity',
    hints: ['Try additivity'],
    solution: 'Use the definition',
    checks: ['Additivity', 'Homogeneity'],
    attempt: 'First step',
    checkedChecks: [true, false],
  })
})

test('keeps one checklist state per edited line and preserves existing positions', () => {
  const checks = listFromText('Additivity\r\nHomogeneity')
  expect(checks).toEqual(['Additivity', 'Homogeneity'])
  expect(alignCheckStates(checks, [true])).toEqual([true, false])
})

test('stores authored content and solver progress in the problem node JSON', () => {
  const problem = {
    statement: 'Prove linearity',
    hints: ['Check additivity'],
    solution: 'Expand the definition',
    checks: ['Additivity'],
    attempt: 'Let u and v be arbitrary.',
    checkedChecks: [true],
  }
  const schema = getSchema([StarterKit, ProblemBlock])
  const document = schema.nodeFromJSON({
    type: 'doc',
    content: [{ type: 'problem', attrs: { problem } }],
  })

  expect(document.toJSON().content?.[0]?.attrs?.problem).toEqual(problem)
})
