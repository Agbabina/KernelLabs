import { useEffect, useMemo, useRef, useState } from 'react'
import { clamp, largestDelta } from './calculus'
import { Check, Range, Select } from './Controls'
import { dot, fillBand, halo, line, plotFunction } from './draw'
import { toPx, toPy, type Bounds } from './plot'
import { ProofStepper, type ProofStep } from './ProofStepper'
import { Glossary, Tex, type Term } from './Tex'
import { usePlotCanvas, type PlotCtx } from './usePlotCanvas'

interface Example {
  id: string
  label: string
  tex: string
  f: (x: number) => number
  a: number
  L: number
  /** The function is undefined at a, but the limit still exists. */
  hole: boolean
  bounds: Bounds
  maxDelta: number
  eps: number
}

const EXAMPLES: Example[] = [
  {
    id: 'linear', label: '2x + 1 at x = 1', tex: '\\lim_{x \\to 1} (2x + 1) = 3',
    f: (x) => 2 * x + 1, a: 1, L: 3, hole: false,
    bounds: { x0: -1.7, x1: 3.7, y0: -3.5, y1: 10.5 }, maxDelta: 1.7, eps: 1,
  },
  {
    id: 'square', label: 'x² at x = 1', tex: '\\lim_{x \\to 1} x^2 = 1',
    f: (x) => x * x, a: 1, L: 1, hole: false,
    bounds: { x0: -1, x1: 3, y0: -1.5, y1: 6.5 }, maxDelta: 1, eps: 0.8,
  },
  {
    id: 'hole', label: '(x³ − 1)/(x − 1) at x = 1', tex: '\\lim_{x \\to 1} \\frac{x^3 - 1}{x - 1} = 3',
    f: (x) => (x * x * x - 1) / (x - 1), a: 1, L: 3, hole: true,
    bounds: { x0: -0.7, x1: 2.7, y0: -1, y1: 8 }, maxDelta: 1.4, eps: 0.75,
  },
]

const EPS_MIN = 0.05
const EPS_MAX = 2.5
const FLASH_MS = 520

const TERMS: Record<string, Term> = {
  eps: { name: 'ε — the tolerance', meaning: 'How close f(x) must stay to L. The orange band is L ± ε. Drag its handle to tighten it.' },
  delta: { name: 'δ — the response', meaning: 'How close x must be to a. The green band is a ± δ. The proof must find a δ for every ε.' },
  limit: { name: 'L — the limit', meaning: 'The value f(x) approaches as x → a. The function need not even be defined at a.' },
  approach: { name: 'x → a', meaning: 'x gets closer to a without reaching it: 0 < |x − a|.' },
}

const PROOF: ProofStep[] = [
  { tex: '\\textbf{Claim.}\\ \\lim_{x \\to 1} (2x + 1) = 3', note: 'We must find, for every ε > 0, a δ > 0 making |f(x) − 3| < ε whenever 0 < |x − 1| < δ.' },
  { tex: '\\text{Let } \\varepsilon > 0 \\text{ be given.}', note: 'The orange band appears: the target height 3, with a tolerance of ε on each side.' },
  { tex: '\\text{Choose } \\delta = \\varepsilon / 2.', note: 'The green band snaps to the widest window that keeps the curve inside the band, and flashes to confirm.' },
  { tex: '\\text{Suppose } 0 < |x - 1| < \\delta.', note: 'Look only at x inside the green window, apart from 1 itself.' },
  { tex: '|(2x + 1) - 3| = |2x - 2| = 2|x - 1| < 2\\delta = \\varepsilon.', note: 'For those x the curve really does stay in the orange band.' },
  { tex: '\\text{Hence } \\lim_{x \\to 1} (2x + 1) = 3. \\qquad \\blacksquare', note: 'Every ε has its δ, so the limit is 3. Try a smaller ε in the tool: δ shrinks to ε/2 every time.' },
]

export function LimitLab() {
  const [exampleId, setExampleId] = useState(EXAMPLES[0].id)
  const example = EXAMPLES.find((item) => item.id === exampleId) ?? EXAMPLES[0]
  const [eps, setEps] = useState(example.eps)
  const [auto, setAuto] = useState(true)
  const [freeDelta, setFreeDelta] = useState(example.maxDelta)
  const [scene, setScene] = useState<number | null>(null)
  const [flash, setFlash] = useState(0)
  const motion = useRef({ delta: example.maxDelta, settled: true, flashAt: 0, started: false })

  function choose(id: string) {
    const next = EXAMPLES.find((item) => item.id === id) ?? EXAMPLES[0]
    setExampleId(next.id)
    setEps(next.eps)
    setFreeDelta(next.maxDelta)
    setScene(null)
  }

  // δ snaps to the widest window that works; in manual mode the user's δ is used instead.
  const target = useMemo(
    () => (auto || scene !== null) ? largestDelta(example.f, example.a, example.L, eps, example.maxDelta) : freeDelta,
    [example, eps, auto, scene, freeDelta],
  )
  const works = useMemo(
    () => largestDelta(example.f, example.a, example.L, eps, example.maxDelta) + 1e-3 >= target,
    [example, eps, target],
  )

  const plot = usePlotCanvas({
    bounds: example.bounds,
    draw: drawTool,
    grab: (p) => {
      const size = plot.api.size()
      const view = plot.api.getView()
      if (!view) return null
      const axis = toPx(view, size, 0)
      const { a, L } = example
      for (const y of [L + eps, L - eps]) {
        if (Math.hypot(p.px - axis, p.py - toPy(view, size, y)) < 20) {
          return {
            move: (q) => { setScene(null); setAuto(true); setEps(clamp(Math.round(Math.abs(q.y - L) * 20) / 20, EPS_MIN, EPS_MAX)) },
          }
        }
      }
      if (auto || scene !== null) return null
      const base = clamp(toPy(view, size, 0), 0, size.h)
      for (const x of [a + motion.current.delta, a - motion.current.delta]) {
        if (Math.abs(p.px - toPx(view, size, x)) < 16 && Math.abs(p.py - base) < 18) {
          return { move: (q) => setFreeDelta(clamp(Math.round(Math.abs(q.x - a) * 100) / 100, 0.02, example.maxDelta)) }
        }
      }
      return null
    },
    cursor: (p) => {
      const size = plot.api.size()
      const view = plot.api.getView()
      if (!view) return 'grab'
      const axis = toPx(view, size, 0)
      const nearEps = [example.L + eps, example.L - eps].some((y) => Math.hypot(p.px - axis, p.py - toPy(view, size, y)) < 20)
      if (nearEps) return 'ns-resize'
      if (auto || scene !== null) return 'grab'
      const base = clamp(toPy(view, size, 0), 0, size.h)
      const nearDelta = [example.a + motion.current.delta, example.a - motion.current.delta]
        .some((x) => Math.abs(p.px - toPx(view, size, x)) < 16 && Math.abs(p.py - base) < 18)
      return nearDelta ? 'ew-resize' : 'grab'
    },
  })
  // δ chases its target with a spring and flashes when it arrives.
  useEffect(() => {
    const state = motion.current
    if (!state.started) { state.delta = target; state.settled = true; state.started = true }
    else if (state.delta !== target) state.settled = false
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0
      last = now
      if (!state.settled) {
        state.delta += (target - state.delta) * (1 - Math.exp(-dt * 11))
        if (Math.abs(state.delta - target) < example.maxDelta * 0.002) {
          state.delta = target
          state.settled = true
          if (auto || scene !== null) { state.flashAt = now; setFlash((count) => count + 1) }
        }
      }
      plot.api.redraw()
      if (!state.settled || now - state.flashAt < FLASH_MS) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, example, auto, scene])


  function drawTool({ ctx, w, h, view, colors, frame }: PlotCtx) {
    const size = { w, h }
    const { a, L, f } = example
    const delta = motion.current.delta
    const flashAge = (frame.now - motion.current.flashAt) / FLASH_MS
    const show = {
      eps: scene === null || scene >= 1,
      delta: scene === null || scene >= 2,
      curve: scene === null || scene >= 4,
    }
    const axisX = toPx(view, size, 0)
    const axisY = toPy(view, size, 0)

    if (show.eps) {
      fillBand(ctx, size, view, { axis: 'y', from: L - eps, to: L + eps }, colors.orange, 0.1)
      for (const y of [L + eps, L - eps]) line(ctx, 0, toPy(view, size, y), w, toPy(view, size, y), colors.orange, 1.2, [6, 5])
      halo(ctx, 'L + ε', w - 6, clamp(toPy(view, size, L + eps) - 9, 10, h - 10), colors, 'right')
      halo(ctx, 'L − ε', w - 6, clamp(toPy(view, size, L - eps) + 11, 10, h - 10), colors, 'right')
      halo(ctx, 'L', clamp(axisX - 6, 14, w - 4), clamp(toPy(view, size, L), 10, h - 10), colors, 'right')
    }
    if (show.delta) {
      const glow = flashAge < 1 ? 1 - flashAge : 0
      fillBand(ctx, size, view, { axis: 'x', from: a - delta, to: a + delta }, colors.green, 0.12 + glow * 0.3)
      for (const x of [a + delta, a - delta]) {
        line(ctx, toPx(view, size, x), 0, toPx(view, size, x), h, colors.green, 1.6 + glow * 2)
      }
      halo(ctx, 'a + δ', clamp(toPx(view, size, a + delta) + 6, 10, w - 10), clamp(axisY - 10, 10, h - 10), colors, 'left')
      halo(ctx, 'a − δ', clamp(toPx(view, size, a - delta) - 6, 10, w - 10), clamp(axisY - 10, 10, h - 10), colors, 'right')
      halo(ctx, 'a', clamp(toPx(view, size, a), 14, w - 4), clamp(axisY + 27, 12, h - 8), colors, 'center')
    }

    // The curve; inside the δ window it is drawn thick, orange where it stays in the ε band and red where it escapes.
    plotFunction(ctx, f, size, view, { color: colors.ink, width: 2.2 })
    if (show.curve) {
      const step = Math.max(2 / view.sx, (2 * delta) / 2000)
      const orange = new Path2D()
      const red = new Path2D()
      for (let x = a - delta; x < a + delta; x += step) {
        const qx = x + step
        const y0 = f(x)
        const y1 = f(qx)
        if (!Number.isFinite(y0) || !Number.isFinite(y1)) continue
        if (Math.abs(x - a) < step / 2 && Math.abs(qx - a) < step / 2) continue
        const path = Math.abs((y0 + y1) / 2 - L) < eps ? orange : red
        path.moveTo(toPx(view, size, x), toPy(view, size, y0))
        path.lineTo(toPx(view, size, qx), toPy(view, size, y1))
      }
      ctx.save()
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.strokeStyle = colors.orange
      ctx.stroke(orange)
      ctx.strokeStyle = colors.red
      ctx.stroke(red)
      ctx.restore()
    }

    // The point (a, L): hollow when f is undefined there.
    const ax = toPx(view, size, a)
    const ay = toPy(view, size, L)
    dot(ctx, ax, ay, 5, colors.paper, example.hole ? colors.ink : colors.orange, example.hole ? 1.8 : 2.6)
    halo(ctx, example.hole ? 'f(1) undefined' : '(a, L)', ax + 10, clamp(ay - 10, 12, h - 12), colors, 'left')

    if (show.eps) {
      for (const y of [L + eps, L - eps]) dot(ctx, axisX, toPy(view, size, y), 7, colors.orange, colors.paper, 2.2)
    }
    if (show.delta && !auto && scene === null) {
      for (const x of [a + delta, a - delta]) dot(ctx, toPx(view, size, x), axisY, 7, colors.green, colors.paper, 2.2)
    }
  }

  const shownDelta = auto || scene !== null ? target : freeDelta

  return (
    <div className="lab">
      <div className="lab-intro">
        <p className="eyebrow">Lab 3 · Limits</p>
        <h2>Drag ε. δ answers.</h2>
        <p className="prose">
          <Tex>{example.tex}</Tex> means: for every tolerance <Tex>{'\\varepsilon'}</Tex> in the output there is a window
          <Tex>{'\\delta'}</Tex> around the input that keeps the curve inside the band. Drag the orange handle and
          watch <Tex>{'\\delta'}</Tex> snap to the widest window that works.
        </p>
        <div className="formula card">
          <div className="formula-lines">
            <Glossary tex={'\\htmlData{term=approach}{x \\to a} \\Rightarrow |f(x) - \\htmlData{term=limit}{L}| < \\htmlData{term=eps}{\\varepsilon}'} terms={TERMS} />
            <span className="formula-join">whenever</span>
            <Glossary tex={'0 < |x - a| < \\htmlData{term=delta}{\\delta}'} terms={TERMS} />
          </div>
          <div className="live">
            <span className="mono accent-orange-text">ε = {eps.toFixed(2)}</span>
            <span key={flash} className={`mono accent-green-text confirm-flash`}>δ = {shownDelta.toFixed(3)}</span>
            <span className={`mono status ${works ? 'ok' : 'bad'}`}>
              {works ? 'curve stays inside the band' : 'curve escapes the band: δ is too wide'}
            </span>
          </div>
        </div>
      </div>
      <div className="lab-plot">
        <figure className="plot-card wide">
          <canvas ref={plot.ref} className="plot tall" role="img" aria-label="The epsilon-delta bands around a and L" />
          <figcaption><Tex>{example.tex}</Tex> <span className="mono hint">drag the orange ε handle</span></figcaption>
        </figure>
        <div className="plot-controls wrap">
          <Range label="ε tolerance" min={EPS_MIN} max={EPS_MAX} step={0.05} value={eps} onChange={(value) => { setScene(null); setEps(value) }} wide />
          <Check label="Auto-fit δ" checked={auto} onChange={(value) => { setScene(null); setAuto(value) }} />
          <Range label="δ manual" min={0.02} max={example.maxDelta} step={0.01} value={freeDelta} disabled={auto} onChange={setFreeDelta} />
          <Select label="Example" value={exampleId} onChange={choose} options={EXAMPLES.map((item) => [item.id, item.label] as [string, string])} />
        </div>
      </div>
      <div className="lab-proof">
        <ProofStepper title="Prove lim (2x + 1) = 3 as x → 1" steps={PROOF} onStep={(step) => {
          setExampleId('linear')
          setAuto(true)
          setScene(step)
        }} />
        <div className="proof-side">
          <p className="prose">
            The third example has a hole: <Tex>{'\\frac{x^3 - 1}{x - 1}'}</Tex> is undefined at <Tex>{'x = 1'}</Tex>, yet its limit is <Tex>{'3'}</Tex>.
            The definition only speaks about <Tex>{'0 < |x - a|'}</Tex>, so what happens at a never matters.
          </p>
          <ul className="ticks">
            <li><strong>Tighter ε, smaller δ.</strong> The green window shrinks as the orange band does.</li>
            <li><strong>Off with auto-fit</strong> and widen δ by hand: the escaping part turns red.</li>
            <li><strong>Scratch work backwards</strong>, write the proof forwards: find δ in terms of ε, then start with “Let ε &gt; 0”.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
