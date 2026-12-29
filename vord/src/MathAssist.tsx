import { MathfieldElement } from 'mathlive'
import { useEffect, useRef, useState } from 'react'

type Field = HTMLInputElement | HTMLTextAreaElement

const isTextField = (node: EventTarget | null): node is Field =>
  (node instanceof HTMLTextAreaElement || (node instanceof HTMLInputElement && node.type === 'text'))
  && !node.readOnly && !node.disabled && !node.closest('.cm-editor, .math-dialog, [cmdk-root], math-field, .excalidraw')

/** Types into a React-controlled field so that its onChange still runs. */
export function insertIntoField(field: Field, text: string, start: number, end: number) {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, field.value.slice(0, start) + text + field.value.slice(end))
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.focus({ preventScroll: true })
  field.setSelectionRange(start + text.length, start + text.length)
}

/** A "+ Math" button beside whichever text field is in use. */
export function MathAssist() {
  const [field, setField] = useState<Field | null>(null)
  const [open, setOpen] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const math = useRef<MathfieldElement | null>(null)
  const range = useRef<[number, number]>([0, 0])

  useEffect(() => {
    const focus = (event: FocusEvent) => {
      if ((event.target as Element).closest?.('.math-assist')) return
      setOpen(false)
      setField(isTextField(event.target) ? event.target : null)
    }
    // Keep the button with its field while the page scrolls.
    const move = () => setField((current) => current)
    document.addEventListener('focusin', focus)
    window.addEventListener('scroll', move, true)
    return () => { document.removeEventListener('focusin', focus); window.removeEventListener('scroll', move, true) }
  }, [])

  useEffect(() => {
    if (!open || !host.current) return
    const mf = new MathfieldElement()
    mf.setAttribute('aria-label', 'Math to insert')
    host.current.replaceChildren(mf)
    math.current = mf
    const frame = requestAnimationFrame(() => mf.focus())
    return () => { cancelAnimationFrame(frame); mf.remove() }
  }, [open])

  if (!field?.isConnected) return null
  const box = field.getBoundingClientRect()
  const insert = () => {
    const latex = math.current?.getValue('latex-expanded').trim()
    setOpen(false)
    if (latex) insertIntoField(field, `$${latex}$`, ...range.current)
    else field.focus({ preventScroll: true })
  }

  return (
    <div
      className="math-assist"
      style={open
        ? { top: Math.max(8, Math.min(box.bottom + 4, window.innerHeight - 130)), left: Math.max(8, Math.min(box.left, window.innerWidth - 340)) }
        : { top: Math.max(8, box.top - 30), left: Math.max(8, box.right - 72) }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setOpen(false); field.focus({ preventScroll: true }) }
        if (e.key === 'Enter') { e.preventDefault(); insert() }
      }}
    >
      {open ? (
        <div className="math-assist-panel">
          <div ref={host} />
          <button type="button" onClick={insert}>Insert (Enter)</button>
        </div>
      ) : (
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => {
          range.current = [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length]
          setOpen(true)
        }}>+ Math</button>
      )}
    </div>
  )
}
