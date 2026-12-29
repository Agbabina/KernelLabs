import { describe, expect, test } from 'vitest'
import { fromPx, fromPy, pan, refit, ticks, toPx, toPy, viewFromBounds, visibleX, zoomAt } from './plot'

const bounds = { x0: -4, x1: 4, y0: -2, y1: 2 }
const size = { w: 800, h: 400 }

describe('plot view', () => {
  test('round-trips between world and screen coordinates', () => {
    const view = viewFromBounds(bounds, size)
    expect(toPx(view, size, 0)).toBe(400)
    expect(toPy(view, size, 0)).toBe(200)
    expect(fromPx(view, size, 400)).toBe(0)
    expect(fromPy(view, size, 200)).toBe(0)
    expect(fromPx(view, size, 0)).toBe(-4)
    expect(fromPy(view, size, 0)).toBe(2)
  })

  test('zooming keeps the world point under the cursor fixed', () => {
    const view = viewFromBounds(bounds, size)
    const px = 640
    const py = 100
    const before = { x: fromPx(view, size, px), y: fromPy(view, size, py) }
    const zoomed = zoomAt(view, size, px, py, 2)
    expect(zoomed.k).toBe(2)
    expect(fromPx(zoomed, size, px)).toBeCloseTo(before.x, 9)
    expect(fromPy(zoomed, size, py)).toBeCloseTo(before.y, 9)
    expect(zoomAt(view, size, px, py, 0.001).k).toBe(0.35)
    expect(zoomAt(view, size, px, py, 1000).k).toBe(30)
  })

  test('panning moves the view opposite to the drag', () => {
    const view = viewFromBounds(bounds, size)
    const moved = pan(view, 100, 50)
    expect(moved.cx).toBeCloseTo(-1)
    expect(moved.cy).toBeCloseTo(0.5)
    expect(visibleX(moved, size)[0]).toBeCloseTo(-5)
    expect(pan(view, 0, 0)).toBe(view)
  })

  test('a resize refits the same box at the same zoom', () => {
    const view = zoomAt(viewFromBounds(bounds, size), size, 400, 200, 2)
    const refitted = refit(view, bounds, { w: 400, h: 200 })
    expect(refitted.k).toBe(2)
    expect(refitted.sx).toBe(100)
    expect(refitted.sy).toBe(100)
  })

  test('ticks land on the grid inside the visible range', () => {
    const step = ticks(-4, 4)
    expect(step.step).toBe(1)
    expect(step.minor).toBe(0.2)
    expect(step.values[0]).toBe(-4)
    expect(step.values.at(-1)).toBe(4)
    expect(ticks(0, 30).step).toBe(5)
    expect(ticks(0, 30).minor).toBe(1)
    expect(ticks(0, 12).minor).toBe(0.5)
  })
})
