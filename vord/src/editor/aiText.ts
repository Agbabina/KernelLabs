import { API_BASE } from '../apiBase'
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
  const parts = text.split(/(\$[^$\n]+\$|\\\([^\n]+?\\\)|`[^`\n]+`|\*\*[^\n]+?\*\*|\*[^*\s][^*\n]*\*|\[\[[^\]\n]+\]\])/)
  return parts.filter(Boolean).flatMap((part): JSONContent[] => {
    let match: RegExpMatchArray | null
    if ((match = part.match(/^\$([^$]+)\$$/) ?? part.match(/^\\\((.+)\\\)$/))) return [{ type: 'inlineMath', attrs: { latex: match[1] } }]
    if ((match = part.match(/^`(.+)`$/))) return [{ type: 'text', text: match[1], marks: [{ type: 'code' }] }]
    const styled = part.match(/^\*\*(.+)\*\*$/) ?? part.match(/^\*([^*]+)\*$/)
    if (styled) {
      const mark = { type: part.startsWith('**') ? 'bold' : 'italic' }
      return inlineContent(styled[1], pages).map((node) => node.type === 'text' ? { ...node, marks: [...(node.marks ?? []), mark] } : node)
    }
    const link = part.match(/^\[\[(.+)\]\]$/)
    const page = link && pages.find((item) => item.title === link[1])
    if (page) return [{ type: 'pageLink', attrs: { id: page.id, label: page.title } }]
    return [{ type: 'text', text: part }]
  })
}

/** Cells of a table row. A | inside $maths$ or written as \| stays in its cell. */
function cells(line: string): string[] {
  const parts = line.trim().replace(/^\|/, '').replace(/\|$/, '').match(/(?:\$[^$]*\$|\\.|[^|$\\]|\$)*(?:\||$)/g) ?? []
  if (parts[parts.length - 1] === '') parts.pop()
  return parts.map((part) => part.replace(/\|$/, '').replace(/\\\|/g, '|').trim())
}

const isDivider = (line = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line) && line.includes('|')

/** Turns the AI's Markdown into real, editable editor blocks. */
export function textToBlocks(text: string, pages: PageRef[] = []): JSONContent[] {
  const blocks: JSONContent[] = []
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const paragraph = (value: string): JSONContent => ({ type: 'paragraph', content: inlineContent(value, pages) })
  const listItem = (list: string, item: JSONContent) => {
    const previous = blocks[blocks.length - 1]
    if (previous?.type === list) previous.content!.push(item)
    else blocks.push({ type: list, content: [item] })
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    let match: RegExpMatchArray | null
    if (!line) continue
    if (line.startsWith('```')) {
      const code: string[] = []
      while (++i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i])
      blocks.push({ type: 'codeBlock', attrs: { language: line.slice(3).trim() || null }, content: code.join('\n') ? [{ type: 'text', text: code.join('\n') }] : [] })
    } else if (line === '$$' || line === '\\[') {
      const maths: string[] = []
      while (++i < lines.length && lines[i].trim() !== (line === '$$' ? '$$' : '\\]')) maths.push(lines[i])
      blocks.push({ type: 'blockMath', attrs: { latex: maths.join('\n').trim() } })
    } else if (line.includes('|') && isDivider(lines[i + 1])) {
      const head = cells(line)
      const row = (values: string[], type: string): JSONContent => ({
        type: 'tableRow',
        content: head.map((_, n) => ({ type, content: [paragraph(values[n] ?? '')] })),
      })
      const rows = [row(head, 'tableHeader')]
      i++
      while (lines[i + 1]?.includes('|') && lines[i + 1].trim()) rows.push(row(cells(lines[++i]), 'tableCell'))
      blocks.push({ type: 'table', content: rows })
    } else if ((match = line.match(/^\$\$(.+)\$\$$/) ?? line.match(/^\\\[(.+)\\\]$/))) {
      blocks.push({ type: 'blockMath', attrs: { latex: match[1] } })
    } else if (/^(-{3,}|\*{3,})$/.test(line)) {
      blocks.push({ type: 'horizontalRule' })
    } else if ((match = line.match(/^[-*+] \[([ xX])\] (.+)$/))) {
      listItem('taskList', { type: 'taskItem', attrs: { checked: match[1] !== ' ' }, content: [paragraph(match[2])] })
    } else if ((match = line.match(/^[-*+•] (.+)$/))) listItem('bulletList', { type: 'listItem', content: [paragraph(match[1])] })
    else if ((match = line.match(/^\d+[.)] (.+)$/))) listItem('orderedList', { type: 'listItem', content: [paragraph(match[1])] })
    else if ((match = line.match(/^(#{1,6}) (.+)$/))) {
      blocks.push({ type: 'heading', attrs: { level: Math.min(match[1].length, 3) }, content: inlineContent(match[2], pages) })
    } else if ((match = line.match(/^> ?(.*)$/))) {
      const previous = blocks[blocks.length - 1]
      if (previous?.type === 'blockquote') previous.content!.push(paragraph(match[1]))
      else blocks.push({ type: 'blockquote', content: [paragraph(match[1])] })
    } else blocks.push(paragraph(line))
  }
  return blocks
}

export async function askAi(prompt: string, action: string, input: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/api/ai/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, action, inputs: [input], studyLevel: 'intermediate' }),
    })
  } catch {
    throw new Error('AI service unreachable. Check your connection and try again.')
  }
  const body = await response.json().catch(() => null) as { output?: unknown; detail?: string; message?: string } | null
  if (!response.ok) throw new Error(body?.detail || body?.message || `AI service returned HTTP ${response.status}.`)
  if (typeof body?.output !== 'string') throw new Error('AI service returned an invalid response.')
  return body.output
}
