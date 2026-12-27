// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { docText } from '../storage/text'
import { allTemplates, blockContent, BUILT_IN, saveOwn } from './templates'

describe('custom blocks', () => {
  beforeEach(() => localStorage.clear())

  it('adds saved templates after the ready-made ones', () => {
    saveOwn([{ id: 'mine', name: 'Mine', color: '#000', fields: [{ label: 'A', kind: 'text' }] }])
    expect(allTemplates().map((t) => t.name)).toEqual([...BUILT_IN.map((t) => t.name), 'Mine'])
  })

  it('survives damaged storage', () => {
    localStorage.setItem('vord.blockTemplates', 'not json')
    expect(allTemplates()).toHaveLength(BUILT_IN.length)
  })

  it('copies the fields into the note so search can read them', () => {
    const block = blockContent(BUILT_IN[0])
    block.attrs.data.fields[0].value = 'Pythagoras'
    expect(docText({ type: 'doc', content: [block] })).toContain('Name: Pythagoras')
    expect(BUILT_IN[0].fields[0]).not.toHaveProperty('value')
  })
})
