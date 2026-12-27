/** A custom block: a named, coloured set of fields. Notes keep their own copy, so editing a template never breaks them. */
export type FieldKind = 'text' | 'maths'
export interface Field { label: string; kind: FieldKind }
export interface BlockTemplate { id: string; name: string; color: string; fields: Field[] }
export interface BlockData { name: string; color: string; fields: (Field & { value: string })[] }

const text = (label: string): Field => ({ label, kind: 'text' })
const maths = (label: string): Field => ({ label, kind: 'maths' })

export const COLORS = ['#1769d1', '#1b7a50', '#b4530a', '#7c3aed', '#c0314b']

export const BUILT_IN: BlockTemplate[] = [
  { id: 'theorem', name: 'Theorem', color: COLORS[3], fields: [text('Name'), text('Statement'), maths('Formula'), text('Proof')] },
  { id: 'example', name: 'Worked example', color: COLORS[0], fields: [text('Question'), text('Steps'), maths('Working'), maths('Answer')] },
  { id: 'mistake', name: 'Common mistake', color: COLORS[4], fields: [maths('Wrong way'), maths('Right way'), text('Why')] },
  { id: 'formula', name: 'Formula card', color: COLORS[1], fields: [maths('Formula'), text('Meaning of each letter'), text('When to use it')] },
]

const KEY = 'vord.blockTemplates'

export function loadOwn(): BlockTemplate[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(stored)
      ? stored.filter((t): t is BlockTemplate => typeof t?.id === 'string' && typeof t.name === 'string' && Array.isArray(t.fields))
      : []
  } catch {
    return []
  }
}

export const saveOwn = (templates: BlockTemplate[]) => localStorage.setItem(KEY, JSON.stringify(templates))
export const allTemplates = () => [...BUILT_IN, ...loadOwn()]

export const blockContent = ({ name, color, fields }: BlockTemplate) => ({
  type: 'customBlock',
  attrs: { data: { name, color, fields: fields.map((field) => ({ ...field, value: '' })) } satisfies BlockData },
})

export const blockText = (data: BlockData | undefined) =>
  data ? [data.name, ...data.fields.filter((f) => f.value).map((f) => `${f.label}: ${f.kind === 'maths' ? `$${f.value}$` : f.value}`)].join('\n') : ''
