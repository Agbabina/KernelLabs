import type { JSONContent } from '@tiptap/core'
import type { Node as PmNode } from '@tiptap/pm/model'
import type { PageRef } from './pages'

export const AI_TASKS = [
  { label: 'Fix grammar', action: 'rewrite', prompt: 'Fix only the grammar, spelling and punctuation. Keep the wording, line breaks, $math$ and [[links]]. Reply with the corrected text only.' },
  { label: 'Bullet points', action: 'summarize', prompt: 'Summarize into short bullet points, each starting with "- ". Reply with the bullets only, without headings.' },
  { label: 'Action items', action: 'extract', prompt: 'List the action items, each starting with "- [ ] ". Reply with the list only. If there are none, reply "No action items found."' },
] as const

/** Blocks that can be replaced with plain AI text without losing anything important. */
const REPLACEABLE = new Set(['paragraph', 'heading', 'text', 'inlineMath', 'blockMath', 'pageLink', 'hardBreak', 'bulletList', 'orderedList', 'listItem'])

export function canReplace(doc: PmNode, from: number, to: number): boolean {
  let safe = true
  doc.nodesBetween(from, to, (node) => { if (!REPLACEABLE.has(node.type.name)) safe = false })
  return safe
}

export const selectedText = (doc: PmNode, from: number, to: number) =>
  doc.textBetween(from, to, '\n', (leaf) => {
    if (leaf.type.name === 'inlineMath') return `$${leaf.attrs.latex}$`
    if (leaf.type.name === 'blockMath') return `$$${leaf.attrs.latex}$$`
    if (leaf.type.name === 'pageLink') return `[[${leaf.attrs.label}]]`
    return '\n'
  })

export function inlineContent(text: string, pages: PageRef[]): JSONContent[] {
  return text.split(/(\$[^$\n]+\$|\[\[[^\]\n]+\]\])/).filter(Boolean).map((part) => {
    if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
      return { type: 'inlineMath', attrs: { latex: part.slice(1, -1) } }
    }
    const link = part.match(/^\[\[(.+)\]\]$/)
    const page = link && pages.find((item) => item.title === link[1])
    if (page) return { type: 'pageLink', attrs: { id: page.id, label: page.title } }
    return { type: 'text', text: part }
  })
}

/** Turns the AI's simple Markdown into editor blocks. */
export function textToBlocks(text: string, pages: PageRef[] = []): JSONContent[] {
  const blocks: JSONContent[] = []
  const paragraph = (value: string): JSONContent => ({ type: 'paragraph', content: inlineContent(value, pages) })
  const listItem = (list: string, item: JSONContent) => {
    const previous = blocks[blocks.length - 1]
    if (previous?.type === list) previous.content!.push(item)
    else blocks.push({ type: list, content: [item] })
  }
  for (const raw of text.replace(/\*\*(.+?)\*\*/g, '$1').split('\n')) {
    const line = raw.trim()
    let match: RegExpMatchArray | null
    if (!line) continue
    if ((match = line.match(/^\$\$(.+)\$\$$/))) blocks.push({ type: 'blockMath', attrs: { latex: match[1] } })
    else if ((match = line.match(/^[-*] \[([ xX])\] (.+)$/))) {
      listItem('taskList', { type: 'taskItem', attrs: { checked: match[1] !== ' ' }, content: [paragraph(match[2])] })
    } else if ((match = line.match(/^[-*•] (.+)$/))) listItem('bulletList', { type: 'listItem', content: [paragraph(match[1])] })
    else if ((match = line.match(/^\d+[.)] (.+)$/))) listItem('orderedList', { type: 'listItem', content: [paragraph(match[1])] })
    else if ((match = line.match(/^(#{1,3}) (.+)$/))) {
      blocks.push({ type: 'heading', attrs: { level: match[1].length }, content: inlineContent(match[2], pages) })
    } else blocks.push(paragraph(line))
  }
  return blocks
}

export async function askAi(prompt: string, action: string, input: string): Promise<string> {
  let response: Response
  try {
    response = await fetch('http://localhost:8080/api/ai/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, action, inputs: [input], studyLevel: 'intermediate' }),
    })
  } catch {
    throw new Error('AI service unreachable. Check that it is running on localhost:8080.')
  }
  const body = await response.json().catch(() => null) as { output?: unknown; detail?: string; message?: string } | null
  if (!response.ok) throw new Error(body?.detail || body?.message || `AI service returned HTTP ${response.status}.`)
  if (typeof body?.output !== 'string') throw new Error('AI service returned an invalid response.')
  return body.output
}
