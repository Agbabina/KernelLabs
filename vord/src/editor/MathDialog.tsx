import { MathfieldElement } from 'mathlive'
import 'mathlive/fonts.css'
import { useEffect, useRef, useState } from 'react'
import type { MathTarget } from './extensions'

// Fonts are bundled by the import above and sounds are off, so nothing is fetched online.
// The element is undefined when the module loads under jsdom; only browsers need these paths.
if (MathfieldElement) {
  MathfieldElement.fontsDirectory = null
  MathfieldElement.soundsDirectory = null
}

interface Props { target: MathTarget; onSave: (latex: string) => void; onCancel: () => void }

export function MathDialog({ target, onSave, onCancel }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const field = useRef<MathfieldElement>(null)
  // null while editing visually; the LaTeX text while editing the source.
  const [source, setSource] = useState<string | null>(null)

  useEffect(() => {
    const mf = new MathfieldElement()
    mf.value = target.latex
    mf.setAttribute('aria-label', 'Equation')
    host.current!.appendChild(mf)
    field.current = mf
    // Tab past the last box would otherwise move focus out of the equation.
    mf.addEventListener('move-out', (e) => e.preventDefault())
    const focus = requestAnimationFrame(() => {
      mf.focus()
      // Templates start with their first empty box selected.
      if (target.latex.includes('\\placeholder')) {
        mf.executeCommand('moveToMathfieldStart')
        mf.executeCommand('moveToNextPlaceholder')
      }
    })
    return () => { cancelAnimationFrame(focus); mf.remove() }
  }, [target])

  // latex-expanded turns MathLive's own macros into LaTeX that KaTeX can draw.
  const current = () =>
    source ??
    (field.current?.getValue('latex-expanded') ?? target.latex)
      .replace(/\\placeholder(\[[^\]]*\])?\{[^{}]*\}/g, '\\square ')
  const save = () => onSave(current())

  function toggleSource() {
    if (source === null) setSource(current())
    else {
      field.current!.value = source
      setSource(null)
      requestAnimationFrame(() => field.current?.focus())
    }
  }

  return (
    <div className="overlay" onMouseDown={save}>
      <div
        className="math-dialog"
        role="dialog"
        aria-label="Edit equation"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDownCapture={(e) => {
          // While typing a \command, Enter and Escape belong to MathLive.
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); e.stopPropagation(); toggleSource(); return }
          if (source === null && field.current?.mode === 'latex') return
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() }
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); save() }
        }}
      >
        <div ref={host} hidden={source !== null} />
        {source !== null && <textarea autoFocus aria-label="LaTeX source" value={source} onChange={(e) => setSource(e.target.value)} />}
        <p>
          <button onClick={toggleSource}>{source === null ? 'LaTeX source' : 'Visual editor'} (Ctrl E)</button>{' '}
          <button onClick={() => void navigator.clipboard.writeText(current())}>Copy LaTeX</button>
        </p>
        <small>Enter saves · Esc cancels · save empty to delete · type \ for any LaTeX command</small>
      </div>
    </div>
  )
}
