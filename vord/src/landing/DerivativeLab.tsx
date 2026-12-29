import { Eraser } from 'lucide-react'
import { useRef, useState } from 'react'
import { clamp, tangent } from './calculus'
import { Check, Range } from './Controls'
import { dot, halo, line, plotFunction } from './draw'
import type { Bounds } from './plot'
import { toPx, toPy } from './plot'
import { ProofStepper, type ProofStep } from './ProofStepper'
import { Glossary, Tex, type Term } from './Tex'
import { usePlotCanvas, type PlotCtx } from './usePlotCanvas'

/** f(x) = x³ − 3x and its derivative, drawn on the same x range so the two panels line up. */
const f = (x: number) => x * x * x - 3 * x
const df = (x: number) => 3 * x * x - 3
const A_LIMIT = 2.2
const BOUNDS: Bounds = { x0: -2.9, x1: 2.9, y0: -3.4, y1: 3.4 }
const D_BOUNDS: Bounds = { x0: -2.9, x1: 2.9, y0: -4, y1: 13 }

const TERMS: Record<string, Term> = {
  lim: { name: 'lim h → 0', meaning: 'Shrink the step h towards nothing. The secant through a and a + h turns into the tangent at a.' },
  rise: { name: 'f(a + h) − f(a)', meaning: 'The rise: how much the output changes when the input moves from a to a + h.' },
  run: { name: 'h', meaning: 'The run: a small step along the x-axis away from a.' },
  point: { name: 'a', meaning: 'The point where the slope is measured. Drag the orange point to move it.' },
}

const PROOF: { tex: string; note: string; a: number; h: number }[] = [
  {
    tex: "f'(a) = \\htmlData{term=lim}{\\lim_{h \\to 0}} \\frac{\\htmlData{term=rise}{f(a+h) - f(a)}}{\\htmlData{term=run}{h}}",
    note: 'Start from the definition: the slope of the tangent is the limit of secant slopes as the step shrinks.',
    a: 0.6, h: 1.2,
  },
  {
    tex: '\\frac{f(a+h) - f(a)}{h} = \\frac{(a+h)^3 - 3(a+h) - a^3 + 3a}{h}',
    note: 'Substitute f(x) = x³ − 3x and write out the numerator.',
    a: 0.6, h: 0.8,
  },
  {
    tex: '\\frac{3a^2 h + 3a h^2 + h^3 - 3h}{h} = 3a^2 + 3ah + h^2 - 3',
    note: 'Expand, collect like terms and cancel h (h ≠ 0).',
    a: 0.6, h: 0.45,
  },
  {
    tex: "f'(a) = \\htmlData{term=lim}{\\lim_{h \\to 0}} (3a^2 + 3ah + h^2 - 3) = 3a^2 - 3",
    note: 'Let h → 0: the dashed secant turns into the orange tangent.',
    a: 0.6, h: 0.001,
  },
  {
    tex: "f'(1) = 3(1)^2 - 3 = 0",
    note: 'A check: at x = 1 the tangent is flat, a stationary point.',
    a: 1, h: 0,
  },
]

const signed = (value: number) => `${value < 0 ? '-' : '+'} ${Math.abs(value).toFixed(2)}`

export function DerivativeLab() {
  const [a, setA] = useState(0.9)
  const [h, setH] = useState(0.8)
  const [reveal, setReveal] = useState(false)
  const [traced, setTraced] = useState(0)
  const visited = useRef(new Uint8Array(Math.round(A_LIMIT * 2 * 40) + 1))

  function mark(x: number) {
    const grid = visited.current
    const index = Math.round((clamp(x, -A_LIMIT, A_LIMIT) + A_LIMIT) * 40)
    if (!grid[index]) {
      grid[index] = 1
      setTraced(grid.reduce((sum, flag) => sum + flag, 0))
    }
  }

  const left = usePlotCanvas({
    bounds: BOUNDS,
    draw: drawFunction,
    grab: (p) => {
      const at = left.api.screen(a, f(a))
      if (Math.hypot(p.px - at.px, p.py - at.py) > 22) return null
      return { move: (q) => { const x = clamp(q.x, -A_LIMIT, A_LIMIT); setA(x); mark(x) } }
    },
    cursor: (p) => {
      const at = left.api.screen(a, f(a))
      return Math.hypot(p.px - at.px, p.py - at.py) > 22 ? 'grab' : 'ew-resize'
    },
  })
  const right = usePlotCanvas({ bounds: D_BOUNDS, draw: drawDerivative })

  function drawFunction({ ctx, w, h, view, colors }: PlotCtx) {
    const size = { w, h }
    const px = toPx(view, size, a)
    const py = toPy(view, size, f(a))
    plotFunction(ctx, f, size, view, { color: colors.ink, width: 2.2 })
    line(ctx, px, 0, px, h, colors.line3, 1, [4, 5])

    if (h > 0.001) {
      // Secant through a and a + h.
      const secant = (f(a + h) - f(a)) / h
      const hx = toPx(view, size, a + h)
      const hy = toPy(view, size, f(a + h))
      line(ctx, 0, py - (secant * view.sy / view.sx) * px, w, py + (secant * view.sy / view.sx) * (w - px), colors.ink, 1.5, [6, 6])
      dot(ctx, hx, hy, 4.5, colors.paper, colors.ink, 1.8)
      halo(ctx, 'a + h', hx, hy - 14, colors)
    }
    // Tangent and the slope triangle: run 1, rise f'(a).
    const { m } = tangent(f, a)
    const screenSlope = m * view.sy / view.sx
    line(ctx, 0, py - screenSlope * px, w, py + screenSlope * (w - px), colors.orange, 2.6)
    const runPx = view.sx
    const risePx = -m * view.sy
    line(ctx, px, py, px + runPx, py, colors.orange, 1, [3, 3])
    line(ctx, px + runPx, py, px + runPx, py + risePx, colors.orange, 1, [3, 3])
    halo(ctx, '1', px + runPx / 2, py + (risePx < 0 ? 12 : -12), colors, 'center')
    halo(ctx, "f'(a)", px + runPx + 6, py + risePx / 2, colors, 'left')
    halo(ctx, 'a', px - 6, clamp(toPy(view, size, 0) - 10, 12, h - 12), colors, 'right')

    ctx.save()
    ctx.globalAlpha = 0.2
    ctx.fillStyle = colors.orange
    ctx.beginPath()
    ctx.arc(px, py, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    dot(ctx, px, py, 7, colors.orange, colors.paper, 2.2)
  }

  function drawDerivative({ ctx, w, h, view, colors }: PlotCtx) {
    const size = { w, h }
    const m = df(a)
    const px = toPx(view, size, a)
    const py = toPy(view, size, m)
    if (reveal) plotFunction(ctx, df, size, view, { color: colors.ink, width: 2, alpha: 0.45 })
    // The trace the user has drawn by dragging: every visited point, as its slope.
    visited.current.forEach((flag, index) => {
      if (!flag) return
      const x = index / 40 - A_LIMIT
      dot(ctx, toPx(view, size, x), toPy(view, size, df(x)), 2.6, colors.orange, colors.orange, 0)
    })
    line(ctx, px, 0, px, h, colors.line3, 1, [4, 5])
    const axis = clamp(toPy(view, size, 0), 0, h)
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = colors.orange
    ctx.fillRect(px - 2, Math.min(axis, py), 4, Math.abs(py - axis))
    ctx.restore()
    dot(ctx, px, py, 6, colors.orange, colors.paper, 2.2)
    halo(ctx, `slope ${m.toFixed(2)}`, px + 10, clamp(Math.abs(py - axis) < 16 ? py - 16 : py, 12, h - 12), colors, 'left')
  }

  const secantSlope = (f(a + h) - f(a)) / h
  const m = df(a)
  const tangentTex = `y = ${signed(m)}\\,(x ${a < 0 ? '+' : '-'} ${Math.abs(a).toFixed(2)}) ${signed(f(a))}`
  const coverage = Math.round((traced / visited.current.length) * 100)

  return (
    <div className="lab">
      <div className="lab-intro">
        <p className="eyebrow accent-orange-text">Lab 1 · Derivative</p>
        <h2>Drag the point. Watch the slope.</h2>
        <p className="prose">
          The derivative at a point is the slope of the tangent there. Drag the orange point along
          <Tex>{' f(x) = x^3 - 3x '}</Tex>
          and read the slope off the bar on the right. Keep dragging and the dots draw the derivative for you.
        </p>
        <div className="formula card">
          <Glossary tex={PROOF[0].tex} terms={TERMS} />
          <div className="live">
            <span className="mono">secant slope {h > 0.001 ? `= ${secantSlope.toFixed(2)}` : '(h = 0)'}</span>
            <span className="mono accent-orange-text">tangent slope = {m.toFixed(2)}</span>
            <span className="equation"><Tex>{tangentTex}</Tex></span>
          </div>
        </div>
      </div>
      <div className="lab-plot">
        <div className="plot-row">
          <figure className="plot-card">
            <canvas ref={left.ref} className="plot" role="img" aria-label="The curve with a draggable point and its tangent" />
            <figcaption><Tex>{'f(x) = x^3 - 3x'}</Tex> <span className="mono hint">drag the orange point</span></figcaption>
          </figure>
          <figure className="plot-card">
            <canvas ref={right.ref} className="plot" role="img" aria-label="The slope at the dragged point, traced as dots" />
            <figcaption className="accent-orange"><Tex>{"f'(x) = 3x^2 - 3"}</Tex> <span className="mono hint">your trace</span></figcaption>
          </figure>
        </div>
        <div className="plot-controls">
          <Range label="Point a" min={-A_LIMIT} max={A_LIMIT} step={0.01} value={a} onChange={(x) => { setA(x); mark(x) }} />
          <Range label="Step h" min={0} max={1.5} step={0.01} value={h} onChange={setH} />
          <Check label="Show f′(x) curve" checked={reveal} onChange={setReveal} />
          <button type="button" className="button small" onClick={() => { visited.current.fill(0); setTraced(0) }} disabled={!traced}>
            <Eraser size={14} /> Clear trace
          </button>
          <span className="mono muted">{coverage}% traced</span>
        </div>
      </div>
      <div className="lab-proof">
        <ProofStepper title="Differentiate x³ − 3x from first principles" steps={PROOF.map(({ tex, note }) => ({ tex, note }))} onStep={(step) => {
          const scene = PROOF[step]
          setA(scene.a)
          setH(scene.h)
          mark(scene.a)
          if (step >= 3) setReveal(true)
        }} />
        <div className="proof-side">
          <p className="prose">
            Each step of the proof moves the picture: the dashed secant closes in on the orange tangent as <Tex>{'h \\to 0'}</Tex>.
            Try it yourself: set <Tex>{'a = -1'}</Tex> and check that <Tex>{"f'(-1) = 0"}</Tex> too.
          </p>
          <ul className="ticks">
            <li><strong>Slope zero</strong> at <Tex>{'x = \\pm 1'}</Tex>: stationary points.</li>
            <li><strong>Slope positive</strong> where the curve rises, negative where it falls.</li>
            <li><strong>The derivative</strong> <Tex>{"f'(x) = 3x^2 - 3"}</Tex> is itself a curve: a parabola.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
