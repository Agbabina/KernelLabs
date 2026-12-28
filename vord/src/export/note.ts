import type { JSONContent } from '@tiptap/core'
import katex from 'katex'
import type { BlockData } from '../blocks/templates'
import { normalizeProblem } from '../editor/problemData'

// Notes turned into two other shapes: HTML for the PDF and LaTeX for the .tex file.
const html = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const TEX: Record<string, string> = { '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }
export const texEscape = (text: string) => text.replace(/[\\~^&%$#_{}]/g, (c) => TEX[c] ?? `\\${c}`)

const maths = (latex: string, display: boolean) => katex.renderToString(latex, { throwOnError: false, displayMode: display })

/** Plain text with $inline$ and $$display$$ maths, as used in problems and pipeline results. */
function mixed(text: string, words: (value: string) => string, inline: (latex: string) => string, display: (latex: string) => string): string {
  return text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/).map((part) =>
    part.startsWith('$$') && part.length > 4 ? display(part.slice(2, -2))
      : part.startsWith('$') && part.length > 2 ? inline(part.slice(1, -1))
        : words(part)).join('')
}
const mixedHtml = (text: string) => mixed(text, html, (l) => maths(l, false), (l) => maths(l, true))
const mixedTex = (text: string) => mixed(text, texEscape, (l) => `$${l}$`, (l) => `\\[${l}\\]`)

export function noteToHtml(node: JSONContent): string {
  const inner = () => (node.content ?? []).map(noteToHtml).join('')
  const attrs = node.attrs ?? {}
  switch (node.type) {
    case 'text': {
      let out = html(node.text ?? '')
      for (const mark of node.marks ?? []) {
        const tag = { bold: 'strong', italic: 'em', code: 'code', strike: 's', underline: 'u' }[mark.type]
        if (tag) out = `<${tag}>${out}</${tag}>`
      }
      return out
    }
    case 'paragraph': return `<p>${inner()}</p>`
    case 'heading': case 'toggleHeading': { const level = Math.min(3, Number(attrs.level ?? 1) + 1); return `<h${level}>${inner()}</h${level}>` }
    case 'bulletList': return `<ul>${inner()}</ul>`
    case 'orderedList': return `<ol>${inner()}</ol>`
    case 'listItem': return `<li>${inner()}</li>`
    case 'taskList': return `<ul class="tasks">${inner()}</ul>`
    case 'taskItem': return `<li>${attrs.checked ? '☑' : '☐'} ${inner()}</li>`
    case 'blockquote': return `<blockquote>${inner()}</blockquote>`
    case 'codeBlock': return `<pre>${inner()}</pre>`
    case 'horizontalRule': return '<hr>'
    case 'hardBreak': return '<br>'
    case 'table': return `<table>${inner()}</table>`
    case 'tableRow': return `<tr>${inner()}</tr>`
    case 'tableHeader': return `<th>${inner()}</th>`
    case 'tableCell': return `<td>${inner()}</td>`
    case 'image': return /^data:image\//.test(attrs.src ?? '') ? `<img src="${html(attrs.src)}" alt="">` : ''
    case 'inlineMath': return maths(attrs.latex ?? '', false)
    case 'blockMath': return maths(attrs.latex ?? '', true)
    case 'pageLink': return `<em>${html(attrs.label ?? '')}</em>`
    case 'callout': return `<div class="callout-box"><h3>${html(attrs.title || String(attrs.type ?? 'note').toUpperCase())}</h3>${inner()}</div>`
    case 'problem': {
      const p = normalizeProblem(attrs.data ?? attrs)
      return `<div class="callout-box"><h3>Problem</h3><p>${mixedHtml(p.statement)}</p>${p.solution ? `<h3>Solution</h3><p>${mixedHtml(p.solution)}</p>` : ''}</div>`
    }
    case 'customBlock': {
      const data = attrs.data as BlockData
      return `<div class="callout-box" style="border-color:${html(data.color)}"><h3>${html(data.name)}</h3>${data.fields.filter((f) => f.value).map((f) =>
        `<p><b>${html(f.label)}</b></p>${f.kind === 'maths' ? maths(f.value, true) : `<p>${mixedHtml(f.value)}</p>`}`).join('')}</div>`
    }
    case 'pipelineResult': return `<div class="callout-box"><h3>${html(attrs.title ?? '')}</h3><p>${mixedHtml(attrs.markdown ?? '')}</p></div>`
    default: return inner()
  }
}

export function noteToTex(node: JSONContent): string {
  const inner = () => (node.content ?? []).map(noteToTex).join('')
  const attrs = node.attrs ?? {}
  const env = (name: string, body = inner()) => `\\begin{${name}}\n${body}\\end{${name}}\n\n`
  const box = (title: string, body: string) => `\\subsubsection*{${texEscape(title)}}\n${env('quote', body)}`
  switch (node.type) {
    case 'text': {
      let out = texEscape(node.text ?? '')
      for (const mark of node.marks ?? []) {
        const command = { bold: 'textbf', italic: 'emph', code: 'texttt', underline: 'underline' }[mark.type]
        if (command) out = `\\${command}{${out}}`
      }
      return out
    }
    case 'paragraph': { const body = inner(); return body ? `${body}\n\n` : '' }
    case 'heading': case 'toggleHeading': return `\\${['section', 'subsection', 'subsubsection'][Math.min(2, Number(attrs.level ?? 1) - 1)]}*{${inner()}}\n`
    case 'bulletList': return env('itemize')
    case 'orderedList': return env('enumerate')
    case 'taskList': return env('itemize')
    case 'listItem': return `\\item ${inner()}`
    case 'taskItem': return `\\item[${attrs.checked ? '$\\boxtimes$' : '$\\square$'}] ${inner()}`
    case 'blockquote': return env('quote')
    // A closing line inside the code would end the block early.
    case 'codeBlock': return env('verbatim', `${(node.content ?? []).map((c) => c.text ?? '').join('').replace(/\\end\{verbatim\}/g, '\\end {verbatim}')}\n`)
    case 'horizontalRule': return '\\noindent\\rule{\\linewidth}{0.4pt}\n\n'
    case 'hardBreak': return '\\\\\n'
    case 'table': {
      const columns = node.content?.[0]?.content?.length ?? 1
      const rows = (node.content ?? []).map((row) => (row.content ?? []).map((cell) => noteToTex(cell).trim()).join(' & ')).join(' \\\\ \\hline\n')
      return `\\noindent\\begin{tabular}{|${'l|'.repeat(columns)}}\n\\hline\n${rows} \\\\ \\hline\n\\end{tabular}\n\n`
    }
    case 'image': return '% A picture was here. Add it with \\includegraphics.\n'
    case 'inlineMath': return `$${attrs.latex ?? ''}$`
    case 'blockMath': return `\\[\n${attrs.latex ?? ''}\n\\]\n\n`
    case 'pageLink': return `\\emph{${texEscape(attrs.label ?? '')}}`
    case 'callout': return box(attrs.title || String(attrs.type ?? 'note').toUpperCase(), inner())
    case 'problem': {
      const p = normalizeProblem(attrs.data ?? attrs)
      return box('Problem', `${mixedTex(p.statement)}\n`) + (p.solution ? box('Solution', `${mixedTex(p.solution)}\n`) : '')
    }
    case 'customBlock': {
      const data = attrs.data as BlockData
      return box(data.name, data.fields.filter((f) => f.value).map((f) =>
        `\\textbf{${texEscape(f.label)}}\n${f.kind === 'maths' ? `\\[${f.value}\\]\n` : `\n${mixedTex(f.value)}\n\n`}`).join(''))
    }
    case 'pipelineResult': return box(attrs.title ?? '', `${mixedTex(attrs.markdown ?? '')}\n`)
    default: return inner()
  }
}

/** A complete file that compiles as it is, for example on Overleaf. */
export const texDocument = (title: string, body: string) =>
  `\\documentclass[11pt]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=2.5cm]{geometry}
\\usepackage{amsmath,amssymb}
\\title{${texEscape(title)}}
\\date{}
\\begin{document}
\\maketitle

${body}\\end{document}
`
