import type { JSONContent } from '@tiptap/core'
import katex from 'katex'
import { Fragment, type ReactNode } from 'react'

function renderMath(latex: string, displayMode: boolean, key: string): ReactNode {
  const html = katex.renderToString(latex, { throwOnError: false, displayMode })
  return displayMode
    ? <div key={key} className="solution-math-display" dangerouslySetInnerHTML={{ __html: html }} />
    : <span key={key} className="solution-math-inline" dangerouslySetInnerHTML={{ __html: html }} />
}

function renderNode(node: JSONContent, key: string): ReactNode {
  const children = (node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))
  const attrs = node.attrs ?? {}

  if (node.type === 'text') {
    let value: ReactNode = node.text ?? ''
    for (const mark of node.marks ?? []) {
      if (mark.type === 'bold') value = <strong>{value}</strong>
      else if (mark.type === 'italic') value = <em>{value}</em>
      else if (mark.type === 'strike') value = <del>{value}</del>
      else if (mark.type === 'code') value = <code>{value}</code>
      else if (mark.type === 'link') value = <a href={String(mark.attrs?.href ?? '#')}>{value}</a>
    }
    return <Fragment key={key}>{value}</Fragment>
  }
  if (node.type === 'inlineMath') return renderMath(String(attrs.latex ?? ''), false, key)
  if (node.type === 'blockMath') return renderMath(String(attrs.latex ?? ''), true, key)
  if (node.type === 'doc') return <Fragment key={key}>{children}</Fragment>
  if (node.type === 'paragraph') return <p key={key}>{children}</p>
  if (node.type === 'heading') {
    const heading = Math.max(1, Math.min(6, Number(attrs.level ?? 2)))
    const headingText = (node.content ?? [])
      .filter((child) => child.type === 'text')
      .map((child) => child.text ?? '')
      .join('')
      .trim()
      .toLowerCase()
    const finalAnswer = headingText === 'final answer'
    if (heading === 1) return <h1 key={key} className={finalAnswer ? 'solution-final-answer' : undefined}>{children}</h1>
    if (heading === 2) return <h2 key={key} className={finalAnswer ? 'solution-final-answer' : undefined}>{children}</h2>
    if (heading === 3) return <h3 key={key}>{children}</h3>
    if (heading === 4) return <h4 key={key}>{children}</h4>
    if (heading === 5) return <h5 key={key}>{children}</h5>
    return <h6 key={key}>{children}</h6>
  }
  if (node.type === 'bulletList') return <ul key={key}>{children}</ul>
  if (node.type === 'orderedList') return <ol key={key} start={Number(attrs.start ?? 1)}>{children}</ol>
  if (node.type === 'listItem') return <li key={key}>{children}</li>
  if (node.type === 'taskList') return <ul key={key} className="solution-task-list">{children}</ul>
  if (node.type === 'taskItem') return <li key={key}><span aria-hidden="true">{attrs.checked ? '☑' : '☐'}</span>{children}</li>
  if (node.type === 'blockquote') return <blockquote key={key}>{children}</blockquote>
  if (node.type === 'hardBreak') return <br key={key} />
  if (node.type === 'horizontalRule') return <hr key={key} />
  if (node.type === 'codeBlock') return <pre key={key}><code>{children}</code></pre>
  if (node.type === 'table') return <div key={key} className="solution-table-wrap"><table>{children}</table></div>
  if (node.type === 'tableRow') return <tr key={key}>{children}</tr>
  if (node.type === 'tableHeader') return <th key={key}>{children}</th>
  if (node.type === 'tableCell') return <td key={key}>{children}</td>
  if (node.type === 'pageLink') return <span key={key} className="solution-page-link">{String(attrs.label ?? '')}</span>
  if (node.type === 'image') return <img key={key} src={String(attrs.src ?? '')} alt={String(attrs.alt ?? 'Solution image')} />
  if (node.type === 'callout') return <aside key={key} className="solution-callout">{children}</aside>
  if (children.length) return <div key={key}>{children}</div>
  if (node.text) return <p key={key}>{node.text}</p>
  return null
}

export function renderSolutionContent(document: JSONContent): ReactNode {
  return renderNode(document, 'solution-document')
}
