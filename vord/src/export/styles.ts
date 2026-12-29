export const PDF_LOOKS = [
  { key: 'ocean', name: 'Ocean', accent: '#1769d1', second: '#1b7a50', paper: '#f4f8ff', font: "'Plus Jakarta Sans', sans-serif" },
  { key: 'space', name: 'Space', accent: '#6d3fd6', second: '#c0314b', paper: '#f7f4ff', font: "'Space Grotesk', sans-serif" },
  { key: 'sketch', name: 'Sketch', accent: '#1e1e1e', second: '#c2560a', paper: '#fffbf0', font: "'Excalifont', cursive" },
  { key: 'book', name: 'Book', accent: '#1f4e3d', second: '#8a3b12', paper: '#fbfaf6', font: "Georgia, 'Times New Roman', serif" },
  { key: 'code', name: 'Code', accent: '#0f766e', second: '#1769d1', paper: '#f3faf9', font: "'JetBrains Mono', monospace" },
  { key: 'custom', name: 'My font', accent: '#1f4e3d', second: '#8a3b12', paper: '#ffffff', font: "'VordCustom', Georgia, serif" },
] as const

export type PdfLook = (typeof PDF_LOOKS)[number]

const KEY = 'vord.pdfLook'
export const loadLook = (): PdfLook => PDF_LOOKS.find((look) => look.key === localStorage.getItem(KEY)) ?? PDF_LOOKS[0]
export const saveLook = (key: string) => localStorage.setItem(KEY, key)
export const lookVars = (look: PdfLook) => ({ '--pdf-accent': look.accent, '--pdf-second': look.second, '--pdf-paper': look.paper, fontFamily: look.font })
