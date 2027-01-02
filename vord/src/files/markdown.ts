import { Marked } from 'marked'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const marked = new Marked({
  // Raw HTML is shown as text, never interpreted.
  renderer: { html: ({ text }) => esc(text) },
  extensions: [
    {
      name: 'highlight', level: 'inline',
      start: (src) => src.indexOf('=='),
      tokenizer(src) {
        const m = /^==(?=\S)([^\n]*?\S)==/.exec(src)
        return m ? { type: 'highlight', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) } : undefined
      },
      renderer(token) { return `<mark>${this.parser.parseInline(token.tokens!)}</mark>` },
    },
    {
      name: 'math', level: 'inline',
      start: (src) => src.indexOf('$'),
      tokenizer(src) {
        const m = /^\$\$([\s\S]+?)\$\$|^\$(?=\S)([^$\n]*?\S)\$(?!\d)/.exec(src)
        return m ? { type: 'math', raw: m[0], latex: (m[1] ?? m[2]).trim(), block: m[1] !== undefined } : undefined
      },
      renderer: (token) => token.block
        ? `<div data-type="block-math" data-latex="${esc(token.latex)}"></div>`
        : `<span data-type="inline-math" data-latex="${esc(token.latex)}"></span>`,
    },
  ],
})

/** Adds the divider row that hand-written pipe tables often miss. */
function repairTables(text: string): string {
  const row = /^\s*\|.*\|\s*$/
  const lines = text.split('\n')
  let fenced = false
  return lines.flatMap((line, i) => {
    if (/^\s*```/.test(line)) fenced = !fenced
    const first = !fenced && row.test(line) && !row.test(lines[i - 1] ?? '')
    if (!first || !row.test(lines[i + 1] ?? '') || /^[\s|:-]+$/.test(lines[i + 1])) return [line]
    return [line, `|${' --- |'.repeat(line.trim().slice(1, -1).split('|').length)}`]
  }).join('\n')
}

export function markdownToHtml(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  let html = ''
  let plain: string[] = []
  const flush = () => {
    if (plain.length) html += marked.parse(repairTables(plain.join('\n')), { async: false })
    plain = []
  }
  let fenced = false
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) fenced = !fenced
    const head = !fenced && /^\s*>\s*\[!(\w+)\]([+-])?\s*(.*)$/.exec(lines[i])
    if (!head) { plain.push(lines[i]); continue }
    flush()
    const body: string[] = []
    while (/^\s*>/.test(lines[i + 1] ?? '') && !/^\s*>\s*\[!/.test(lines[i + 1])) body.push(lines[++i].replace(/^\s*> ?/, ''))
    const [, type, fold, title] = head
    html += `<div data-callout="${type.toLowerCase()}" data-title="${esc(title)}" data-collapsible="${Boolean(fold)}" data-open="${fold !== '-'}">${markdownToHtml(body.join('\n')) || '<p></p>'}</div>`
  }
  flush()
  return html
}

export const looksLikeMarkdown = (text: string) =>
  /==\S[^\n]*?==|^\s*>\s*\[!\w+\]|^\s*\|.+\|\s*$\n^\s*\|.+\|\s*$|^[^\n]*\|[^\n]*\n\s*\|?\s*:?-{3,}|^#{1,6} |^\s*```|\*\*\S[^\n]*?\*\*/m.test(text)
