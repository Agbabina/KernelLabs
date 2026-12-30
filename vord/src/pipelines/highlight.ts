import { common, createLowlight } from 'lowlight'
import type { Comment, Element, Text } from 'hast'
import haskell from 'highlight.js/lib/languages/haskell'
import julia from 'highlight.js/lib/languages/julia'
import latex from 'highlight.js/lib/languages/latex'
import matlab from 'highlight.js/lib/languages/matlab'

/** One highlight.js registry for the whole app: the editor's code blocks and any code shown in output. */
export const lowlight = createLowlight(common)
lowlight.register({ haskell, julia, latex, matlab })

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!))

type Node = Element | Comment | Text | { type: 'doctype' }

/** highlight.js output can nest spans (e.g. substitutions inside strings), so walk the tree. */
function toHtml(node: Node): string {
  if (node.type === 'text') return escape(node.value)
  if (node.type !== 'element') return ''
  const classes = (node.properties?.className as string[] | undefined) ?? []
  const classAttribute = classes.length ? ` class="${classes.join(' ')}"` : ''
  return node.children.length ? `<span${classAttribute}>${node.children.map(toHtml).join('')}</span>` : ''
}

/** Plain code with highlight.js classes, or escaped text for a language nobody has registered. */
export function highlightCode(code: string, language?: string): string {
  if (!language || !lowlight.registered(language)) return escape(code)
  return lowlight.highlight(language, code).children.map((node) => toHtml(node as Node)).join('')
}
