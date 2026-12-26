import { expect, test } from 'vitest'
import { dayKey, hourSlot, monthDays } from './planning'

test('calendar starts on Monday and uses local dates', () => {
  const days = monthDays(2026, 11)
  expect(days).toHaveLength(42)
  expect(dayKey(days[0])).toBe('2026-11-30')
  expect(dayKey(new Date(2026, 11, 26, 23, 59))).toBe('2026-12-26')
})

test('blocks outside the grid stay visible', () => {
  expect(hourSlot('05:30')).toBe('06:00')
  expect(hourSlot('09:30')).toBe('09:00')
  expect(hourSlot('23:00')).toBe('22:00')
})
