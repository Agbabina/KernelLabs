/** A solution is a list of JSON blocks. Maths is stored as MathLive LaTeX, one string per line. */
export type Block =
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'equation'; lines: string[]; inline?: boolean }
  | { id: string; type: 'step'; text: string; lines: string[] }
  | { id: string; type: 'answer'; text: string; lines: string[] }
  | { id: string; type: 'callout'; kind: CalloutKind; text: string }
  | { id: string; type: 'image'; src: string; caption: string }

export const CALLOUT_KINDS = { note: 'Note', tip: 'Tip', warning: 'Watch out', key: 'Key idea' } as const
export type CalloutKind = keyof typeof CALLOUT_KINDS

export type BlockType = Block['type']

export interface Solution {
  id: string
  title: string
  question: { text: string; lines: string[] }
  blocks: Block[]
  createdAt: number
  updatedAt: number
}

export function newBlock(type: BlockType, src = ''): Block {
  const id = crypto.randomUUID()
  switch (type) {
    case 'heading': return { id, type, text: '' }
    case 'text': return { id, type, text: '' }
    case 'equation': return { id, type, lines: [''] }
    case 'step': return { id, type, text: '', lines: [''] }
    case 'callout': return { id, type, kind: 'note', text: '' }
    case 'answer': return { id, type, text: '', lines: [''] }
    case 'image': return { id, type, src, caption: '' }
  }
}

export function newSolution(): Solution {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    title: '',
    question: { text: '', lines: [''] },
    blocks: [newBlock('step')],
    createdAt: now,
    updatedAt: now,
  }
}
