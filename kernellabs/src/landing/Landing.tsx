import { FilePlus2, NotebookPen } from 'lucide-react'
import { DerivativeLab } from './DerivativeLab'
import { Features } from './Features'
import { Hero } from './Hero'
import { IntegralLab } from './IntegralLab'
import { LimitLab } from './LimitLab'
import { Practice } from './Practice'
import type { PracticeProblem } from './problems'

interface Props {
  onStart: () => void
  onPractice: (problem: PracticeProblem) => void
  onNotes?: () => void
}

/**
 * The calculus landing page: an animated hero, three interactive labs and practice
 * problems, laid out on millimetre paper in navy, derivative orange and integral green.
 */
export function Landing({ onStart, onPractice, onNotes }: Props) {
  return (
    <div className="landing" id="top">
      <header className="landing-header">
        <a className="landing-brand" href="#top" aria-label="Vord home">
          <BrandMark />
          <span>Vord</span>
        </a>
        <nav className="landing-nav" aria-label="Sections">
          <a href="#derivatives">Derivatives</a>
          <a href="#integrals">Integrals</a>
          <a href="#limits">Limits</a>
          <a href="#practice">Practice</a>
        </nav>
        <div className="landing-actions">
          {onNotes && (
            <button type="button" className="button small" onClick={onNotes}>
              <NotebookPen size={15} /> My notes
            </button>
          )}
          <button type="button" className="button small primary" onClick={onStart}>
            <FilePlus2 size={15} /> New note
          </button>
        </div>
      </header>

      <div className="landing-wrap">
        <Hero onStart={onStart} />
        <Features />
        <section id="derivatives" className="land-section" aria-label="Derivatives">
          <DerivativeLab />
        </section>
        <section id="integrals" className="land-section" aria-label="Integrals">
          <IntegralLab />
        </section>
        <section id="limits" className="land-section" aria-label="Limits">
          <LimitLab />
        </section>
        <Practice onPractice={onPractice} />
      </div>

      <footer className="landing-footer">
        <div>
          <BrandMark />
          <p><strong>Vord</strong> · maths, code and chemistry at the core.</p>
        </div>
        <p className="mono">Offline-first · KaTeX · CodeMirror · React · Tauri</p>
        <button type="button" className="button primary" onClick={onStart}>Start writing</button>
      </footer>
    </div>
  )
}

/** A sine stroke with a tangent point: the brand mark, in navy and derivative orange. */
export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--navy, #142238)" />
      <path d="M5.5 15.5c2.5 0 2.5-7 6.5-7s3.5 7 6.5 7" fill="none" stroke="var(--paper, #fffdf8)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 9.5l10 5" stroke="var(--orange, #e8611c)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.7" fill="var(--orange, #e8611c)" />
    </svg>
  )
}
