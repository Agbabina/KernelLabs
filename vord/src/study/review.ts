export type Rating = 'again' | 'hard' | 'good'
export type Schedule = { intervalDays: number; dueAt: number }

const DAY = 24 * 60 * 60 * 1000

// Again: 10 minutes. Hard: 1 day. Good: 3 days, then double each time.
export function review(previous: Schedule | undefined, rating: Rating, now: number): Schedule {
  if (rating === 'again') return { intervalDays: 0, dueAt: now + 10 * 60 * 1000 }
  const intervalDays = rating === 'hard' ? 1 : Math.max(3, (previous?.intervalDays ?? 0) * 2)
  return { intervalDays, dueAt: now + intervalDays * DAY }
}

// New cards count as due.
export function dueCards<T extends { schedule?: Schedule }>(cards: T[], now: number): T[] {
  return cards
    .filter((c) => (c.schedule?.dueAt ?? 0) <= now)
    .sort((a, b) => (a.schedule?.dueAt ?? 0) - (b.schedule?.dueAt ?? 0))
}
