import { useEffect, useState } from 'react'
import { secondsLeft } from './cbt'

/** Counts down to a fixed end time, so a sleeping tab cannot stretch a test. */
export function useCountdown(endsAt: number | null): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (endsAt === null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [endsAt])
  return endsAt === null ? 0 : secondsLeft(endsAt, now)
}
