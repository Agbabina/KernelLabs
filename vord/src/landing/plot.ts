/** A plot view: the world point (cx, cy) sits in the middle of the canvas, at `k` times the base zoom. */
export interface View { cx: number; cy: number; sx: number; sy: number; k: number }
export interface Size { w: number; h: number }
export interface Bounds { x0: number; x1: number; y0: number; y1: number }
export const DEFAULT_ZOOM: [number, number] = [0.35, 30]

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function viewFromBounds(bounds: Bounds, size: Size): View {
  return {
    cx: (bounds.x0 + bounds.x1) / 2,
    cy: (bounds.y0 + bounds.y1) / 2,
    sx: size.w / (bounds.x1 - bounds.x0),
    sy: size.h / (bounds.y1 - bounds.y0),
    k: 1,
  }
}

/** After a resize the same world box fills the canvas again, keeping the zoom level. */
export function refit(view: View, bounds: Bounds, size: Size): View {
  return { ...view, sx: (size.w / (bounds.x1 - bounds.x0)) * view.k, sy: (size.h / (bounds.y1 - bounds.y0)) * view.k }
}

export const toPx = (view: View, size: Size, x: number) => size.w / 2 + (x - view.cx) * view.sx
export const toPy = (view: View, size: Size, y: number) => size.h / 2 - (y - view.cy) * view.sy
export const fromPx = (view: View, size: Size, px: number) => view.cx + (px - size.w / 2) / view.sx
export const fromPy = (view: View, size: Size, py: number) => view.cy - (py - size.h / 2) / view.sy

/** Zoom by `factor` about the cursor, so the world point under it stays put. */
export function zoomAt(view: View, size: Size, px: number, py: number, factor: number, limits: [number, number] = DEFAULT_ZOOM): View {
  const k = clamp(view.k * factor, limits[0], limits[1])
  const f = k / view.k
  if (f === 1) return view
  const x = fromPx(view, size, px)
  const y = fromPy(view, size, py)
  const sx = view.sx * f
  const sy = view.sy * f
  return { k, sx, sy, cx: x - (px - size.w / 2) / sx, cy: y + (py - size.h / 2) / sy }
}

export function pan(view: View, dxPx: number, dyPx: number): View {
  if (!dxPx && !dyPx) return view
  return { ...view, cx: view.cx - dxPx / view.sx, cy: view.cy + dyPx / view.sy }
}

export function visibleX(view: View, size: Size): [number, number] {
  return [fromPx(view, size, 0), fromPx(view, size, size.w)]
}

export function visibleY(view: View, size: Size): [number, number] {
  return [fromPy(view, size, size.h), fromPy(view, size, 0)]
}

export interface Ticks { step: number; minor: number; values: number[] }

/** Where to draw grid lines: `step` between labelled lines, `minor` between faint ones. */
export function ticks(min: number, max: number, target = 6): Ticks {
  const raw = (max - min) / target
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / magnitude
  const mantissa = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10
  const step = mantissa * magnitude
  const values: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) values.push(v)
  return { step, minor: step / (mantissa === 2 ? 4 : 5), values }
}
