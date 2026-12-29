import katex from 'katex'
import { Fragment, type ReactNode } from 'react'
import { highlightCode } from './highlight'

const INLINE_PARTS = /(\\\[[\s\S]+?\\\]|\\\([^)]+?\\\)|\$\$[\s\S]+?\$\$|\$[^$\n]+\$|`[^`]+`|\*\*[\s\S]+?\*\*|~~[\s\S]+?~~|\*[^*]+\*)/g

function mathNode(latex: string, display: boolean, key: string | number) {
  const html = katex.renderToString(latex, { throwOnError: false, displayMode: display })
  return display
    ? <div key={key} className="pipeline-math-display" dangerouslySetInnerHTML={{ __html: html }} />
    : <span key={key} dangerouslySetInnerHTML={{ __html: html }} />
}

function renderInline(text: string, keyPrefix = 'inline'): ReactNode[] {
  return text.split(INLINE_PARTS).map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (part.startsWith('$$') && part.endsWith('$$')) return mathNode(part.slice(2, -2), true, key)
    if (part.startsWith('\\[') && part.endsWith('\\]')) return mathNode(part.slice(2, -2), true, key)
    if (part.startsWith('\\(') && part.endsWith('\\)')) return mathNode(part.slice(2, -2), false, key)
    if (part.startsWith('$') && part.endsWith('$')) return mathNode(part.slice(1, -1), false, key)
    if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (part.startsWith('~~') && part.endsWith('~~')) return <del key={key}>{part.slice(2, -2)}</del>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>
    return <Fragment key={key}>{part}</Fragment>
  })
}

function isBlockStart(line: string) {
  return /^#{1,6}\s|^\s*[-*+]\s|^\s*\d+\.\s|^>\s?|^```|^\$\$\s*$|^\\\[\s*$/.test(line)
}

export function renderMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim()) { index++; continue }

    const displayLine = line.trim().match(/^\$\$([\s\S]+)\$\$$/)
    if (displayLine) {
      blocks.push(mathNode(displayLine[1], true, blocks.length))
      index++
      continue
    }

    if (line.startsWith('```')) {
      const language = line.slice(3).trim()
      const code: string[] = []
      index++
      while (index < lines.length && !lines[index].startsWith('```')) code.push(lines[index++])
      if (index < lines.length) index++
      blocks.push(
        <pre key={blocks.length} className="pipeline-code" data-language={language || undefined}>
          <code data-language={language || undefined} dangerouslySetInnerHTML={{ __html: highlightCode(code.join('\n'), language) }} />
        </pre>,
      )
      continue
    }

    if (/^\$\$\s*$/.test(line)) {
      const formula: string[] = []
      index++
      while (index < lines.length && !/^\$\$\s*$/.test(lines[index])) formula.push(lines[index++])
      if (index < lines.length) index++
      blocks.push(mathNode(formula.join('\n'), true, blocks.length))
      continue
    }

    if (/^\\\[\s*$/.test(line)) {
      const formula: string[] = []
      index++
      while (index < lines.length && !/^\\\]\s*$/.test(lines[index])) formula.push(lines[index++])
      if (index < lines.length) index++
      blocks.push(mathNode(formula.join('\n'), true, blocks.length))
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      const children = renderInline(heading[2])
      blocks.push(
        <Fragment key={blocks.length}>
          {level === 1 ? <h1>{children}</h1>
            : level === 2 ? <h2>{children}</h2>
              : level === 3 ? <h3>{children}</h3>
                : level === 4 ? <h4>{children}</h4>
                  : level === 5 ? <h5>{children}</h5>
                    : <h6>{children}</h6>}
        </Fragment>,
      )
      index++
      continue
    }

    if (/^\s*[-*+]\s/.test(line)) {
      const items: ReactNode[] = []
      while (index < lines.length && /^\s*[-*+]\s/.test(lines[index])) {
        items.push(<li key={items.length}>{renderInline(lines[index].replace(/^\s*[-*+]\s/, ''))}</li>)
        index++
      }
      blocks.push(<ul key={blocks.length}>{items}</ul>)
      continue
    }

    if (/^\s*\d+\.\s/.test(line)) {
      const items: ReactNode[] = []
      while (index < lines.length && /^\s*\d+\.\s/.test(lines[index])) {
        items.push(<li key={items.length}>{renderInline(lines[index].replace(/^\s*\d+\.\s/, ''))}</li>)
        index++
      }
      blocks.push(<ol key={blocks.length}>{items}</ol>)
      continue
    }

    if (/^>\s?/.test(line)) {
      const quote: ReactNode[] = []
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(...renderInline(lines[index].replace(/^>\s?/, ''), `quote-${index}`))
        if (index + 1 < lines.length && /^>\s?/.test(lines[index + 1])) quote.push(<br key={`br-${index}`} />)
        index++
      }
      blocks.push(<blockquote key={blocks.length}>{quote}</blockquote>)
      continue
    }

    const paragraph = [line]
    index++
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) paragraph.push(lines[index++])
    blocks.push(<p key={blocks.length}>{renderInline(paragraph.join('\n'))}</p>)
  }

  return blocks
}
