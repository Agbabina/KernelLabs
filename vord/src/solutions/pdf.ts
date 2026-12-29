import { getFontEmbedCSS, toCanvas } from 'html-to-image'
import { jsPDF } from 'jspdf'
import type { PdfLook } from '../export/styles'

/** Shrinks any equation wider than the page so nothing is cut off. */
function fitMaths(sheet: HTMLElement) {
  for (const box of sheet.querySelectorAll<HTMLElement>('.sheet-math')) {
    const maths = box.querySelector<HTMLElement>('.katex')
    if (!maths) continue
    maths.style.fontSize = ''
    const width = box.querySelector<HTMLElement>('.katex-html')?.scrollWidth ?? 0
    if (width > box.clientWidth) maths.style.fontSize = `${(1.21 * box.clientWidth) / width}em`
  }
}

export const pdfName = (title: string) =>
  `${title.replace(/[^\p{L}\p{N}_-]+/gu, ' ').trim().slice(0, 60) || 'Vord solution'}.pdf`

/**
 * Turns the hidden fixed-width sheet into A4 pages. Each block is drawn by the browser itself,
 * so the maths looks the same as in the preview, and pages break between blocks.
 */
export async function makePdf(sheet: HTMLElement, look: PdfLook): Promise<Blob> {
  await document.fonts.ready
  await Promise.all([...sheet.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
  fitMaths(sheet)

  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const margin = 40
  const top = 58
  const width = pdf.internal.pageSize.getWidth() - margin * 2
  const bottom = pdf.internal.pageSize.getHeight() - 48
  const scale = width / sheet.offsetWidth
  const fontEmbedCSS = await getFontEmbedCSS(sheet, { preferredFontFormat: 'woff2' })
  const blocks = [...sheet.querySelectorAll<HTMLElement>('[data-pdf-block]')]
  // Tinted paper and a side stripe on every page, drawn before the content goes on top.
  const paper = () => {
    const { width: w, height: h } = pdf.internal.pageSize
    pdf.setFillColor(look.paper).rect(0, 0, w, h, 'F')
    pdf.setFillColor(look.accent).rect(0, 0, 10, h, 'F')
    pdf.setFillColor(look.second).rect(10, 0, 3, h, 'F')
  }
  const newPage = () => { pdf.addPage(); paper(); y = top }
  paper()
  let y = top

  // With chapters, a contents list follows the cover and each chapter starts a page.
  const chapters = blocks.filter((block) => block.dataset.pdfChapter)
  const perPage = 24
  const found: number[] = []

  for (const [index, block] of blocks.entries()) {
    if (index === 1 && chapters.length) {
      for (let i = 0; i < Math.ceil(chapters.length / perPage); i++) newPage()
    }
    if (block.dataset.pdfChapter) {
      newPage()
      found.push(pdf.getNumberOfPages())
    }
    const canvas = await toCanvas(block, { pixelRatio: 2, fontEmbedCSS })
    if (!canvas.width || !canvas.height) continue
    const height = block.offsetHeight * scale
    // A heading moves to the next page together with what it introduces.
    const next = block.dataset.pdfHeading ? (blocks[index + 1]?.offsetHeight ?? 0) * scale : 0
    if (y > top && y + height + next > bottom && height <= bottom - top) newPage()

    // Blocks taller than the room left are cut into page-sized slices.
    const pixelsPerPoint = canvas.height / height
    let done = 0
    while (done < canvas.height) {
      if (bottom - y < 24) newPage()
      const take = Math.min(canvas.height - done, Math.floor((bottom - y) * pixelsPerPoint))
      const slice = document.createElement('canvas')
      slice.width = canvas.width
      slice.height = take
      slice.getContext('2d')!.drawImage(canvas, 0, done, canvas.width, take, 0, 0, canvas.width, take)
      pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, y, width, take / pixelsPerPoint, undefined, 'FAST')
      y += take / pixelsPerPoint
      done += take
    }
  }

  const rowHeight = (bottom - top) / perPage
  for (const [index, chapter] of chapters.entries()) {
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;justify-content:space-between;gap:16px;padding:4px 0;white-space:nowrap;overflow:hidden'
    const name = document.createElement('span')
    name.style.cssText = 'overflow:hidden;text-overflow:ellipsis'
    name.textContent = `${index + 1}. ${chapter.textContent}`
    const number = document.createElement('span')
    number.textContent = String(found[index])
    row.append(name, number)
    sheet.append(row)
    const canvas = await toCanvas(row, { pixelRatio: 2, fontEmbedCSS })
    const height = Math.min(rowHeight, row.offsetHeight * scale)
    row.remove()
    const y = top + (index % perPage) * rowHeight
    pdf.setPage(2 + Math.floor(index / perPage))
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, y, width, height, undefined, 'FAST')
    pdf.link(margin, y, width, height, { pageNumber: found[index] })
  }

  const pages = pdf.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page)
    pdf.setFont('helvetica', 'bold').setFontSize(13).setTextColor(look.accent).text('Vord', margin, 34)
    pdf.setDrawColor(look.accent).line(margin, 42, margin + width, 42)
    pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(110)
      .text(`Page ${page} of ${pages}`, margin + width / 2, bottom + 26, { align: 'center' })
  }
  return pdf.output('blob')
}
