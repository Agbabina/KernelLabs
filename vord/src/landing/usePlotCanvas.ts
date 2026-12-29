/**
 * A canvas that behaves like a maths plot: scroll zooms about the cursor, dragging the
 * background pans, and `grab` lets a lab claim a drag for its own handles.
 * The grid is redrawn at any zoom with labels at 1-2-5 steps.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { drawGridLabels, drawGridLines, PALETTE_KEYS, type Palette } from './draw'
import {
  DEFAULT_ZOOM, fromPx, fromPy, pan, refit, toPx, toPy, viewFromBounds, zoomAt,
  type Bounds, type Size, type View,
} from './plot'

export interface PlotPointer { x: number; y: number; px: number; py: number; button: number; altKey: boolean; shiftKey: boolean }
export interface Grab { move?: (p: PlotPointer) => void; up?: (p: PlotPointer) => void }
export interface Frame { t: number; dt: number; now: number }
export interface PlotCtx { ctx: CanvasRenderingContext2D; w: number; h: number; view: View; colors: Palette; frame: Frame }

export interface PlotOptions {
  /** World box shown at zoom 1. */
  bounds: Bounds
  zoom?: [number, number]
  /** Keep drawing every frame. */
  animate?: boolean
  /** Drag the background to pan. Default true. */
  pan?: boolean
  /** Draw the millimetre grid; false for a blank paper panel. */
  grid?: boolean
  draw: (c: PlotCtx) => void
  /** Called on pointerdown. Return handlers to take the drag, null to let it pan. */
  grab?: (p: PlotPointer) => Grab | null
  hover?: (p: PlotPointer | null) => void
  cursor?: (p: PlotPointer) => string
}

export interface PlotApi {
  /** Draw one more frame (several calls coalesce). */
  redraw: () => void
  reset: () => void
  setView: (view: View) => void
  getView: () => View | null
  size: () => Size
  world: (px: number, py: number) => { x: number; y: number }
  screen: (x: number, y: number) => { px: number; py: number }
}

const FALLBACK: Palette = {
  paper: '#fffdf8', ink: '#142238', muted: '#6b7a90', line: 'rgba(20,34,56,.05)', line2: 'rgba(20,34,56,.11)',
  line3: 'rgba(20,34,56,.2)', orange: '#e8611c', green: '#159a76', blue: '#2f6fd0', red: '#d64545',
}

/** `light-dark()` only resolves in a real property, so each token is read through a probe. */
const palettes = new Map<string, Palette>()
function resolvePalette(host: HTMLElement): Palette {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const key = `${document.documentElement.dataset.theme ?? ''}|${dark}|${host.className}`
  const cached = palettes.get(key)
  if (cached) return cached
  const probe = document.createElement('span')
  probe.style.display = 'none'
  host.appendChild(probe)
  const palette = { ...FALLBACK } as Palette
  for (const name of PALETTE_KEYS) {
    probe.style.color = `var(--p-${name}, ${FALLBACK[name]})`
    palette[name] = getComputedStyle(probe).color
  }
  probe.remove()
  palettes.set(key, palette)
  return palette
}

export function usePlotCanvas(options: PlotOptions) {
  const ref = useRef<HTMLCanvasElement>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options
  const sizeRef = useRef<Size>({ w: 0, h: 0 })
  const viewRef = useRef<View | null>(null)
  const scheduleRef = useRef<() => void>(() => {})
  const [initialView, setInitialView] = useState<View | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const ratio = () => window.devicePixelRatio || 1
    let raf = 0
    let last: { now: number } | null = null
    let drag: Grab | null = null
    let panning = false
    let pinch: { dist: number; mx: number; my: number } | null = null
    const pointers = new Map<number, PlotPointer>()

    const pointer = (event: Pick<PointerEvent, 'clientX' | 'clientY'> & Partial<PointerEvent>): PlotPointer => {
      const rect = canvas.getBoundingClientRect()
      const view = viewRef.current
      const size = sizeRef.current
      const px = event.clientX - rect.left
      const py = event.clientY - rect.top
      return {
        px, py,
        x: view ? fromPx(view, size, px) : 0,
        y: view ? fromPy(view, size, py) : 0,
        button: event.button ?? 0, altKey: Boolean(event.altKey), shiftKey: Boolean(event.shiftKey),
      }
    }

    const frame = (now: number) => {
      raf = 0
      const size = sizeRef.current
      const view = viewRef.current
      if (!view || !size.w) return
      const scale = ratio()
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, size.w, size.h)
      const colors = resolvePalette(canvas)
      const { grid, draw } = optionsRef.current
      if (grid === false) {
        ctx.fillStyle = colors.paper
        ctx.fillRect(0, 0, size.w, size.h)
      } else drawGridLines(ctx, size, view, colors)
      const dt = last ? (now - last.now) / 1000 : 0
      draw({ ctx, w: size.w, h: size.h, view, colors, frame: { t: now / 1000, dt, now } })
      if (grid !== false) drawGridLabels(ctx, size, view, colors)
      last = { now }
      if (optionsRef.current.animate) raf = requestAnimationFrame(frame)
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(frame) }
    scheduleRef.current = schedule

    const measure = () => {
      const rect = canvas.getBoundingClientRect()
      const size = { w: Math.max(1, Math.round(rect.width)), h: Math.max(1, Math.round(rect.height)) }
      const scale = ratio()
      canvas.width = Math.round(size.w * scale)
      canvas.height = Math.round(size.h * scale)
      sizeRef.current = size
      const bounds = optionsRef.current.bounds
      viewRef.current = viewRef.current ? refit(viewRef.current, bounds, size) : viewFromBounds(bounds, size)
      setInitialView(viewRef.current)
      schedule()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const p = pointer(event)
      if (!viewRef.current) return
      viewRef.current = zoomAt(viewRef.current, sizeRef.current, p.px, p.py, Math.exp(-event.deltaY * 0.0012), optionsRef.current.zoom ?? DEFAULT_ZOOM)
      schedule()
    }
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.button !== 1) return
      canvas.setPointerCapture(event.pointerId)
      const p = pointer(event)
      pointers.set(event.pointerId, p)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinch = { dist: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2 }
        drag = null
        panning = false
        return
      }
      const options = optionsRef.current
      const grabbed = options.grab?.(p) ?? null
      if (grabbed) drag = grabbed
      else if (options.pan !== false || event.button === 1 || event.altKey) {
        panning = true
        canvas.style.cursor = 'grabbing'
      }
    }
    const onMove = (event: PointerEvent) => {
      const p = pointer(event)
      const before = pointers.get(event.pointerId)
      if (!before) {
        optionsRef.current.hover?.(p)
        canvas.style.cursor = optionsRef.current.cursor?.(p) ?? ''
        return
      }
      if (pointers.size === 2 && pinch) {
        pointers.set(event.pointerId, p)
        const [a, b] = [...pointers.values()]
        const dist = Math.max(1, Math.hypot(a.px - b.px, a.py - b.py))
        const mx = (a.px + b.px) / 2
        const my = (a.py + b.py) / 2
        const view = viewRef.current!
        viewRef.current = pan(zoomAt(view, sizeRef.current, pinch.mx, pinch.my, dist / pinch.dist, optionsRef.current.zoom ?? DEFAULT_ZOOM), mx - pinch.mx, my - pinch.my)
        pinch = { dist, mx, my }
        schedule()
        return
      }
      pointers.set(event.pointerId, p)
      if (drag) {
        drag.move?.(p)
        schedule()
      } else if (panning && viewRef.current) {
        viewRef.current = pan(viewRef.current, p.px - before.px, p.py - before.py)
        schedule()
      }
    }
    const onUp = (event: PointerEvent) => {
      const p = pointer(event)
      pointers.delete(event.pointerId)
      pinch = null
      if (drag) {
        drag.up?.(p)
        drag = null
      }
      panning = false
      canvas.style.cursor = ''
      schedule()
    }
    const onLeave = () => {
      if (!pointers.size) optionsRef.current.hover?.(null)
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      scheduleRef.current = () => {}
    }
  }, [])

  const api = useMemo<PlotApi>(() => ({
    redraw: () => scheduleRef.current(),
    reset: () => {
      const size = sizeRef.current
      const bounds = optionsRef.current.bounds
      if (size.w) viewRef.current = viewFromBounds(bounds, size)
      scheduleRef.current()
    },
    setView: (view) => { viewRef.current = view; scheduleRef.current() },
    getView: () => viewRef.current,
    size: () => sizeRef.current,
    world: (px, py) => {
      const view = viewRef.current
      const size = sizeRef.current
      return view ? { x: fromPx(view, size, px), y: fromPy(view, size, py) } : { x: 0, y: 0 }
    },
    screen: (x, y) => {
      const view = viewRef.current
      const size = sizeRef.current
      return view ? { px: toPx(view, size, x), py: toPy(view, size, y) } : { px: 0, py: 0 }
    },
  }), [])

  /** Draw whenever the callbacks change; the animation loop is restarted by `animate`. */
  useEffect(() => { api.redraw() }, [options.draw, options.animate, api])

  // A new world box (e.g. another function) starts from its own default view.
  useEffect(() => {
    const size = sizeRef.current
    if (viewRef.current && size.w) viewRef.current = viewFromBounds(options.bounds, size)
    scheduleRef.current()
  }, [options.bounds, api])

  return { ref, view: initialView, api }
}
