import type { JSONContent } from '@tiptap/core'

/** A note as Markdown, for pasting into an LLM. */
export function noteMarkdown(node: JSONContent): string {
  const kids = node.content ?? []
  const inline = () => kids.map(noteMarkdown).join('')
  const blocks = () => kids.map(noteMarkdown).filter(Boolean).join('\n\n')
  const list = (mark: (item: JSONContent, i: number) => string) =>
    kids.map((item, i) => {
      const head = mark(item, i)
      const body = (item.content ?? []).map(noteMarkdown).join('\n')
      return head + body.replace(/\n/g, `\n${' '.repeat(head.length)}`)
    }).join('\n')

  switch (node.type) {
    case 'text': {
      let text = node.text ?? ''
      for (const mark of node.marks ?? []) {
        if (mark.type === 'code') text = `\`${text}\``
        else if (mark.type === 'bold') text = `**${text}**`
        else if (mark.type === 'italic') text = `*${text}*`
        else if (mark.type === 'highlight') text = `==${text}==`
        else if (mark.type === 'strike') text = `~~${text}~~`
      }
      return text
    }
    case 'hardBreak': return '\n'
    case 'paragraph': return inline()
    case 'heading': return `${'#'.repeat(node.attrs?.level ?? 1)} ${inline()}`
    case 'inlineMath': return `$${node.attrs?.latex ?? ''}$`
    case 'blockMath': return `$$\n${node.attrs?.latex ?? ''}\n$$`
    case 'pageLink': return node.attrs?.label ?? ''
    case 'pipelineResult': return node.attrs?.markdown ?? ''
    case 'codeBlock': return `\`\`\`${node.attrs?.language ?? ''}\n${inline()}\n\`\`\``
    case 'horizontalRule': return '---'
    case 'bulletList': return list(() => '- ')
    case 'orderedList': return list((_, i) => `${i + (node.attrs?.start ?? 1)}. `)
    case 'taskList': return list((item) => `- [${item.attrs?.checked ? 'x' : ' '}] `)
    case 'blockquote': return blocks().replace(/^/gm, '> ')
    case 'table': {
      const rows = kids.map((row) => `| ${(row.content ?? []).map((cell) => (cell.content ?? []).map(noteMarkdown).join(' ').replace(/\n/g, ' ').replace(/\|/g, '\\|')).join(' | ')} |`)
      if (rows.length) rows.splice(1, 0, `|${' --- |'.repeat(kids[0].content?.length ?? 1)}`)
      return rows.join('\n')
    }
    case 'problem': return JSON.stringify(node.attrs?.problem ?? {}, null, 2)
    default: return blocks()
  }
}
