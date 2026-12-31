import type { JSONContent } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import { makePdf, pdfName } from '../solutions/pdf'
import { downloadFile } from '../solutions/share'
import { noteToHtml, noteToTex, texDocument } from './note'
import { loadLook, lookVars, PDF_LOOKS, saveLook } from './styles'
import { saveCustomFont, useCustomFont } from './customFont'
import { chapterBlocks, type Chapter } from './book'
import './sheet.css'

export function ExportNote({ title, content, pages }: { title: string; content: JSONContent; pages?: Chapter[] }) {
  const [look, setLook] = useState(loadLook)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const holder = useRef<HTMLDivElement>(null)

  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  async function pdf() {
    setBusy(true)
    setError('')
    const sheet = document.createElement('article')
    sheet.className = 'sheet'
    Object.assign(sheet.style, { fontFamily: look.font })
    sheet.style.setProperty('--pdf-accent', look.accent)
    sheet.style.setProperty('--pdf-second', look.second)
    const blocks = chapterBlocks(title, content, pages)
    // Each top-level block is one piece, so pages break between them.
    const pieces = [`<div class="sheet-cover"><small>Vord notes</small><h1></h1></div>`, ...blocks.map(({ node }) => noteToHtml(node))]
    sheet.innerHTML = pieces.map((piece) => `<div data-pdf-block>${piece}</div>`).join('')
    sheet.querySelector('h1')!.textContent = title
    blocks.forEach(({ chapter }, index) => {
      if (chapter) (sheet.children[index + 1] as HTMLElement).dataset.pdfChapter = 'true'
    })
    holder.current!.replaceChildren(sheet)
    try {
      await useCustomFont()
      const file = new File([await makePdf(sheet, look)], pdfName(title), { type: 'application/pdf' })
      setPreview({ file, url: URL.createObjectURL(file) })
    } catch (e) {
      setError(`Could not make the PDF: ${e instanceof Error ? e.message : 'try again'}`)
    }
    holder.current?.replaceChildren()
    setBusy(false)
  }

  const tex = () => downloadFile(new File([texDocument(title, noteToTex({ type: 'doc', content: chapterBlocks(title, content, pages).map((b) => b.node) }))], pdfName(title).replace(/pdf$/, 'tex'), { type: 'application/x-tex' }))

  return (
    <div className="export-bar" style={lookVars(look) as React.CSSProperties}>
      <select aria-label="PDF style" value={look.key} onChange={(e) => { saveLook(e.target.value); setLook(loadLook()) }}>
        {PDF_LOOKS.map((item) => <option key={item.key} value={item.key}>{item.name} style</option>)}
      </select>
      {look.key === 'custom' && (
        <label>Font file <input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) saveCustomFont(file).then(() => setError(''), () => setError('That file is not a usable font'))
        }} /></label>
      )}
      <button type="button" disabled={busy} onClick={() => void pdf()}>{busy ? 'Making PDF…' : 'Preview PDF'}</button>
      <button type="button" onClick={tex}>Export TeX</button>
      {error && <span role="alert" className="error">{error}</span>}
      {preview && (
        <div className="pdf-preview" role="dialog" aria-modal="true" aria-label="PDF preview" onKeyDown={(e) => { if (e.key === 'Escape') setPreview(null) }}>
          <div>
            <button type="button" autoFocus onClick={() => setPreview(null)}>Close</button>
            <button type="button" onClick={() => downloadFile(preview.file)}>Download</button>
          </div>
          <iframe src={preview.url} title="PDF preview" />
        </div>
      )}
      <div className="sol-print" ref={holder} aria-hidden="true" />
    </div>
  )
}
