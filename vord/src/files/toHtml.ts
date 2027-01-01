import { marked } from 'marked'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const math = (latex: string, block: boolean) =>
  block ? `<div data-type="block-math" data-latex="${esc(latex.trim())}"></div>` : `<span data-type="inline-math" data-latex="${esc(latex.trim())}"></span>`

/** Common LaTeX only: sections, lists, emphasis and equations. */
function texToHtml(tex: string): string {
  const body = tex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/)?.[1] ?? tex
  const kept: string[] = []
  const keep = (html: string) => `\u0000${kept.push(html) - 1}\u0000`
  let s = body.replace(/(^|[^\\])%.*$/gm, '$1')
  s = s.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\begin\{(equation\*?|align\*?)\}([\s\S]+?)\\end\{\3\}/g,
    (_, a, b, env, c) => `\n\n${keep(math(a ?? b ?? (env.startsWith('align') ? `\\begin{aligned}${c}\\end{aligned}` : c), true))}\n\n`)
  s = s.replace(/\\\(([\s\S]+?)\\\)|(?<!\\)\$([^$\n]+?)\$/g, (_, a, b) => keep(math(a ?? b, false)))
  s = esc(s)
    .replace(/\\(sub)*section\*?\{([^}]*)\}/g, (m, _s, t) => `\n\n<h${m.startsWith('\\subsub') ? 3 : m.startsWith('\\sub') ? 2 : 1}>${t}</h${m.startsWith('\\subsub') ? 3 : m.startsWith('\\sub') ? 2 : 1}>\n\n`)
    .replace(/\\textbf\{([^}]*)\}/g, '<strong>$1</strong>')
    .replace(/\\(?:textit|emph)\{([^}]*)\}/g, '<em>$1</em>')
    .replace(/\\begin\{itemize\}/g, '\n\n<ul>').replace(/\\end\{itemize\}/g, '</ul>\n\n')
    .replace(/\\begin\{enumerate\}/g, '\n\n<ol>').replace(/\\end\{enumerate\}/g, '</ol>\n\n')
    .replace(/\\item\s*([^\n]*)/g, '<li>$1</li>')
  return s.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    .map((part) => (/^(<(h\d|ul|ol)|\u0000\d+\u0000$)/.test(part) ? part : `<p>${part}</p>`)).join('')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)])
}

const CODE: Record<string, string> = { js: 'javascript', ts: 'typescript', py: 'python', cs: 'csharp', java: 'java', c: 'cpp', cpp: 'cpp', json: 'json', html: 'html', css: 'css', sql: 'sql', rs: 'rust', go: 'go' }

export const ACCEPT = ['md', 'markdown', 'txt', 'tex', 'pdf', ...Object.keys(CODE)].map((e) => `.${e}`).join(',')

export async function fileToHtml(file: File): Promise<string> {
  const ext = file.name.split('.').pop()!.toLowerCase()
  if (ext === 'pdf') {
    const { pdfLines } = await import('./pdf')
    return (await pdfLines(file)).map((line) => `<p>${esc(line.join(' '))}</p>`).join('')
  }
  const text = await file.text()
  if (ext === 'tex') return texToHtml(text)
  if (CODE[ext]) return `<pre><code class="language-${CODE[ext]}">${esc(text)}</code></pre>`
  // Raw HTML in Markdown is shown as text rather than interpreted.
  return marked.parse(text.replace(/<(?=[a-z!/])/gi, '&lt;'), { async: false })
}
