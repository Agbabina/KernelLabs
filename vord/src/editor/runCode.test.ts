import { expect, test } from 'vitest'
import { cleanCode } from './runCode'

test('cleanCode trims shared indent and extra blank lines', () => {
  expect(cleanCode('\n  a  \n\n\n\n    b\n')).toBe('a\n\n  b')
})
