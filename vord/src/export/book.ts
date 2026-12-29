import type { JSONContent } from '@tiptap/core'

export interface Chapter { title: string; content: JSONContent }

const isTop = (node: JSONContent) => (node.type === 'heading' || node.type === 'toggleHeading') && Number(node.attrs?.level ?? 1) === 1
const text = (node: JSONContent): string => node.text ?? (node.content ?? []).map(text).join('')

/**
 * The blocks to print, marking the headings that open a chapter. A book gets one
 * chapter per page; a single page gets one per level-1 heading.
 */
export function chapterBlocks(title: string, content: JSONContent, pages?: Chapter[]) {
  // A page's opening heading often repeats its title, which is already printed.
  const body = (name: string, doc: JSONContent) => (doc.content ?? []).filter((node, index) =>
    !(index === 0 && isTop(node) && [name, ''].includes(text(node).trim())))
  if (!pages?.length) return body(title, content).map((node) => ({ node, chapter: isTop(node) }))
  return [
    ...body(title, content).map((node) => ({ node, chapter: false })),
    ...pages.flatMap((page) => [
      { node: { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: page.title || 'Untitled' }] } as JSONContent, chapter: true },
      ...body(page.title, page.content).map((node) => ({ node, chapter: false })),
    ]),
  ]
}
