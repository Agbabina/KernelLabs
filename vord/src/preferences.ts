export const FONTS = [
  ['sans', 'Plus Jakarta Sans'],
  ['grotesk', 'Space Grotesk'],
  ['excalidraw', 'Excalifont (handwritten)'],
  ['mono', 'JetBrains Mono'],
  ['serif', 'Serif'],
  ['hand', 'Caveat (handwriting)'],
] as const

export type EditorFont = (typeof FONTS)[number][0]
export const isEditorFont = (value: unknown): value is EditorFont => FONTS.some(([key]) => key === value)
