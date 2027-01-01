import * as pdfjs from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = worker

/** Text only, one array of cells per line. A wide gap starts a new cell. */
export async function pdfLines(file: File): Promise<string[][]> {
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const lines: string[][] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent()
    let y: number | null = null
    let end = 0
    for (const item of items) {
      if (!('str' in item) || !item.str.trim()) continue
      const [x, top] = [item.transform[4], item.transform[5]]
      if (y === null || Math.abs(top - y) > 3) lines.push([item.str])
      else if (x - end > 12) lines.at(-1)!.push(item.str)
      else lines.at(-1)![lines.at(-1)!.length - 1] += (x - end > 1 ? ' ' : '') + item.str
      y = top
      end = x + item.width
    }
  }
  return lines
}
