export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (src[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === ',') { rows.at(-1)!.push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1)!.push(cell); cell = ''; rows.push([]) }
    else cell += c
  }
  rows.at(-1)!.push(cell)
  return rows.filter((row) => row.some((value) => value.trim()))
}

/** Cells that a spreadsheet would run as formulas are prefixed with a quote. */
export function toCsv(rows: string[][]): string {
  const safe = (v: string) => (/^[=+\-@\t]/.test(v) ? `'${v}` : v)
  return rows.map((row) => row.map((v) => `"${safe(v).replace(/"/g, '""')}"`).join(',')).join('\r\n')
}
