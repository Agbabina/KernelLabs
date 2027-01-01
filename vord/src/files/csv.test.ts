import { expect, test } from 'vitest'
import { parseCsv, toCsv } from './csv'

test('CSV keeps commas, quotes and new lines', () => {
  const rows = [['Title', 'Note'], ['a, b', 'say "hi"\nagain']]
  expect(parseCsv(toCsv(rows))).toEqual(rows)
})
