import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Tex } from './Tex'

export interface ProofStep { tex: string; note?: string }

const EDITABLE = 'input:not([type="range"]), textarea, select, [contenteditable="true"]'

/**
 * Plays a proof one line at a time. The keys work once the card has been pointed at
 * or focused, so two steppers on a page do not fight over them.
 */
export function ProofStepper({ title, steps, onStep }: { title: string; steps: ProofStep[]; onStep?: (step: number) => void }) {
  const [step, setStep] = useState(0)
  const [armed, setArmed] = useState(false)
  const last = steps.length - 1
  const root = useRef<HTMLElement>(null)

  // The first step shows without a scene change; only real steps move the picture.
  const announced = useRef(false)
  useEffect(() => {
    if (!announced.current) { announced.current = true; return }
    onStep?.(step)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!armed) return
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(EDITABLE)) return
      const next = () => setStep((current) => Math.min(last, current + 1))
      const back = () => setStep((current) => Math.max(0, current - 1))
      switch (event.key) {
        case 'n': case 'N': case 'Enter': next(); break
        case 'ArrowRight': case ' ': event.preventDefault(); next(); break
        case 'p': case 'P': back(); break
        case 'ArrowLeft': case 'Backspace': event.preventDefault(); back(); break
        case 'r': case 'R': case 'Home': setStep(0); break
        default: return
      }
      root.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [armed, last])

  return (
    <section
      ref={root}
      className={`stepper ${armed ? 'armed' : ''}`}
      aria-label={title}
      onMouseEnter={() => setArmed(true)}
      onFocus={() => setArmed(true)}
    >
      <header className="stepper-header">
        <div>
          <p className="eyebrow">Step-through proof</p>
          <h3>{title}</h3>
        </div>
        <span className="mono stepper-count">{step + 1} / {steps.length}</span>
      </header>
      <div className="stepper-body" key={step} aria-live="polite">
        <Tex display>{steps[step].tex}</Tex>
        {steps[step].note && <p>{steps[step].note}</p>}
      </div>
      <footer className="stepper-controls">
        <button type="button" className="button small" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0}>
          <ChevronLeft size={15} /> Back
        </button>
        <div className="stepper-dots" aria-hidden="true">
          {steps.map((_, index) => (
            <button
              type="button"
              key={index}
              className={index === step ? 'on' : index < step ? 'done' : ''}
              aria-label={`Step ${index + 1}`}
              onClick={() => setStep(index)}
            />
          ))}
        </div>
        <button type="button" className="button small" onClick={() => setStep(0)} aria-label="Restart the proof" title="Restart (R)">
          <RotateCcw size={15} />
        </button>
        <button
          type="button"
          className="button small primary"
          onClick={() => setStep((current) => Math.min(last, current + 1))}
          disabled={step === last}
        >
          {step === last ? 'Proved ∎' : 'Next'} {step !== last && <kbd>N</kbd>}
        </button>
      </footer>
      <p className="hint mono">
        Press <kbd>N</kbd> / <kbd>→</kbd> next · <kbd>P</kbd> / <kbd>←</kbd> back · <kbd>R</kbd> restart
      </p>
    </section>
  )
}
