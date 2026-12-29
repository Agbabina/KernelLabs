/** Functions used by the calculus labs on the landing page. Pure, so they are easy to test. */
export type Fn = (x: number) => number

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Slope of the tangent to f at x, by a central difference. */
export function derivative(f: Fn, x: number, h = 1e-5): number {
  return (f(x + h) - f(x - h)) / (2 * h)
}

/** The tangent line y = m x + c to f at a. */
export function tangent(f: Fn, a: number) {
  const m = derivative(f, a)
  return { m, c: f(a) - m * a }
}

export type RiemannMethod = 'left' | 'mid' | 'right' | 'trap'

/** Height of slice i of n on [a, b]; trapezoids use their mean height. */
export function sliceHeight(f: Fn, x0: number, x1: number, method: RiemannMethod): number {
  switch (method) {
    case 'left': return f(x0)
    case 'right': return f(x1)
    case 'trap': return (f(x0) + f(x1)) / 2
    default: return f((x0 + x1) / 2)
  }
}

export function riemannSum(f: Fn, a: number, b: number, n: number, method: RiemannMethod): number {
  const width = (b - a) / n
  let total = 0
  for (let i = 0; i < n; i++) {
    const x0 = a + i * width
    total += sliceHeight(f, x0, x0 + width, method) * width
  }
  return total
}

/** Composite Simpson rule: accurate enough to stand in for the exact integral. */
export function integralExact(f: Fn, a: number, b: number, intervals = 2000): number {
  if (a === b) return 0
  const n = intervals % 2 ? intervals + 1 : intervals
  const h = (b - a) / n
  let sum = f(a) + f(b)
  for (let i = 1; i < n; i++) sum += f(a + i * h) * (i % 2 ? 4 : 2)
  return (sum * h) / 3
}

/** Table of x ↦ ∫ from a to x. `a` is a node, so the table is exactly zero there. */
export function accumulationTable(f: Fn, a: number, x1: number, x2: number, samples = 600): { xs: Float64Array; ys: Float64Array } {
  const left = samples >> 1
  const right = samples - left
  const xs = new Float64Array(samples + 1)
  const ys = new Float64Array(samples + 1)
  for (let i = 0; i <= left; i++) {
    const x = x1 + ((a - x1) * i) / left
    xs[i] = x
    ys[i] = integralExact(f, a, x, 200)
  }
  for (let i = 1; i <= right; i++) {
    const x = a + ((x2 - a) * i) / right
    xs[left + i] = x
    ys[left + i] = integralExact(f, a, x, 200)
  }
  ys[left] = 0
  return { xs, ys }
}

/** Linear interpolation inside a table made by accumulationTable (nodes ascending). */
export function tableValue(table: { xs: Float64Array; ys: Float64Array }, x: number): number {
  const { xs, ys } = table
  const last = xs.length - 1
  if (x <= xs[0]) return ys[0]
  if (x >= xs[last]) return ys[last]
  let low = 0
  let high = last
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (xs[middle] <= x) low = middle
    else high = middle
  }
  const t = (x - xs[low]) / (xs[high] - xs[low])
  return ys[low] + (ys[high] - ys[low]) * t
}

/** Does the point at distance d from a fall outside the ε band? (The point a itself never counts.) */
function breaks(f: Fn, a: number, L: number, eps: number, d: number): boolean {
  if (d < 1e-9) return false
  const up = f(a + d)
  const down = f(a - d)
  return !Number.isFinite(up) || !Number.isFinite(down) || Math.abs(up - L) >= eps || Math.abs(down - L) >= eps
}

/**
 * The largest δ ≤ max for which every x with 0 < |x − a| < δ has |f(x) − L| < ε.
 * A scan finds the first sample that breaks the band; bisection between it and its
 * neighbour then pins the edge down to machine precision (δ = ε/2 for 2x + 1).
 */
export function largestDelta(f: Fn, a: number, L: number, eps: number, max = 2, samples = 2400): number {
  const step = (2 * max) / samples
  let nearest = Infinity
  for (let i = 0; i <= samples; i++) {
    const x = a - max + i * step
    const distance = Math.abs(x - a)
    if (distance < step / 2 || distance > max) continue
    const y = f(x)
    if (!Number.isFinite(y) || Math.abs(y - L) >= eps) nearest = Math.min(nearest, distance)
  }
  if (!Number.isFinite(nearest)) return max
  let good = Math.max(0, nearest - step)
  let bad = nearest
  for (let i = 0; i < 60 && bad - good > 1e-12; i++) {
    const middle = (good + bad) / 2
    if (breaks(f, a, L, eps, middle)) bad = middle
    else good = middle
  }
  return good
}

/** 1-2-5 step that gives roughly `target` ticks across a range. */
export function niceStep(range: number, target = 6): number {
  const raw = range / target
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / magnitude
  const mantissa = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10
  return mantissa * magnitude
}

export function formatTick(value: number, step: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)))
  const rounded = Number(value.toFixed(decimals))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

export const easeOutCubic = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3
