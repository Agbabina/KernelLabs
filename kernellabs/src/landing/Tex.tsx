import katex from 'katex'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { usePlotCanvas, type PlotOptions } from './usePlotCanvas'

const trustMaths = (context: katex.TrustContext) => context.command === '\\htmlData'

/** KaTeX-rendered LaTeX. Inline unless `display`; fails softly on bad input. */
export function Tex({ children, display, className }: { children: string; display?: boolean; className?: string }) {
  const html = useMemo(
    () => katex.renderToString(children, { throwOnError: false, displayMode: Boolean(display), strict: false, trust: trustMaths }),
    [children, display],
  )
  if (display) return <div className={`tex-display ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

const MATH_PARTS = /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/g

/** Prose with `$inline$` and `$$display$$` maths mixed in. */
export function MathText({ text }: { text: string }) {
  const parts: ReactNode[] = []
  for (const [index, part] of text.split(MATH_PARTS).entries()) {
    if (!part) continue
    if (part.startsWith('$$') && part.endsWith('$$')) {
      parts.push(<Tex key={index} display>{part.slice(2, -2)}</Tex>)
    } else if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      parts.push(<Tex key={index}>{part.slice(1, -1)}</Tex>)
    } else {
      parts.push(<span key={index}>{part}</span>)
    }
  }
  return <>{parts}</>
}

export interface Term { name: string; meaning: string }

const isTerm = (node: EventTarget | null): node is HTMLElement =>
  node instanceof Element && Boolean(node.closest('[data-term]'))

/**
 * A formula whose parts carry a definition. Terms are wrapped in TeX with
 * `\htmlData{term=id}{…}` and show a popover on hover, focus or tap.
 */
export function Glossary({ tex, terms }: { tex: string; terms: Record<string, Term> }) {
  const root = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<{ id: string; left: number; bottom: number } | null>(null)

  const show = (target: EventTarget | null) => {
    if (!isTerm(target)) return setTip(null)
    const box = target.getBoundingClientRect()
    setTip({ id: target.dataset.term!, left: box.left + box.width / 2, bottom: box.bottom })
  }
  const leave = (event: React.FocusEvent | React.MouseEvent) => {
    const next = event.relatedTarget as Node | null
    // Moving on to another term, or on to the popover itself, keeps the tip up.
    if (next instanceof Node && root.current?.contains(next) && (isTerm(next) || (next instanceof Element && next.closest('.term-pop')))) return
    setTip(null)
  }

  return (
    <span
      ref={root}
      className="glossary"
      onMouseOver={(event) => show(event.target)}
      onMouseOut={leave}
      onFocusCapture={(event) => show(event.target)}
      onBlurCapture={leave}
    >
      <Tex>{tex}</Tex>
      {tip && terms[tip.id] && (
        <span
          className="term-pop"
          role="tooltip"
          style={{ left: Math.max(130, Math.min(tip.left, window.innerWidth - 130)), top: tip.bottom }}
        >
          <strong>{terms[tip.id].name}</strong>
          <span>{terms[tip.id].meaning}</span>
        </span>
      )}
    </span>
  )
}

/** A `<canvas>` with the plot behaviour from `usePlotCanvas`; it fills its parent's width. */
export function PlotCanvas(props: PlotOptions & { label: string; className?: string }) {
  const { label, className, ...options } = props
  const { ref } = usePlotCanvas(options)
  return <canvas ref={ref} className={`plot ${className ?? ''}`} role="img" aria-label={label} />
}
