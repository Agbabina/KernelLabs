/** Canvas helpers shared by the landing page plots. */
import { clamp, formatTick } from './calculus'
import { ticks, toPx, toPy, visibleX, visibleY, type Size, type View } from './plot'

/** Resolved from the `--p-*` tokens on `.plot` in landing.css. */
export interface Palette {
  paper: string
  ink: string
  muted: string
  line: string
  line2: string
  line3: string
  orange: string
  green: string
  blue: string
  red: string
}

export const PALETTE_KEYS: (keyof Palette)[] = ['paper', 'ink', 'muted', 'line', 'line2', 'line3', 'orange', 'green', 'blue', 'red']

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
const crisp = (px: number) => Math.round(px) + 0.5

/**
 * Millimetre paper: faint lines every minor step, stronger ones at each tick, strongest every fifth tick.
 * Lines and axes first, so plots draw over them; labels last (drawGridLabels), so nothing hides them.
 */
export function drawGrid(ctx: CanvasRenderingContext2D, size: Size, view: View, colors: Palette) {
  drawGridLines(ctx, size, view, colors)
}

export function drawGridLines(ctx: CanvasRenderingContext2D, size: Size, view: View, colors: Palette) {
  const { w, h } = size
  ctx.fillStyle = colors.paper
  ctx.fillRect(0, 0, w, h)

  const [x0, x1] = visibleX(view, size)
  const [y0, y1] = visibleY(view, size)
  const xt = ticks(x0, x1)
  const yt = ticks(y0, y1)

  // Vertical lines.
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = Math.ceil(x0 / xt.minor) * xt.minor; x <= x1; x += xt.minor) {
    const px = crisp(toPx(view, size, x))
    ctx.moveTo(px, 0); ctx.lineTo(px, h)
  }
  for (let y = Math.ceil(y0 / yt.minor) * yt.minor; y <= y1; y += yt.minor) {
    const py = crisp(toPy(view, size, y))
    ctx.moveTo(0, py); ctx.lineTo(w, py)
  }
  ctx.strokeStyle = colors.line
  ctx.stroke()

  ctx.beginPath()
  for (const x of xt.values) { const px = crisp(toPx(view, size, x)); ctx.moveTo(px, 0); ctx.lineTo(px, h) }
  for (const y of yt.values) { const py = crisp(toPy(view, size, y)); ctx.moveTo(0, py); ctx.lineTo(w, py) }
  ctx.strokeStyle = colors.line2
  ctx.stroke()

  ctx.beginPath()
  for (const x of xt.values) if (Math.round(x / xt.step) % 5 === 0) { const px = crisp(toPx(view, size, x)); ctx.moveTo(px, 0); ctx.lineTo(px, h) }
  for (const y of yt.values) if (Math.round(y / yt.step) % 5 === 0) { const py = crisp(toPy(view, size, y)); ctx.moveTo(0, py); ctx.lineTo(w, py) }
  ctx.strokeStyle = colors.line3
  ctx.stroke()

  // Axes, clamped to the edge of the canvas when they leave the view.
  const axisY = clamp(toPy(view, size, 0), 0, h)
  const axisX = clamp(toPx(view, size, 0), 0, w)
  ctx.beginPath()
  ctx.moveTo(0, crisp(axisY)); ctx.lineTo(w, crisp(axisY))
  ctx.moveTo(crisp(axisX), 0); ctx.lineTo(crisp(axisX), h)
  ctx.strokeStyle = colors.line3
  ctx.lineWidth = 1.5
  ctx.stroke()

}

export function drawGridLabels(ctx: CanvasRenderingContext2D, size: Size, view: View, colors: Palette) {
  const { w, h } = size
  const [x0, x1] = visibleX(view, size)
  const [y0, y1] = visibleY(view, size)
  const xt = ticks(x0, x1)
  const yt = ticks(y0, y1)
  const axisY = clamp(toPy(view, size, 0), 0, h)
  const axisX = clamp(toPx(view, size, 0), 0, w)
  ctx.font = `11px ${MONO}`
  ctx.textBaseline = 'middle'
  const labelY = clamp(axisY + (h - axisY >= 14 ? 11 : -11), 8, h - 8)
  const labelXRightAligned = axisX + 4 > w - 8 ? false : true
  const labelX = labelXRightAligned ? clamp(axisX - 5, 4, w) : clamp(axisX + 5, 0, w - 4)
  ctx.textAlign = labelXRightAligned ? 'right' : 'left'
  for (const y of yt.values) {
    if (y === 0) continue
    const py = clamp(toPy(view, size, y), 8, h - 8)
    halo(ctx, formatTick(y, yt.step), labelX, py, colors)
  }
  ctx.textAlign = 'center'
  for (const x of xt.values) {
    if (x === 0) continue
    const px = clamp(toPx(view, size, x), 14, w - 14)
    halo(ctx, formatTick(x, xt.step), px, labelY, colors)
  }
  // The origin label gives way when a tick label would sit under it.
  const originY = clamp(axisY + (axisY + 20 < h ? 11 : -11), 8, h - 8)
  const crowded = yt.values.some((y) => Math.abs(toPy(view, size, y) - originY) < 12)
  if (!crowded) {
    ctx.textAlign = labelXRightAligned ? 'right' : 'left'
    halo(ctx, '0', labelX, originY, colors)
  }
}



/** Text with a paper-coloured outline so it stays readable over grid lines and curves. */
export function halo(ctx: CanvasRenderingContext2D, text: string, px: number, py: number, colors: Palette, align?: CanvasTextAlign) {
  const previous = ctx.textAlign
  if (align) ctx.textAlign = align
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = colors.paper
  ctx.strokeText(text, px, py)
  ctx.fillStyle = colors.muted
  ctx.fillText(text, px, py)
  ctx.textAlign = previous
}

/** Draw y = f(x) across the visible x range (or [from, to]), skipping asymptote jumps. */
export function plotFunction(
  ctx: CanvasRenderingContext2D, f: (x: number) => number, size: Size, view: View,
  options: { color: string; width?: number; dash?: number[]; from?: number; to?: number; alpha?: number },
) {
  const [vx0, vx1] = visibleX(view, size)
  const start = Math.max(vx0, options.from ?? -Infinity)
  const end = Math.min(vx1, options.to ?? Infinity)
  if (end <= start) return
  const step = Math.max(2 / view.sx, (end - start) / 4000)
  ctx.beginPath()
  let pen = false
  let previousY: number | null = null
  for (let x = start; x <= end + step / 2; x += step) {
    const y = f(x)
    const py = toPy(view, size, y)
    if (!Number.isFinite(y) || Math.abs(py) > 1e5 || (previousY !== null && Math.abs(py - previousY) > size.h * 4)) {
      pen = false; previousY = null
      continue
    }
    const px = toPx(view, size, x)
    if (pen) ctx.lineTo(px, py)
    else { ctx.moveTo(px, py); pen = true }
    previousY = py
  }
  ctx.save()
  ctx.strokeStyle = options.color
  ctx.lineWidth = options.width ?? 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (options.dash) ctx.setLineDash(options.dash)
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha
  ctx.stroke()
  ctx.restore()
}

export function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1, dash?: number[]) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  if (dash) ctx.setLineDash(dash)
  ctx.stroke()
  ctx.restore()
}

export function dot(ctx: CanvasRenderingContext2D, px: number, py: number, radius: number, fill: string, stroke: string, width = 2) {
  ctx.beginPath()
  ctx.arc(px, py, radius, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  if (width > 0) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
}

export function fillBand(
  ctx: CanvasRenderingContext2D, size: Size, view: View,
  band: { axis: 'x' | 'y'; from: number; to: number }, color: string, alpha: number,
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  if (band.axis === 'x') {
    const left = toPx(view, size, band.from)
    ctx.fillRect(left, 0, toPx(view, size, band.to) - left, size.h)
  } else {
    const top = toPy(view, size, band.to)
    ctx.fillRect(0, top, size.w, toPy(view, size, band.from) - top)
  }
  ctx.restore()
}
