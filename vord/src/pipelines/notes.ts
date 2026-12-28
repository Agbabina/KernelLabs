import type { JSONContent } from '@tiptap/core'
import { blockText } from '../blocks/templates'
import { upsertPipelineResult, type PipelineResult } from './results'

/** A note as Markdown-like text, so a Note card can feed it to other cards. */
export function noteToText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'inlineMath') return `$${node.attrs?.latex ?? ''}$`
  if (node.type === 'blockMath') return `$$${node.attrs?.latex ?? ''}$$`
  if (node.type === 'pageLink') return node.attrs?.label ?? ''
  if (node.type === 'pipelineResult') return node.attrs?.markdown ?? ''
  if (node.type === 'customBlock') return blockText(node.attrs?.data)
  if (node.type === 'hardBreak') return '\n'
  const inline = node.content?.some((c) => c.type === 'text' || c.type === 'inlineMath' || c.type === 'pageLink')
  const text = (node.content ?? []).map(noteToText).join(inline ? '' : '\n')
  return node.type === 'heading' ? `${'#'.repeat(node.attrs?.level ?? 1)} ${text}` : text
}

/** The typed title, else the first line of the content, else the card's name. */
export function noteTitleFor(typed: string, markdown: string, fallback: string): string {
  const firstLine = markdown.split('\n')
    .map((line) => line.replace(/^[#>\-*\s]+/, '').replace(/[*_`]/g, '').trim())
    .find(Boolean)
  return (typed.trim() || firstLine || fallback.trim() || 'Untitled').slice(0, 80)
}

/** A new note: a heading, then one result block for each connected card. */
export function newNoteContent(title: string, results: PipelineResult[]): JSONContent {
  const start: JSONContent = {
    type: 'doc',
    content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] }],
  }
  return results.reduce(upsertPipelineResult, start)
}
