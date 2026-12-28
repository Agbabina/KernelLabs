import { describe, expect, it } from 'vitest'
import type { Note } from '../storage/types'
import { changesBetween, diffLines } from './diff'
import { readBackup } from './store'

const note = (id: string, title: string, text = ''): Note => ({
  id, title, createdAt: 0, updatedAt: 0,
  content: { type: 'doc', content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }] },
})

describe('note history', () => {
  it('marks added and removed lines', () => {
    expect(diffLines(['a', 'b', 'c'], ['a', 'x', 'c']).map((l) => `${l.kind[0]}${l.text}`)).toEqual(['sa', 'rb', 'ax', 'sc'])
  })

  it('finds new, edited and deleted pages', () => {
    const changes = changesBetween([note('1', 'A', 'old'), note('2', 'B')], [note('1', 'A', 'new'), note('3', 'C')])
    expect(changes.map((c) => c.kind)).toEqual(['edited', 'new', 'deleted'])
  })

  it('ignores pages that did not change', () => {
    expect(changesBetween([note('1', 'A', 'same')], [note('1', 'A', 'same')])).toEqual([])
  })

  it('refuses files that are not Vord backups', () => {
    expect(() => readBackup('{"notes":[]}')).toThrow()
    expect(() => readBackup('{"app":"vord","notes":[{"id":1}]}')).toThrow()
    expect(readBackup('{"app":"vord","notes":[]}').solutions).toEqual([])
  })
})
