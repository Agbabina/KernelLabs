import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { clamp } from './calculus'
import { Select, Range } from './Controls'
import { dot, line, plotFunction } from './draw'
import type { Bounds } from './plot'
import { toPx, toPy } from './plot'
import { Tex } from './Tex'
import { usePlotCanvas, type PlotCtx } from './usePlotCanvas'

interface Sweep {
  id: string
  label: string
  f: (x: number) => number
  d: (x: number) => number
  fTex: string
  dTex: string
  /** Shown at sweep x0..x1; both panels share the x range. */
  fBounds: Bounds
  dBounds: Bounds
  x0: number
  x1: number
}

const SWEEPS: Sweep[] = [
  {
    id: 'sin', label: 'sin x', f: Math.sin, d: Math.cos,
    fTex: 'f(x) = \\sin x', dTex: "f'(x) = \\cos x",
    fBounds: { x0: -6.9, x1: 6.9, y0: -2.3, y1: 2.3 }, dBounds: { x0: -6.9, x1: 6.9, y0: -2.3, y1: 2.3 },
    x0: -6.6, x1: 6.6,
  },
  {
    id: 'quad', label: 'x²/3 − 2', f: (x) => (x * x) / 3 - 2, d: (x) => (2 * x) / 3,
    fTex: 'f(x) = \\tfrac{x^2}{3} - 2', dTex: "f'(x) = \\tfrac{2x}{3}",
    fBounds: { x0: -5.9, x1: 5.9, y0: -3.4, y1: 8 }, dBounds: { x0: -5.9, x1: 5.9, y0: -4.4, y1: 4.4 },
    x0: -5.6, x1: 5.6,
  },
  {
    id: 'cubic', label: 'x³/4 − 3x/2', f: (x) => (x * x * x) / 4 - (3 * x) / 2, d: (x) => (3 * x * x) / 4 - 1.5,
    fTex: 'f(x) = \\tfrac{x^3}{4} - \\tfrac{3x}{2}', dTex: "f'(x) = \\tfrac{3x^2}{4} - \\tfrac{3}{2}",
    fBounds: { x0: -3.2, x1: 3.2, y0: -3, y1: 3 }, dBounds: { x0: -3.2, x1: 3.2, y0: -3, y1: 6 },
    x0: -3, x1: 3,
  },
  {
    id: 'bell', label: 'e^(−x²/4)', f: (x) => Math.exp(-(x * x) / 4), d: (x) => (-x / 2) * Math.exp(-(x * x) / 4),
    fTex: 'f(x) = \\mathrm{e}^{-x^2/4}', dTex: "f'(x) = -\\tfrac{x}{2}\\,\\mathrm{e}^{-x^2/4}",
    fBounds: { x0: -6.9, x1: 6.9, y0: -0.5, y1: 1.6 }, dBounds: { x0: -6.9, x1: 6.9, y0: -1.1, y1: 1.1 },
    x0: -6.6, x1: 6.6,
  },
]

const TRAIL = 18

/** The hero: a tangent line sweeping along a curve, next to the derivative it traces out. */
export function Hero({ onStart }: { onStart: () => void }) {
  const [sweepId, setSweepId] = useState(SWEEPS[0].id)
  const sweep = SWEEPS.find((item) => item.id === sweepId) ?? SWEEPS[0]
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed, setSpeed] = useState(1)
  const [readout, setReadout] = useState({ x: 0, y: 0, d: 1 })
  const speedRef = useRef(speed)
  speedRef.current = speed
  const motion = useRef({ x: -6.6, trail: [] as number[], trailAt: 0, readoutAt: 0 })

  const left = usePlotCanvas({ bounds: sweep.fBounds, draw: drawFunctionPanel })
  const right = usePlotCanvas({ bounds: sweep.dBounds, draw: drawDerivativePanel })

  // Changing the function restarts the sweep at the left edge.
  useEffect(() => {
    motion.current.x = sweep.x0
    motion.current.trail = []
  }, [sweep])

  // Only animate while the hero is on screen.
  const root = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!root.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0 })
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !visible) return
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0
      last = now
      const state = motion.current
      state.x += speedRef.current * dt
      if (state.x > sweep.x1) {
        state.x = sweep.x0
        state.trail = []
      }
      if (now - state.trailAt > 40) {
        state.trail.push(state.x)
        if (state.trail.length > TRAIL) state.trail.shift()
        state.trailAt = now
      }
      if (now - state.readoutAt > 90) {
        setReadout({ x: state.x, y: sweep.f(state.x), d: sweep.d(state.x) })
        state.readoutAt = now
      }
      left.api.redraw()
      right.api.redraw()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, visible, sweep, left.api, right.api])

  function drawFunctionPanel({ ctx, w, h, view, colors }: PlotCtx) {
    const state = motion.current
    const { trail, x } = state
    const y = sweep.f(x)
    const size = { w, h }
    const px = toPx(view, size, x)
    const py = toPy(view, size, y)
    // Ghosts of the tangent at recent positions: the sweep leaves an envelope behind.
    trail.forEach((tx, index) => {
      const m = sweep.d(tx)
      const ty = toPy(view, size, sweep.f(tx))
      const tpx = toPx(view, size, tx)
      drawSlopeLine(ctx, tpx, ty, m * view.sy / view.sx, w, colors.orange, ((index + 1) / trail.length) * 0.22)
    })
    plotFunction(ctx, sweep.f, { w, h }, view, { color: colors.ink, width: 2.2 })
    line(ctx, px, 0, px, h, colors.line3, 1, [4, 5])
    drawSlopeLine(ctx, px, py, sweep.d(x) * view.sy / view.sx, w, colors.orange, 1, 2.6)
    dot(ctx, px, py, 5, colors.orange, colors.paper, 2)
  }

  function drawDerivativePanel({ ctx, w, h, view, colors }: PlotCtx) {
    const x = motion.current.x
    const d = sweep.d(x)
    const size = { w, h }
    const px = toPx(view, size, x)
    const py = toPy(view, size, d)
    const axis = clamp(toPy(view, size, 0), 0, h)
    plotFunction(ctx, sweep.d, { w, h }, view, { color: colors.orange, width: 2.2 })
    line(ctx, px, 0, px, h, colors.line3, 1, [4, 5])
    // The bar from the axis to the curve is the slope of the tangent, read off.
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = colors.orange
    ctx.fillRect(px - 2, Math.min(axis, py), 4, Math.abs(py - axis))
    ctx.restore()
    dot(ctx, px, py, 5, colors.orange, colors.paper, 2)
  }

  const fixed = (value: number) => value.toFixed(2)

  return (
    <div className="hero" ref={root}>
      <div className="hero-copy">
        <p className="eyebrow">Offline-first notes for maths, code and chemistry</p>
        <h1>See the calculus. Then write it down.</h1>
        <p className="lead">
          Vord is a notebook where equations, programs and proofs live together. Type maths as plain text,
          highlight code properly, and keep every definition, theorem and proof in exam-ready blocks.
        </p>
        <div className="hero-actions">
          <button type="button" className="button primary" onClick={onStart}>Start a note</button>
          <a className="button" href="#derivatives">Explore the labs</a>
        </div>
        <ul className="hero-facts">
          <li><strong>Typing shortcuts</strong> — `a/b` becomes a fraction</li>
          <li><strong>KaTeX and CodeMirror</strong> inside your notes</li>
          <li><strong>Local first</strong> — IndexedDB in the browser, SQLite on desktop</li>
        </ul>
      </div>
      <div className="hero-plot">
        <div className="plot-row">
          <figure className="plot-card">
            <canvas ref={left.ref} className="plot" role="img" aria-label="A tangent line sweeping along the curve" />
            <figcaption><Tex>{sweep.fTex}</Tex></figcaption>
          </figure>
          <figure className="plot-card">
            <canvas ref={right.ref} className="plot" role="img" aria-label="The derivative, traced as the tangent moves" />
            <figcaption className="accent-orange"><Tex>{sweep.dTex}</Tex></figcaption>
          </figure>
        </div>
        <div className="plot-controls">
          <button type="button" className="icon-button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause the sweep' : 'Play the sweep'} title={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <Range label="Sweep speed" min={0.2} max={3} step={0.1} value={speed} onChange={setSpeed} format={(value) => `${value.toFixed(1)}×`} />
          <Select label="Function" value={sweepId} onChange={setSweepId} options={SWEEPS.map((item) => [item.id, item.label] as [string, string])} />
        </div>
        <div className="readout" aria-live="off">
          <span className="mono">x = {fixed(readout.x)}</span>
          <span className="mono">f(x) = {fixed(readout.y)}</span>
          <span className="mono accent-orange-text">f'(x) = {fixed(readout.d)}</span>
          <span className="hint mono">Scroll to zoom · drag to pan</span>
        </div>
      </div>
    </div>
  )
}

/** A line through (px, py) with the on-screen slope `slope`, drawn across the canvas. */
function drawSlopeLine(ctx: CanvasRenderingContext2D, px: number, py: number, slope: number, w: number, color: string, alpha: number, width = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.moveTo(0, py - slope * px)
  ctx.lineTo(w, py + slope * (w - px))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
}
