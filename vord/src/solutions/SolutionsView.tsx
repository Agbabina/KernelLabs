import { useEffect, useRef, useState } from 'react'
import { loadLook, PDF_LOOKS, saveLook } from '../export/styles'
import { makePdf, pdfName } from './pdf'
import { canShareFile, downloadFile, sharePdf, whatsappLink } from './share'
import { Sheet } from './Sheet'
import { SolutionEditor } from './SolutionEditor'
import { deleteSolution, loadSolutions, saveSolution } from './store'
import { newSolution, type Solution } from './types'
import '../export/sheet.css'
import './solutions.css'

export default function SolutionsView({ onExit }: { onExit: () => void }) {
  const [look, setLook] = useState(loadLook)
  const [list, setList] = useState<Solution[] | null>(null)
  const [openId, setOpenId] = useState('')
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const [error, setError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fallback, setFallback] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const printable = useRef<HTMLDivElement>(null)
  const open = list?.find((item) => item.id === openId)

  useEffect(() => {
    loadSolutions().then(setList, (e) => { setError(`Could not load solutions: ${String(e)}`); setList([]) })
  }, [])

  // The PDF is made while the preview is showing, so Share can open the share sheet at once.
  // (Browsers only allow sharing straight after a tap.)
  useEffect(() => {
    setFile(null)
    setFallback(false)
    if (mode !== 'preview' || !open) return
    let stale = false
    const timer = setTimeout(() => {
      const sheet = printable.current?.querySelector<HTMLElement>('.sheet')
      if (!sheet) return
      makePdf(sheet, look).then(
        (blob) => { if (!stale) setFile(new File([blob], pdfName(open.title), { type: 'application/pdf' })) },
        (e) => { if (!stale) setError(`Could not make the PDF: ${e instanceof Error ? e.message : 'try again'}`) },
      )
    }, 100)
    return () => { stale = true; clearTimeout(timer) }
  }, [mode, openId, attempt, look])

  const save = (solution: Solution) => {
    saveSolution(solution).then(() => setError(''), (e) => setError(`Could not save: ${String(e)}`))
  }

  function change(next: Solution) {
    const updated = { ...next, updatedAt: Date.now() }
    setList((all) => all!.map((item) => item.id === updated.id ? updated : item))
    save(updated)
  }

  function create() {
    const solution = newSolution()
    setList((all) => [solution, ...(all ?? [])])
    save(solution)
    setOpenId(solution.id)
    setMode('edit')
  }

  function remove(solution: Solution) {
    if (!window.confirm(`Delete "${solution.title || 'Untitled solution'}"? This cannot be undone.`)) return
    setList((all) => all!.filter((item) => item.id !== solution.id))
    void deleteSolution(solution.id)
  }

  async function share() {
    if (!file || !open) return
    if (!await sharePdf(file, open.title)) {
      downloadFile(file)
      setFallback(true)
    }
  }

  if (!list) return <p className="sol-empty">Loading…</p>

  if (!open) {
    return (
      <div className="solutions">
        <header className="sol-head">
          <button type="button" onClick={onExit}>← Vord</button>
          <h1>Solutions</h1>
          <button type="button" className="sol-primary" onClick={create}>New solution</button>
        </header>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sol-scroll">
          <div className="sol-page">
            {!list.length && <p className="sol-empty">No solutions yet. Start one and write maths by tapping — no code needed.</p>}
            {list.map((item) => (
              <div className="sol-row" key={item.id}>
                <button type="button" onClick={() => { setOpenId(item.id); setMode('edit') }}>
                  <strong>{item.title || 'Untitled solution'}</strong>
                  <small>{new Date(item.updatedAt).toLocaleString()}</small>
                </button>
                <button type="button" aria-label={`Delete ${item.title || 'Untitled solution'}`} onClick={() => remove(item)}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="solutions">
      {error && <p className="error" role="alert">{error}</p>}
      {mode === 'edit' ? (
        <SolutionEditor key={open.id} solution={open} onChange={change} />
      ) : (
        <div className="sol-scroll">
          <label className="sol-look">Style
            <select value={look.key} onChange={(e) => { saveLook(e.target.value); setLook(loadLook()) }}>
              {PDF_LOOKS.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
            </select>
          </label>
          <div className="sol-preview" style={{ background: look.paper }}><Sheet solution={open} look={look} /></div>
          {fallback && (
            <div className="sol-fallback" role="status" ref={(box) => box?.scrollIntoView({ block: 'nearest' })}>
              <p>This device cannot attach the file for you, so the PDF was downloaded.</p>
              <p>Open WhatsApp, choose a chat, tap the attach button, pick <b>Document</b> and select <b>{file?.name}</b>. You press send yourself.</p>
              <a href={whatsappLink(open.title)} target="_blank" rel="noreferrer">Open WhatsApp with a message</a>
            </div>
          )}
          <div className="sol-print" ref={printable} aria-hidden="true"><Sheet solution={open} look={look} /></div>
        </div>
      )}
      <nav className="sol-nav" aria-label="Solution">
        <button type="button" onClick={() => setOpenId('')}>← All</button>
        <button type="button" aria-pressed={mode === 'edit'} onClick={() => setMode('edit')}>Edit</button>
        <button type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>Preview</button>
        {mode === 'preview' && (
          <>
            <button type="button" disabled={!file} onClick={() => file && downloadFile(file)}>PDF</button>
            <button type="button" className="sol-primary" disabled={!file} onClick={() => void share()}>
              {!file ? 'Preparing…' : canShareFile(file) ? 'Share' : 'WhatsApp'}
            </button>
            {error && <button type="button" onClick={() => { setError(''); setAttempt((n) => n + 1) }}>Retry</button>}
          </>
        )}
      </nav>
    </div>
  )
}
