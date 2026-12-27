import { describe, expect, it } from 'vitest'
import { parseQuickTask } from './taskInput'

const now = new Date(2026, 11, 31)

describe('quick tasks', () => {
  it('reads priority, area and date', () => {
    expect(parseQuickTask('Read chapter 3 !high #Physics tomorrow', now)).toEqual({
      title: 'Read chapter 3',
      properties: { priority: 'High', area: 'Physics', date: '2027-01-01' },
    })
  })

  it('leaves ordinary words and symbols alone', () => {
    expect(parseQuickTask("Plan today's lesson on C# and 5! ", now)).toEqual({ title: "Plan today's lesson on C# and 5!", properties: {} })
  })

  it('has no title when only shortcuts were typed', () => {
    expect(parseQuickTask('!low', now).title).toBe('')
  })
})
