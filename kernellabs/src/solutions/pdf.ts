import { getFontEmbedCSS, toCanvas } from 'html-to-image'
import { jsPDF } from 'jspdf'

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
export async function makePdf(sheet: HTMLElement): Promise<Blob> {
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
  let y = top

  for (const [index, block] of blocks.entries()) {
    const canvas = await toCanvas(block, { pixelRatio: 2, fontEmbedCSS, backgroundColor: '#ffffff' })
    if (!canvas.width || !canvas.height) continue
    const height = block.offsetHeight * scale
    // A heading moves to the next page together with what it introduces.
    const next = block.dataset.pdfHeading ? (blocks[index + 1]?.offsetHeight ?? 0) * scale : 0
    if (y > top && y + height + next > bottom && height <= bottom - top) { pdf.addPage(); y = top }

    // Blocks taller than the room left are cut into page-sized slices.
    const pixelsPerPoint = canvas.height / height
    let done = 0
    while (done < canvas.height) {
      if (bottom - y < 24) { pdf.addPage(); y = top }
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

  const pages = pdf.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page)
    pdf.setFont('helvetica', 'bold').setFontSize(13).setTextColor(23, 105, 209).text('Vord', margin, 34)
    pdf.setDrawColor(200, 220, 245).line(margin, 42, margin + width, 42)
    pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(110)
      .text(`Page ${page} of ${pages}`, margin + width / 2, bottom + 26, { align: 'center' })
  }
  return pdf.output('blob')
}
