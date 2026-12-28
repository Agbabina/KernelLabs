import { MathfieldElement } from 'mathlive'
import 'mathlive/fonts.css'
import { useEffect, useRef } from 'react'

// The element is undefined when the module loads under jsdom; only browsers need these paths.
if (MathfieldElement) {
  MathfieldElement.fontsDirectory = null
  MathfieldElement.soundsDirectory = null
}

interface Props { value: string; label: string; autoFocus: boolean; onChange: (latex: string) => void; onEnter: (latex: string) => void }

export function MathField({ value, label, autoFocus, onChange, onEnter }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const field = useRef<MathfieldElement>(null)
  const latest = useRef({ onChange, onEnter })
  latest.current = { onChange, onEnter }

  useEffect(() => {
    const mf = new MathfieldElement()
    mf.value = value
    // With a mouse, the on-screen keyboard only opens when asked for, so nothing moves while typing.
    mf.setAttribute('aria-label', label)
    mf.addEventListener('input', () => latest.current.onChange(mf.getValue('latex-expanded')))
    // Tab past the last box would otherwise move focus somewhere surprising.
    mf.addEventListener('move-out', (event) => event.preventDefault())
    mf.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey || mf.mode === 'latex') return
      event.preventDefault()
      latest.current.onEnter(mf.getValue('latex-expanded'))
    }, { capture: true })
    host.current!.appendChild(mf)
    if (!window.matchMedia?.('(pointer: coarse)').matches) mf.mathVirtualKeyboardPolicy = 'manual'
    field.current = mf
    const frame = autoFocus ? requestAnimationFrame(() => mf.focus()) : 0
    return () => { cancelAnimationFrame(frame); mf.remove() }
    // The field owns its text while mounted; re-creating it would lose the cursor.
  }, [])

  useEffect(() => {
    const mf = field.current
    if (mf && mf.getValue('latex-expanded') !== value) mf.setValue(value, { silenceNotifications: true })
  }, [value])

  return <div className="sol-math" ref={host} />
}
