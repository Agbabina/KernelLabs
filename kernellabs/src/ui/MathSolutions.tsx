import { ArrowLeft, Download, Eye, FilePlus2, ImagePlus, Share2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Note } from '../storage/types'
import { Editor } from '../editor/Editor'
import { renderSolutionContent } from './solutionDocument'

const IMAGE_LIMIT = 4 * 1024 * 1024

interface Props {
  solutions: Note[]
  onCreate: () => Note
  onUpdate: (note: Note) => void
  onDelete: (note: Note) => Promise<void>
}

type PdfDocument = {
  internal: {
    getNumberOfPages(): number
    pageSize: { getWidth(): number; getHeight(): number }
  }
  setPage(page: number): void
  setFontSize(size: number): void
  setTextColor(color: number): void
  text(value: string, x: number, y: number): void
  output(type: 'blob'): Blob
}

function SolutionDocument({ solution }: { solution: Note }) {
  return (
    <article className="solution-paper" aria-label="Mathematical solution document">
      <header className="solution-paper-header">
        <div className="solution-paper-brand"><span className="brand-mark">V</span><strong>Vord</strong><span>MATHEMATICAL WORKSPACE</span></div>
        <time dateTime={new Date(solution.updatedAt).toISOString()}>{new Date(solution.updatedAt).toLocaleDateString()}</time>
      </header>
      <h1 className="solution-paper-title">{solution.title || 'Untitled solution'}</h1>
      <section className="solution-question-block">
        <h2>Original question</h2>
        <p>{solution.properties?.question || 'No question has been added yet.'}</p>
        {solution.properties?.diagram && <img className="solution-question-image" src={solution.properties.diagram} alt="Question diagram" />}
      </section>
      <section className="solution-working-block" aria-label="Worked solution">
        {renderSolutionContent(solution.content)}
      </section>
      <footer className="solution-paper-footer"><span>Prepared in Vord</span><span>Clear working. Confident answers.</span></footer>
    </article>
  )
}

function slug(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56) || 'vord-solution'
}

async function createPdf(element: HTMLElement, title: string): Promise<File> {
  const { default: html2pdf } = await import('html2pdf.js')
  const worker = html2pdf().set({
    margin: [13, 14, 16, 14],
    filename: `${slug(title)}.pdf`,
    image: { type: 'png', quality: 1 },
    enableLinks: true,
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 980 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
  }).from(element).toPdf()
  const pdf = await worker.get('pdf') as PdfDocument
  const pageCount = pdf.internal.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page)
    pdf.setFontSize(8)
    pdf.setTextColor(105)
    pdf.text(`Vord  ·  ${page} / ${pageCount}`, pdf.internal.pageSize.getWidth() - 37, pdf.internal.pageSize.getHeight() - 6)
  }
  return new File([pdf.output('blob')], `${slug(title)}.pdf`, { type: 'application/pdf' })
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function MathSolutions({ solutions, onCreate, onUpdate, onDelete }: Props) {
  const [activeId, setActiveId] = useState('')
  const [showList, setShowList] = useState(true)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [whatsAppHref, setWhatsAppHref] = useState('')
  const previewRef = useRef<HTMLDivElement>(null)
  const sorted = useMemo(() => [...solutions].sort((a, b) => b.updatedAt - a.updatedAt), [solutions])
  const active = sorted.find((solution) => solution.id === activeId)

  useEffect(() => {
    if (!sorted.some((solution) => solution.id === activeId)) {
      setActiveId(sorted[0]?.id ?? '')
      setPreview(false)
    }
  }, [activeId, sorted])

  function createSolution() {
    const solution = onCreate()
    setActiveId(solution.id)
    setPreview(false)
    setShowList(false)
    setMessage('')
    setWhatsAppHref('')
  }

  function changeActive(patch: Partial<Note>) {
    if (!active) return
    onUpdate({ ...active, ...patch, properties: { ...active.properties, ...(patch.properties ?? {}) }, updatedAt: Date.now() })
  }

  async function attachImage(file?: File) {
    if (!file || !active) return
    if (!file.type.startsWith('image/')) return setMessage('Choose an image file to attach.')
    if (file.size > IMAGE_LIMIT) return setMessage('Choose an image smaller than 4 MB.')
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        changeActive({ properties: { diagram: reader.result } })
        setMessage('Diagram added to this solution.')
      }
    }
    reader.onerror = () => setMessage('That image could not be opened.')
    reader.readAsDataURL(file)
  }

  async function exportPdf(share: boolean) {
    if (!active || !previewRef.current || busy) return
    setBusy(true)
    setMessage('Preparing your typeset PDF…')
    setWhatsAppHref('')
    try {
      const file = await createPdf(previewRef.current, active.title)
      if (share && navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: active.title, text: `Worked solution: ${active.title}` })
          setMessage('Your share sheet is ready. Choose WhatsApp or another destination.')
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            setMessage('Sharing canceled.')
            return
          }
        }
      }
      download(file)
      const preparedText = `I have a worked solution: ${active.title}. I will attach the PDF in this chat.`
      setWhatsAppHref(`https://wa.me/?text=${encodeURIComponent(preparedText)}`)
      setMessage('PDF downloaded. Open WhatsApp, choose a chat, then attach the downloaded PDF before sending.')
    } catch {
      setMessage('The PDF could not be created. Try the browser print dialog or review the solution content.')
    } finally {
      setBusy(false)
    }
  }

  async function removeActive() {
    if (!active || !window.confirm(`Delete “${active.title || 'Untitled solution'}”? This cannot be undone.`)) return
    await onDelete(active)
    setActiveId('')
    setPreview(false)
    setShowList(true)
    setMessage('')
  }

  return (
    <section className="math-workspace" aria-label="Mathematical solutions">
      <aside className={`math-solution-list${showList ? ' is-open' : ''}`}>
        <div className="math-list-heading">
          <div><span className="math-eyebrow">VORD WORKSPACE</span><h1>Solutions</h1><p>Write it clearly. Keep every step.</p></div>
          <button type="button" className="math-new-button" onClick={createSolution}><FilePlus2 size={18} /><span>New</span></button>
        </div>
        <div className="math-solution-cards">
          {sorted.length === 0 ? (
            <div className="math-empty-card"><span className="math-empty-glyph">∑</span><strong>Your working starts here</strong><p>Create a solution, add the question, then build the reasoning with visual equations.</p><button type="button" onClick={createSolution}>Create a solution</button></div>
          ) : sorted.map((solution) => (
            <button key={solution.id} type="button" className="math-solution-card" aria-current={solution.id === activeId ? 'page' : undefined} onClick={() => { setActiveId(solution.id); setPreview(false); setShowList(false); setMessage(''); setWhatsAppHref('') }}>
              <span className="math-solution-card-icon">∑</span>
              <span className="math-solution-card-copy"><strong>{solution.title || 'Untitled solution'}</strong><span>{solution.properties?.question || 'Add the original question'}</span><small>Edited {new Date(solution.updatedAt).toLocaleDateString()}</small></span>
            </button>
          ))}
        </div>
        <div className="math-list-footnote"><span className="offline-dot" />Saved on this device</div>
      </aside>

      <div className={`math-solution-main${showList ? ' list-visible' : ''}`}>
        {!active ? (
          <div className="math-workspace-welcome"><span className="welcome-symbol">∫</span><span className="math-eyebrow">A BETTER SPACE FOR WORKING</span><h2>Make every step make sense.</h2><p>Start a solution to combine your question, written reasoning, and beautifully typeset mathematics.</p><button type="button" className="math-primary-button" onClick={createSolution}><FilePlus2 size={18} />Start a solution</button></div>
        ) : preview ? (
          <div className="solution-preview-shell">
            <header className="solution-preview-toolbar">
              <div className="solution-preview-label"><button type="button" className="solution-back-button" onClick={() => setPreview(false)}><ArrowLeft size={18} /><span>Edit</span></button><span className="preview-divider" /><div><strong>Preview</strong><small>Typeset solution sheet</small></div></div>
              <div className="solution-preview-actions">
                <button type="button" className="solution-export-button" disabled={busy} onClick={() => void exportPdf(false)}><Download size={17} /><span>{busy ? 'Preparing…' : 'Export PDF'}</span></button>
                <button type="button" className="solution-share-button" disabled={busy} onClick={() => void exportPdf(true)}><Share2 size={17} /><span>Share</span></button>
              </div>
            </header>
            <div className="solution-preview-scroll"><div ref={previewRef}><SolutionDocument solution={active} /></div></div>
            {message && <div className="solution-share-status" role="status">{message}{whatsAppHref && <a href={whatsAppHref} target="_blank" rel="noreferrer">Open WhatsApp <span aria-hidden="true">↗</span></a>}</div>}
          </div>
        ) : (
          <div className="math-editor-shell">
            <header className="math-editor-topbar">
              <button type="button" className="solution-back-button math-mobile-back" onClick={() => setShowList(true)}><ArrowLeft size={18} /><span>Solutions</span></button>
              <div className="math-save-indicator"><span className="offline-dot" />Private and saved locally</div>
              <div className="math-editor-actions">
                <button type="button" className="math-delete-button" aria-label="Delete solution" title="Delete solution" onClick={() => void removeActive()}><Trash2 size={17} /></button>
                <button type="button" className="math-preview-button" onClick={() => { setPreview(true); setMessage(''); setWhatsAppHref('') }}><Eye size={17} /><span>Preview</span></button>
              </div>
            </header>
            <div className="math-edit-scroll">
              <div className="math-solution-form">
                <label className="math-title-label">Solution title<input aria-label="Solution title" value={active.title} onChange={(event) => changeActive({ title: event.target.value })} placeholder="Give this solution a title" /></label>
                <label className="math-question-label">Original question<textarea aria-label="Original question" value={active.properties?.question ?? ''} onChange={(event) => changeActive({ properties: { question: event.target.value } })} placeholder="Write or paste the problem you are solving…" rows={3} /></label>
                {active.properties?.diagram && <div className="math-attached-image"><img src={active.properties.diagram} alt="Attached question diagram" /><button type="button" onClick={() => changeActive({ properties: { diagram: '' } })}>Remove diagram</button></div>}
                <div className="math-document-heading"><div><span className="math-eyebrow">WORKED SOLUTION</span><h2>Show your reasoning</h2></div><label className="math-attach-button"><ImagePlus size={17} /><span>{active.properties?.diagram ? 'Change diagram' : 'Add diagram'}</span><input type="file" accept="image/*" onChange={(event) => { void attachImage(event.target.files?.[0]); event.currentTarget.value = '' }} /></label></div>
                <p className="math-editor-hint">Write explanations normally. Use the math tools for equations, fractions, roots, matrices, calculus, and aligned working.</p>
              </div>
              <Editor key={active.id} pageId={active.id} content={active.content} onChange={(content) => changeActive({ content })} mathematics />
            </div>
            {message && <p className="math-inline-status" role="status">{message}</p>}
          </div>
        )}
      </div>
    </section>
  )
}
