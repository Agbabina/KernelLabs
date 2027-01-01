import { toCsv } from './csv'

export function download(name: string, blob: Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export async function exportTable(name: string, rows: string[][], format: 'csv' | 'pdf') {
  if (format === 'csv') return download(`${name}.csv`, new Blob([toCsv(rows)], { type: 'text/csv' }))
  const { jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape' })
  autoTable(doc, { head: rows.slice(0, 1), body: rows.slice(1) })
  download(`${name}.pdf`, doc.output('blob'))
}
