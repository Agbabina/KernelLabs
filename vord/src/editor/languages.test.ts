import { expect, test } from 'vitest'
import { findLanguage, LANGUAGE_OPTIONS } from './languages'

test('every listed language resolves and loads', async () => {
  for (const { id } of LANGUAGE_OPTIONS) {
    const found = findLanguage(id)
    expect(found, id).not.toBeNull()
    await expect(found!.load(), id).resolves.toBeDefined()
  }
})

test.each(['sql', 'git', 'bash', 'html', 'css', 'json', 'yaml', 'haskell', 'julia', 'latex', 'matlab', 'octave', 'c', 'c++', 'c#', 'kotlin', 'ruby', 'php', 'swift'])('supports %s', (name) => {
  expect(findLanguage(name)).not.toBeNull()
})
