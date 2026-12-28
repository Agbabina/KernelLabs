import type { JSONContent } from '@tiptap/core'
import { blockText } from '../blocks/templates'

/** Plain text of a document, including LaTeX and code, for titles and search. */
export function docText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'inlineMath' || node.type === 'blockMath') return ` ${node.attrs?.latex ?? ''} `
  if (node.type === 'pageLink') return node.attrs?.label ?? ''
  if (node.type === 'pipelineResult') return node.attrs?.markdown ?? ''
  if (node.type === 'customBlock') return blockText(node.attrs?.data)
  const inline = node.content?.some((c) => c.type === 'text' || c.type === 'inlineMath' || c.type === 'pageLink')
  return (node.content ?? []).map(docText).join(inline ? '' : '\n')
}

export const docTitle = (doc: JSONContent): string =>
  docText(doc).split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 80) ?? 'Untitled'
