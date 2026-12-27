import { useEffect, useRef, useState } from 'react'
import { PenLine, Trash2, Undo2 } from 'lucide-react'

interface Point { x: number; y: number }
interface Stroke { points: Point[]; color: string; width: number }

interface Props {
  onInsert: (dataUrl: string) => void
  onClose: () => void
}

const COLORS = [
  { value: 'currentColor', swatch: 'var(--text)' },
  { value: '#1769d1', swatch: '#1769d1' },
  { value: '#b3261e', swatch: '#b3261e' },
  { value: '#1b7a50', swatch: '#1b7a50' },
]
const WIDTHS = [2, 3.5, 5]

/** Resolve CSS colour strings (currentColor) to a real value on the canvas. */
const paintColor = (color: string, ctx: CanvasRenderingContext2D) =>
  color === 'currentColor' ? getComputedStyle(ctx.canvas).color : color

/**
 * A handwriting surface: draw math with the cursor, stylus or finger, then insert the
 * drawing into the note. Strokes are kept live so undo is instant.
 */
export function HandwritingPad({ onInsert, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const strokesRef = useRef<Stroke[]>([])
  const drawingRef = useRef<Stroke | null>(null)
  const [color, setColor] = useState(COLORS[0].value)
  const [width, setWidth] = useState(WIDTHS[1])
  const [count, setCount] = useState(0)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const ctx = () => canvasRef.current?.getContext('2d') ?? null

  /** Draw one stroke as a smoothed quadratic polyline. */
  const paintStroke = (ctx: CanvasRenderingContext2D, stroke: Stroke) => {
    if (!stroke.points.length) return
    ctx.strokeStyle = paintColor(stroke.color, ctx)
    ctx.lineWidth = stroke.width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const [first, ...rest] = stroke.points
    ctx.moveTo(first.x, first.y)
    for (let i = 0; i < rest.length - 1; i++) {
      const middle: Point = { x: (rest[i].x + rest[i + 1].x) / 2, y: (rest[i].y + rest[i + 1].y) / 2 }
      ctx.quadraticCurveTo(rest[i].x, rest[i].y, middle.x, middle.y)
    }
    if (rest.length) ctx.lineTo(rest[rest.length - 1].x, rest[rest.length - 1].y)
    else ctx.lineTo(first.x + 0.01, first.y + 0.01)
    ctx.stroke()
  }

  const repaint = () => {
    const context = ctx()
    if (!context) return
    const { canvas } = context
    context.clearRect(0, 0, canvas.width, canvas.height)
    drawGrid(context)
    for (const stroke of strokesRef.current) paintStroke(context, stroke)
    if (drawingRef.current) paintStroke(context, drawingRef.current)
  }

  /** Math-paper grid, faint so strokes stay readable. */
  const drawGrid = (context: CanvasRenderingContext2D) => {
    const { canvas } = context
    context.save()
    context.strokeStyle = paintColor('currentColor', context)
    context.globalAlpha = 0.08
    context.lineWidth = 1
    const cell = 24
    for (let x = cell; x < canvas.width; x += cell) {
      context.beginPath(); context.moveTo(x, 0); context.lineTo(x, canvas.height); context.stroke()
    }
    for (let y = cell; y < canvas.height; y += cell) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(canvas.width, y); context.stroke()
    }
    context.restore()
  }

  const position = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = { points: [position(event)], color, width }
  }

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = drawingRef.current
    if (!stroke) return
    stroke.points.push(position(event))
    repaint()
  }

  const end = () => {
    const stroke = drawingRef.current
    if (!stroke) return
    if (stroke.points.length > 1) {
      strokesRef.current.push(stroke)
      setCount(strokesRef.current.length)
    }
    drawingRef.current = null
    repaint()
  }

  const undo = () => {
    strokesRef.current.pop()
    setCount(strokesRef.current.length)
    repaint()
  }

  const clear = () => {
    strokesRef.current = []
    setCount(0)
    repaint()
  }

  /** Trim the drawing to its ink, with a margin, so notes stay tight. */
  const insert = () => {
    const source = canvasRef.current
    const context = ctx()
    if (!source || !context || !count) return
    let left = Infinity
    let right = -Infinity
    let top = Infinity
    let bottom = -Infinity
    for (const stroke of strokesRef.current) {
      for (const point of stroke.points) {
        left = Math.min(left, point.x)
        right = Math.max(right, point.x)
        top = Math.min(top, point.y)
        bottom = Math.max(bottom, point.y)
      }
    }
    const margin = 16
    left = Math.max(0, left - margin)
    top = Math.max(0, top - margin)
    right = Math.min(source.width, right + margin)
    bottom = Math.min(source.height, bottom + margin)
    const exportCanvas = document.createElement('canvas')
    const width = Math.max(1, Math.round(right - left))
    const height = Math.max(1, Math.round(bottom - top))
    exportCanvas.width = width
    exportCanvas.height = height
    const exportContext = exportCanvas.getContext('2d')
    if (!exportContext) return
    exportContext.fillStyle = getComputedStyle(source).getPropertyValue('--bg') || '#fff'
    exportContext.fillRect(0, 0, width, height)
    exportContext.drawImage(source, left, top, width, height, 0, 0, width, height)
    onInsert(exportCanvas.toDataURL('image/png'))
    clear()
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="handwriting-dialog"
        role="dialog"
        aria-label="Handwrite math notes"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="handwriting-header">
          <strong><PenLine size={16} /> Handwriting</strong>
          <span>Draw math with your cursor, then insert it into the note.</span>
        </header>
        <div className="handwriting-tools">
          <div className="handwriting-colors" role="radiogroup" aria-label="Pen colour">
            {COLORS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={color === option.value}
                aria-label={`Pen colour ${option.value}`}
                data-selected={color === option.value}
                style={{ '--swatch': option.swatch } as React.CSSProperties}
                onClick={() => setColor(option.value)}
              />
            ))}
          </div>
          <div className="handwriting-widths" role="radiogroup" aria-label="Pen thickness">
            {WIDTHS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={width === value}
                aria-label={`Pen thickness ${value}`}
                data-selected={width === value}
                style={{ '--weight': `${value}px` } as React.CSSProperties}
                onClick={() => setWidth(value)}
              />
            ))}
          </div>
          <span className="handwriting-spacer" />
          <button type="button" className="handwriting-tool" onClick={undo} disabled={!count} title="Undo stroke"><Undo2 size={15} /></button>
          <button type="button" className="handwriting-tool" onClick={clear} disabled={!count} title="Clear canvas"><Trash2 size={15} /></button>
        </div>
        <canvas
          ref={canvasRef}
          className="handwriting-canvas"
          width={760}
          height={420}
          aria-label="Handwriting canvas"
          tabIndex={0}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
        />
        <footer className="handwriting-actions">
          <span>{count ? `${count} stroke${count === 1 ? '' : 's'}` : 'Nothing drawn yet'}</span>
          <div>
            <button type="button" className="handwriting-cancel" onClick={onClose}>Cancel</button>
            <button type="button" className="handwriting-insert" onClick={insert} disabled={!count}>
              Insert into note
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
