import katex from 'katex'
import { Fragment, type ReactNode } from 'react'
import { parts } from './inline'
import { cleanLatex, toDisplayLatex } from './latex'
import { CALLOUT_KINDS, type Block, type Solution } from './types'
import '../export/sheet.css'
import { lookVars, type PdfLook } from '../export/styles'

function Tex({ lines, inline }: { lines: string[]; inline?: boolean }) {
  const latex = toDisplayLatex(lines)
  if (!latex) return null
  const html = katex.renderToString(latex, { throwOnError: false, displayMode: !inline })
  return inline
    ? <span dangerouslySetInnerHTML={{ __html: html }} />
    : <div className="sheet-math" dangerouslySetInnerHTML={{ __html: html }} />
}

/** Words with their inline maths typeset. */
const rich = (text: string) => parts(text).map((part, i) => part.math
  ? <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(cleanLatex(part.value), { throwOnError: false }) }} />
  : <Fragment key={i}>{marked(part.value)}</Fragment>)

/** **bold** and ==highlighted== words. */
const marked = (text: string) => text.split(/(\*\*[^*]+\*\*|==[^=]+==)/).map((piece, i) => i % 2 === 0 ? piece
  : piece.startsWith('*') ? <strong key={i}>{piece.slice(2, -2)}</strong> : <mark key={i}>{piece.slice(2, -2)}</mark>)

type Group = { key: string; node: ReactNode; heading?: boolean }

/** Inline equations join the paragraphs around them; everything else stands alone. */
function groups(blocks: Block[]): Group[] {
  const out: Group[] = []
  let step = 0
  let flow: ReactNode[] = []
  let flowKey = ''
  const flush = () => {
    if (flow.length) out.push({ key: flowKey, node: <p>{flow}</p> })
    flow = []
  }
  for (const [index, block] of blocks.entries()) {
    const before = blocks[index - 1]
    const isInline = block.type === 'equation' && block.inline
    const followsInline = block.type === 'text' && before?.type === 'equation' && before.inline
    if (isInline || (block.type === 'text' && (flow.length ? followsInline : true))) {
      if (!flow.length) flowKey = block.id
      flow.push(
        <Fragment key={block.id}>
          {block.type === 'equation' ? <> <Tex lines={block.lines} inline /> </> : block.type === 'text' ? rich(block.text) : null}
        </Fragment>,
      )
      continue
    }
    flush()
    if (block.type === 'text') { flowKey = block.id; flow = [<Fragment key={block.id}>{rich(block.text)}</Fragment>]; continue }
    if (block.type === 'heading' && block.text) out.push({ key: block.id, heading: true, node: <h2>{block.text}</h2> })
    else if (block.type === 'equation') out.push({ key: block.id, node: <Tex lines={block.lines} /> })
    else if (block.type === 'step') {
      step++
      out.push({ key: block.id, node: <div className="sheet-card"><h3>Step {step}</h3>{block.text && <p>{rich(block.text)}</p>}<Tex lines={block.lines} /></div> })
    } else if (block.type === 'callout') {
      out.push({ key: block.id, node: <div className="sheet-card sheet-callout" data-kind={block.kind}><h3>{CALLOUT_KINDS[block.kind]}</h3><p>{rich(block.text)}</p></div> })
    } else if (block.type === 'answer') {
      out.push({ key: block.id, node: <div className="sheet-answer"><h3>Final answer</h3>{block.text && <p>{rich(block.text)}</p>}<Tex lines={block.lines} /></div> })
    } else if (block.type === 'image') {
      out.push({ key: block.id, node: <figure><img src={block.src} alt={block.caption || 'Diagram'} />{block.caption && <figcaption>{block.caption}</figcaption>}</figure> })
    }
  }
  flush()
  return out
}

/** The typeset solution. The preview and the PDF both draw this. */
export function Sheet({ solution, look }: { solution: Solution; look: PdfLook }) {
  const { question } = solution
  return (
    <article className="sheet" style={lookVars(look) as React.CSSProperties}>
      <div data-pdf-block><div className="sheet-cover"><small>Vord solution</small><h1>{solution.title || 'Untitled solution'}</h1></div></div>
      {(question.text || toDisplayLatex(question.lines)) && (
        <div data-pdf-block>
          <div className="sheet-question">
            <h3>Question</h3>
            {question.text && <p>{rich(question.text)}</p>}
            <Tex lines={question.lines} />
          </div>
        </div>
      )}
      {groups(solution.blocks).map((group) => (
        <div key={group.key} data-pdf-block data-pdf-heading={group.heading || undefined}>{group.node}</div>
      ))}
    </article>
  )
}
