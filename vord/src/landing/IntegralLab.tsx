import { useEffect, useMemo, useRef, useState } from 'react'
import { accumulationTable, clamp, easeOutCubic, riemannSum, sliceHeight, tableValue, type Fn, type RiemannMethod } from './calculus'
import { dot, halo, line, plotFunction } from './draw'
import { Range, Select } from './Controls'
import { toPx, toPy, type Bounds } from './plot'
import { Glossary, Tex, type Term } from './Tex'
import { usePlotCanvas, type PlotCtx } from './usePlotCanvas'

interface Sample {
  id: string
  label: string
  tex: string
  f: Fn
  /** An antiderivative, used for the exact area and the accumulation curve. */
  F: Fn
  a: number
  b: number
  bounds: Bounds
}

const SAMPLES: Sample[] = [
  {
    id: 'quad', label: 'x²/2 + 1', tex: 'f(x) = \\tfrac{x^2}{2} + 1',
    f: (x) => (x * x) / 2 + 1, F: (x) => (x * x * x) / 6 + x, a: -2, b: 2,
    bounds: { x0: -3.3, x1: 3.3, y0: -1.2, y1: 6.2 },
  },
  {
    id: 'sin', label: 'sin x + 3/2', tex: 'f(x) = \\sin x + \\tfrac{3}{2}',
    f: (x) => Math.sin(x) + 1.5, F: (x) => 1.5 * x - Math.cos(x), a: 0, b: 6,
    bounds: { x0: -0.9, x1: 7.3, y0: -0.7, y1: 3.6 },
  },
]

const METHODS: [RiemannMethod, string][] = [['left', 'Left'], ['mid', 'Midpoint'], ['right', 'Right'], ['trap', 'Trapezoid']]
const MAX_N = 80
const FILL_SECONDS = 0.55

const TERMS: Record<string, Term> = {
  int: { name: '∫ — the definite integral', meaning: 'The signed area between the curve and the x-axis, from a to b.' },
  lo: { name: 'a — lower bound', meaning: 'Where the area starts. Drag the a marker on the axis to move it.' },
  hi: { name: 'b — upper bound', meaning: 'Where the area ends.' },
  el: { name: 'f(x) dx — a thin strip', meaning: 'A slice of the region: height f(x), width dx. The integral adds up infinitely many of them.' },
  lim: { name: 'lim n → ∞', meaning: 'Refine the partition forever: as n grows, the rectangles fill the region exactly.' },
  sum: { name: 'Σ — the Riemann sum', meaning: 'Add up the areas of all n rectangles. That sum is the number shown as S_n.' },
  sample: { name: 'x_i* — the sample point', meaning: 'Where slice i is measured: its left edge, midpoint or right edge.' },
  dx: { name: 'Δx = (b − a) / n', meaning: 'The width of each slice. Drag the n slider: more slices, thinner slices.' },
}

export function IntegralLab() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id)
  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0]
  const [a, setA] = useState(sample.a)
  const [b, setB] = useState(sample.b)
  const [n, setN] = useState(8)
  const [method, setMethod] = useState<RiemannMethod>('mid')
  const [x, setX] = useState(sample.b)
  const xRef = useRef(x)
  xRef.current = x
  const motion = useRef({ nShown: 8, fill: 1, stateAt: 0 })
  const running = useRef(false)

  const low = Math.ceil(sample.bounds.x0)
  const high = Math.floor(sample.bounds.x1)

  function chooseSample(id: string) {
    const next = SAMPLES.find((item) => item.id === id) ?? SAMPLES[0]
    setSampleId(next.id)
    setA(next.a)
    setB(next.b)
    setX(next.b)
  }

  // The accumulation curve, from a table of exact integrals so dragging stays smooth.
  const table = useMemo(() => accumulationTable(sample.f, a, sample.bounds.x0, sample.bounds.x1), [sample, a])
  const accBounds = useMemo<Bounds>(() => {
    let lo = 0
    let hi = 0
    for (const y of table.ys) { lo = Math.min(lo, y); hi = Math.max(hi, y) }
    const pad = Math.max(0.6, (hi - lo) * 0.15)
    return { x0: sample.bounds.x0, x1: sample.bounds.x1, y0: lo - pad, y1: hi + pad }
  }, [table, sample])
  const F = (value: number) => tableValue(table, value)

  const left = usePlotCanvas({
    bounds: sample.bounds,
    draw: drawArea,
    grab: (p) => {
      const size = left.api.size()
      const view = left.api.getView()
      if (!view) return null
      const pa = toPx(view, size, a)
      const pb = toPx(view, size, b)
      const axis = clamp(toPy(view, size, 0), 0, size.h)
      if (Math.abs(p.px - pa) < 14 && Math.abs(p.py - axis) < 18) {
        return { move: (q) => setA(clamp(Math.round(q.x * 10) / 10, low, b - 0.1)) }
      }
      if (Math.abs(p.px - pb) < 14 && Math.abs(p.py - axis) < 18) {
        return { move: (q) => setB(clamp(Math.round(q.x * 10) / 10, a + 0.1, high)) }
      }
      // Dragging inside the region moves the accumulation point x.
      return { move: (q) => setX(clamp(q.x, a, b)) }
    },
    hover: (p) => {
      if (!p) return
      const next = clamp(p.x, a, b)
      if (next === xRef.current) return
      xRef.current = next
      left.api.redraw()
      right.api.redraw()
      const now = performance.now()
      if (now - motion.current.stateAt > 60) { setX(next); motion.current.stateAt = now }
    },
  })
  const right = usePlotCanvas({ bounds: accBounds, draw: drawAccumulation })

  // Bounds or method changed: the rectangles rise again from the axis.
  useEffect(() => {
    motion.current.fill = 0
    motion.current.nShown = n
  }, [a, b, method, sample]) // eslint-disable-line react-hooks/exhaustive-deps

  // Animate until the partition has re-fitted and the fill has finished.
  useEffect(() => {
    if (running.current) return
    running.current = true
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      const state = motion.current
      const dt = last ? (now - last) / 1000 : 0
      last = now
      state.nShown += (n - state.nShown) * (1 - Math.exp(-dt * 14))
      state.fill = Math.min(1, state.fill + dt / FILL_SECONDS)
      left.api.redraw()
      right.api.redraw()
      if (Math.abs(n - state.nShown) > 0.004 || state.fill < 1) raf = requestAnimationFrame(tick)
      else { state.nShown = n; running.current = false; left.api.redraw() }
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); running.current = false }
  }, [n, a, b, method, sample])


  function drawArea({ ctx, w, h, view, colors }: PlotCtx) {
    const size = { w, h }
    const axis = toPy(view, size, 0)
    const pa = toPx(view, size, a)
    const pb = toPx(view, size, b)

    // The exact region, then the part already accumulated up to x.
    const region = (from: number, to: number, color: string, alpha: number) => {
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(toPx(view, size, from), axis)
      const steps = 160
      for (let i = 0; i <= steps; i++) {
        const t = from + ((to - from) * i) / steps
        ctx.lineTo(toPx(view, size, t), toPy(view, size, sample.f(t)))
      }
      ctx.lineTo(toPx(view, size, to), axis)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    region(a, b, colors.green, 0.1)
    const point = xRef.current
    if (point > a) region(a, point, colors.green, 0.14)

    // Rectangles: nShown eases towards n, so the partition re-fits smoothly while dragging.
    const { nShown, fill } = motion.current
    const count = Math.max(1, Math.ceil(nShown))
    const width = (b - a) / nShown
    const stagger = Math.min(0.012, 0.3 / count)
    for (let i = 0; i < count; i++) {
      const x0 = a + i * width
      const x1 = Math.min(b, x0 + width)
      if (x1 <= x0) continue
      const progress = easeOutCubic(clamp((fill * FILL_SECONDS - i * stagger) / 0.35, 0, 1))
      if (progress <= 0) continue
      const leftEdge = toPx(view, size, x0)
      const rightEdge = toPx(view, size, x1)
      const height = sliceHeight(sample.f, x0, x1, method) * progress
      const top = toPy(view, size, height)
      ctx.beginPath()
      if (method === 'trap') {
        const y0 = axis + (toPy(view, size, sample.f(x0)) - axis) * progress
        const y1 = axis + (toPy(view, size, sample.f(x1)) - axis) * progress
        ctx.moveTo(leftEdge, y0)
        ctx.lineTo(rightEdge, y1)
        ctx.lineTo(rightEdge, axis)
        ctx.lineTo(leftEdge, axis)
      } else {
        ctx.rect(leftEdge, Math.min(axis, top), rightEdge - leftEdge, Math.abs(top - axis))
      }
      ctx.fillStyle = height >= 0 ? colors.green : colors.red
      ctx.globalAlpha = 0.38
      ctx.fill()
      ctx.globalAlpha = 0.7
      ctx.strokeStyle = height >= 0 ? colors.green : colors.red
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    plotFunction(ctx, sample.f, size, view, { color: colors.ink, width: 2.2 })

    // Accumulation point x, and the a and b handles on the axis.
    const px = toPx(view, size, point)
    line(ctx, px, 0, px, h, colors.green, 1.5, [5, 4])
    dot(ctx, px, toPy(view, size, sample.f(point)), 5, colors.green, colors.paper, 2)
    dot(ctx, pa, axis, 5.5, colors.ink, colors.paper, 2)
    dot(ctx, pb, axis, 5.5, colors.ink, colors.paper, 2)
    halo(ctx, 'a', pa, clamp(axis + 14, 12, h - 6), colors, 'center')
    halo(ctx, 'b', pb, clamp(axis + 14, 12, h - 6), colors, 'center')
    halo(ctx, 'x', px, clamp(axis - 10, 10, h - 12), colors, 'center')
  }

  function drawAccumulation({ ctx, w, h, view, colors }: PlotCtx) {
    const size = { w, h }
    const point = xRef.current
    const value = F(point)
    const px = toPx(view, size, point)
    const py = toPy(view, size, value)
    const axis = clamp(toPy(view, size, 0), 0, h)
    plotFunction(ctx, F, size, view, { color: colors.green, width: 2.2 })
    line(ctx, 0, py, w, py, colors.line3, 1, [4, 5])
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = colors.green
    ctx.fillRect(px - 2, Math.min(axis, py), 4, Math.abs(py - axis))
    ctx.restore()
    dot(ctx, px, py, 6, colors.green, colors.paper, 2.2)
    const text = `F(x) = ${value.toFixed(2)}`
    const flip = px + 12 + ctx.measureText(text).width * 0.75 > w
    halo(ctx, text, flip ? px - 10 : px + 10, clamp(py - 12, 12, h - 12), colors, flip ? 'right' : 'left')
  }

  const sum = useMemo(() => riemannSum(sample.f, a, b, n, method), [sample, a, b, n, method])
  const exact = sample.F(b) - sample.F(a)
  const width = (b - a) / n

  return (
    <div className="lab">
      <div className="lab-intro">
        <p className="eyebrow accent-green-text">Lab 2 · Integral</p>
        <h2>Slice it. Add it up.</h2>
        <p className="prose">
          The area under a curve is the limit of rectangle sums. Drag the partition slider and watch the
          rectangles re-fit; drag across the region to move <Tex>{'x'}</Tex>, and the right panel plots how much area has piled up.
        </p>
        <div className="formula card">
          <Glossary
            tex={'\\htmlData{term=int}{\\int}_{\\htmlData{term=lo}{a}}^{\\htmlData{term=hi}{b}} \\htmlData{term=el}{f(x)\\,dx} = \\htmlData{term=lim}{\\lim_{n \\to \\infty}} \\htmlData{term=sum}{\\sum_{i=1}^{n}} \\htmlData{term=sample}{f(x_i^*)}\\,\\htmlData{term=dx}{\\Delta x}'}
            terms={TERMS}
          />
          <div className="live">
            <span className="mono accent-green-text"><Tex>{`S_{${n}} = ${sum.toFixed(3)}`}</Tex></span>
            <span className="mono"><Tex>{`\\int_{${a}}^{${b}} = ${exact.toFixed(3)}`}</Tex></span>
            <span className="mono muted">error {Math.abs(sum - exact).toFixed(3)}</span>
            <span className="mono muted"><Tex>{`\\Delta x = ${width.toFixed(3)}`}</Tex></span>
          </div>
        </div>
      </div>
      <div className="lab-plot">
        <div className="plot-row">
          <figure className="plot-card">
            <canvas ref={left.ref} className="plot" role="img" aria-label="Riemann rectangles under the curve between a and b" />
            <figcaption><Tex>{sample.tex}</Tex> <span className="mono hint">drag a, b or x</span></figcaption>
          </figure>
          <figure className="plot-card">
            <canvas ref={right.ref} className="plot" role="img" aria-label="The accumulated area from a to x" />
            <figcaption className="accent-green"><Tex>{'F(x) = \\int_a^x f(t)\\,dt'}</Tex> <span className="mono hint">area so far</span></figcaption>
          </figure>
        </div>
        <div className="plot-controls wrap">
          <Range label="Partition n" min={1} max={MAX_N} step={1} value={n} onChange={setN} format={(value) => String(value)} wide />
          <Select label="Samples" value={method} onChange={setMethod} options={METHODS} />
          <Range label="a" min={low} max={b - 0.1} step={0.1} value={a} onChange={setA} format={(value) => value.toFixed(1)} />
          <Range label="b" min={a + 0.1} max={high} step={0.1} value={b} onChange={setB} format={(value) => value.toFixed(1)} />
          <Range label="x" min={a} max={b} step={0.02} value={x} onChange={setX} />
          <Select label="Function" value={sampleId} onChange={chooseSample} options={SAMPLES.map((item) => [item.id, item.label] as [string, string])} />
          <span className="mono muted"><Tex>{`F(${x.toFixed(2)}) = ${F(x).toFixed(3)}`}</Tex></span>
        </div>
      </div>
      <div className="proof-side">
        <p className="prose">
          The right panel is the <em>accumulation function</em> <Tex>{'F(x) = \\int_a^x f(t)\\,dt'}</Tex>:
          the area gathered so far. Where <Tex>{'f'}</Tex> is tall the area piles up quickly, so <Tex>{'F'}</Tex> climbs steeply;
          its slope at every point is <Tex>{'f(x)'}</Tex>. That is the Fundamental Theorem of Calculus.
        </p>
        <ul className="ticks">
          <li><strong>Midpoint and trapezoid</strong> rules converge faster than left or right sums for the same n.</li>
          <li><strong>Halve the error</strong> by doubling n for left/right sums; midpoint gains a factor of 4.</li>
          <li><strong>Signed area:</strong> below the axis counts negative.</li>
        </ul>
      </div>
    </div>
  )
}
