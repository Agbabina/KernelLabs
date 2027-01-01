import { useState } from 'react'

const STEPS = [
  ['Welcome to Vord', 'Open a page and type / to add headings, lists, code, tables and callouts.'],
  ['Highlight', 'Select text and press H in the toolbar, or type ==like this==.'],
  ['Run code', 'Add a code block, pick JavaScript, TypeScript, Python or C#, then press Run.'],
  ['Keep your notes safe', 'Your notes stay on this device. Open History to download a backup or restore one.'],
]
const KEY = 'vord.tourDone'

export function Tour() {
  const [step, setStep] = useState(() => {
    try { return localStorage.getItem(KEY) ? -1 : 0 } catch { return 0 }
  })
  if (step < 0) return null
  const close = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* shows again next time */ }
    setStep(-1)
  }
  const [title, text] = STEPS[step]
  return (
    <div className="tour" role="dialog" aria-label="Getting started">
      <h2>{title}</h2>
      <p>{text}</p>
      <div>
        <span>{step + 1} of {STEPS.length}</span>
        <button type="button" onClick={close}>Skip</button>
        <button type="button" onClick={() => (step === STEPS.length - 1 ? close() : setStep(step + 1))}>
          {step === STEPS.length - 1 ? 'Start writing' : 'Next'}
        </button>
      </div>
    </div>
  )
}
