import katex from 'katex'
import { useState } from 'react'
import type { MathTarget } from './extensions'

interface Props { target: MathTarget; onSave: (latex: string) => void; onCancel: () => void }

export function MathDialog({ target, onSave, onCancel }: Props) {
  const [latex, setLatex] = useState(target.latex)
  return (
    <div className="overlay" onMouseDown={onCancel}>
      <div className="math-dialog" role="dialog" aria-label="Edit equation" onMouseDown={(e) => e.stopPropagation()}>
        <textarea
          autoFocus
          aria-label="LaTeX"
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onCancel()
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(latex) }
          }}
        />
        <div dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false, displayMode: true }) }} />
        <small>Enter saves · Shift+Enter new line · Esc cancels · save empty to delete</small>
      </div>
    </div>
  )
}
