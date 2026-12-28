// Words with inline maths are stored as one string: "Area is ⟦\pi r^{2}⟧ units".
export const chip = (latex: string) => `⟦${latex}⟧`

export interface Part { math: boolean; value: string }

export const parts = (text: string): Part[] =>
  text.split(/⟦([^⟧]*)⟧/).map((value, i) => ({ math: i % 2 === 1, value })).filter((part) => part.value)

/** "x^2" or "a_n+1" typed in a sentence becomes LaTeX. Words like my_variable stay words. */
export function typedMath(token: string): string | null {
  if (!/[\^_]/.test(token) || /[A-Za-z]{3,}/.test(token)) return null
  const script = String.raw`(?:\{[\w+\-]+\}|\([\w+\-]+\)|-?\d+|[A-Za-z])`
  const shape = new RegExp(String.raw`^(?:[A-Za-z0-9()+\-=.]*[A-Za-z0-9)][\^_]${script})+[A-Za-z0-9()+\-=.]*$`)
  if (!shape.test(token)) return null
  return token.replace(/([\^_])(?:\(([^()]+)\)|(-?\d{2,}|-\d))/g, (_, mark: string, inBrackets?: string, number?: string) => `${mark}{${inBrackets ?? number}}`)
}
