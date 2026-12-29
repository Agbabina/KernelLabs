import { describe, expect, test } from 'vitest'
import { accumulationTable, derivative, formatTick, integralExact, largestDelta, niceStep, riemannSum, tableValue, tangent } from './calculus'

describe('derivatives', () => {
  test('central difference matches the tangent slope', () => {
    expect(derivative((x) => x * x, 3)).toBeCloseTo(6, 6)
    expect(derivative(Math.sin, 0)).toBeCloseTo(1, 6)
    const line = tangent((x) => 3 * x - 1, 2)
    expect(line.m).toBeCloseTo(3)
    expect(line.c).toBeCloseTo(-1)
  })
})

describe('integrals', () => {
  const f = (x: number) => (x * x) / 2 + 1
  const exact = 20 / 3 // ∫ of x²/2 + 1 from −2 to 2

  test('Riemann sums close in on the integral as n grows', () => {
    const coarse = Math.abs(riemannSum(f, -2, 2, 4, 'left') - exact)
    const fine = Math.abs(riemannSum(f, -2, 2, 400, 'left') - exact)
    expect(fine).toBeLessThan(coarse / 50)
    expect(riemannSum(f, -2, 2, 1000, 'mid')).toBeCloseTo(exact, 4)
    expect(riemannSum(f, -2, 2, 1000, 'trap')).toBeCloseTo(exact, 4)
  })

  test('midpoint beats the left rule for the same n on a convex curve', () => {
    const left = Math.abs(riemannSum(f, -2, 2, 8, 'left') - exact)
    const mid = Math.abs(riemannSum(f, -2, 2, 8, 'mid') - exact)
    expect(mid).toBeLessThan(left)
  })

  test('Simpson is exact for polynomials of this degree', () => {
    expect(integralExact(f, -2, 2)).toBeCloseTo(exact, 8)
    expect(integralExact(f, 2, -2)).toBeCloseTo(-exact, 8)
  })

  test('the accumulation table starts at zero and ends at the integral', () => {
    const table = accumulationTable(f, -2, -3, 3, 200)
    expect(tableValue(table, -2)).toBeCloseTo(0, 8)
    expect(tableValue(table, 3)).toBeCloseTo(integralExact(f, -2, 3), 5)
    // Outside the table the ends are held.
    expect(tableValue(table, -10)).toBe(tableValue(table, -3))
    expect(tableValue(table, 10)).toBe(tableValue(table, 3))
  })
})

describe('largest δ for an ε band', () => {
  test('linear function: δ is exactly ε / 2', () => {
    expect(largestDelta((x) => 2 * x + 1, 1, 3, 1)).toBeCloseTo(0.5, 2)
    expect(largestDelta((x) => 2 * x + 1, 1, 3, 0.2)).toBeCloseTo(0.1, 3)
  })

  test('x² at 1 is limited by the upper side', () => {
    expect(largestDelta((x) => x * x, 1, 1, 0.5)).toBeCloseTo(Math.sqrt(1.5) - 1, 6)
    // Beyond it, some x really do escape.
    expect(largestDelta((x) => x * x, 1, 1, 0.5) + 1e-6).toBeGreaterThan(Math.sqrt(1.5) - 1)
  })

  test('a removable hole does not count against δ', () => {
    const f = (x: number) => (Math.abs(x - 1) < 1e-9 ? NaN : (x * x * x - 1) / (x - 1))
    expect(largestDelta(f, 1, 3, 0.3)).toBeGreaterThan(0.05)
  })

  test('a huge band reaches the search limit', () => {
    expect(largestDelta((x) => x * x, 1, 1, 1000, 1.5)).toBe(1.5)
  })
})

describe('tick helpers', () => {
  test('nice steps follow the 1-2-5 ladder', () => {
    expect(niceStep(12)).toBe(2)
    expect(niceStep(30)).toBe(5)
    expect(niceStep(7)).toBe(1)
    expect(niceStep(0.06)).toBeCloseTo(0.01)
  })
  test('labels drop floating-point noise', () => {
    expect(formatTick(0.30000000000000004, 0.1)).toBe('0.3')
    expect(formatTick(-0, 1)).toBe('0')
    expect(formatTick(2.5, 0.5)).toBe('2.5')
  })
})
