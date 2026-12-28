import katex from 'katex'
import type { MathfieldElement } from 'mathlive'
import { useEffect, useRef, useState } from 'react'
import { MathField } from './MathField'
import { RichText, type RichElement } from './RichText'
import { TEMPLATES, type Template } from './templates'
import { CALLOUT_KINDS, newBlock, type Block, type BlockType, type Solution } from './types'

const ADD: [BlockType, string][] = [
  ['step', 'Step'], ['equation', 'Equation'], ['text', 'Text'], ['heading', 'Heading'], ['callout', 'Callout'], ['answer', 'Final answer'],
]
const NAMES: Record<BlockType, string> = {
  heading: 'Heading', text: 'Text', equation: 'Equation', step: 'Step', answer: 'Final answer', image: 'Diagram', callout: 'Callout',
}

/** Shrinks a chosen picture so saved solutions and PDFs stay small. */
async function readImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const ratio = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * ratio)
  canvas.height = Math.round(bitmap.height * ratio)
  const draw = canvas.getContext('2d')!
  draw.fillStyle = '#fff'
  draw.fillRect(0, 0, canvas.width, canvas.height)
  draw.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

function Text({ value, label, rows = 2, autoFocus, onChange }: { value: string; label: string; rows?: number; autoFocus?: boolean; onChange: (value: string) => void }) {
  return <textarea autoFocus={autoFocus} className="sol-text" aria-label={label} placeholder={label} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
}

export function SolutionEditor({ solution, onChange }: { solution: Solution; onChange: (next: Solution) => void }) {
  // The box the maths buttons write into: the last one touched.
  const target = useRef<HTMLElement | null>(null)
  const [group, setGroup] = useState('Basic')
  const [focusKey, setFocusKey] = useState('')
  const [imageError, setImageError] = useState('')
  const root = useRef<HTMLDivElement>(null)
  // Where the next block goes: after the block last touched.
  const current = useRef('')

  useEffect(() => {
    const keyboard = window.mathVirtualKeyboard
    if (!keyboard) return
    // Lift the editor above the on-screen maths keyboard.
    const lift = () => {
      const height = keyboard.visible ? keyboard.boundingRect.height : 0
      document.documentElement.style.setProperty('--math-keyboard', `${height}px`)
      document.documentElement.classList.toggle('math-keyboard-open', height > 0)
      // Only the document scrolls; scrollIntoView would also drag the whole page up.
      if (height) requestAnimationFrame(() => {
        const scroll = root.current?.querySelector('.sol-scroll')
        const box = document.activeElement?.getBoundingClientRect()
        if (scroll && box && box.bottom > scroll.getBoundingClientRect().bottom) {
          scroll.scrollBy({ top: box.bottom - scroll.getBoundingClientRect().bottom + 12 })
        }
      })
    }
    keyboard.addEventListener('geometrychange', lift)
    return () => {
      keyboard.removeEventListener('geometrychange', lift)
      keyboard.hide()
      document.documentElement.style.removeProperty('--math-keyboard')
      document.documentElement.classList.remove('math-keyboard-open')
    }
  }, [])

  function place(template: Template) {
    const box = target.current?.isConnected ? target.current : root.current?.querySelector<HTMLElement>('.sol-rich')
    if (!box) return
    if (box.tagName === 'MATH-FIELD') (box as MathfieldElement).insert(template.insert, { focus: true, selectionMode: 'placeholder' })
    else (box as RichElement).insertMath(template.insert)
  }

  const setBlocks = (blocks: Block[]) => onChange({ ...solution, blocks })
  const patch = (id: string, change: Partial<Block>) =>
    setBlocks(solution.blocks.map((block) => block.id === id ? { ...block, ...change } as Block : block))

  function insert(block: Block) {
    const at = solution.blocks.findIndex((item) => item.id === current.current)
    const blocks = [...solution.blocks]
    blocks.splice(at < 0 ? blocks.length : at + 1, 0, block)
    current.current = block.id
    setFocusKey(`${block.id}:0`)
    setBlocks(blocks)
  }

  function move(index: number, by: number) {
    const blocks = [...solution.blocks]
    const [block] = blocks.splice(index, 1)
    blocks.splice(index + by, 0, block)
    setBlocks(blocks)
  }

  function maths(owner: string, lines: string[], label: string, save: (lines: string[]) => void) {
    // Enter passes the field's own text, in case the last keystroke has not been saved yet.
    const addLine = (after: number, latex = lines[after]) => {
      setFocusKey(`${owner}:${after + 1}`)
      save([...lines.slice(0, after), latex, '', ...lines.slice(after + 1)])
    }
    return (
      <div className="sol-lines">
        {lines.map((line, index) => (
          // Keyed by length too, so removing a line cannot leave stale text behind.
          <div className="sol-line" key={`${lines.length}-${index}`}>
            <MathField
              value={line}
              label={`${label}, line ${index + 1}`}
              autoFocus={focusKey === `${owner}:${index}`}
              onChange={(latex) => save(lines.map((item, i) => i === index ? latex : item))}
              onEnter={(latex) => addLine(index, latex)}
            />
            {lines.length > 1 && (
              <button type="button" aria-label={`Remove line ${index + 1}`} onClick={() => save(lines.filter((_, i) => i !== index))}>×</button>
            )}
          </div>
        ))}
        <button type="button" className="sol-quiet" onClick={() => addLine(lines.length - 1)}>+ Line of working</button>
      </div>
    )
  }

  let step = 0
  return (
    <div
      className="sol-editor"
      ref={root}
      onFocus={(e) => {
        const box = e.target as HTMLElement
        if (box.tagName === 'MATH-FIELD' || box.classList.contains('sol-rich')) target.current = box
      }}
    >
      {/* Buttons keep the current field focused, so the keyboard does not close and move them mid-tap. */}
      <div
        className="sol-scroll"
        onMouseDown={(e) => { if ((e.target as Element).closest('button')) e.preventDefault() }}
      >
        <div className="sol-page">
          <input className="sol-title" aria-label="Title" placeholder="Title" value={solution.title} onChange={(e) => onChange({ ...solution, title: e.target.value })} />
          <section className="sol-block sol-question">
            <p className="sol-label">Question</p>
            <RichText value={solution.question.text} label="Type the original question" onChange={(text) => onChange({ ...solution, question: { ...solution.question, text } })} />
            {maths('question', solution.question.lines, 'Question maths', (lines) => onChange({ ...solution, question: { ...solution.question, lines } }))}
          </section>

          {solution.blocks.map((block, index) => (
            <section className={`sol-block sol-${block.type}`} key={block.id} onFocusCapture={() => { current.current = block.id }}>
              <div className="sol-block-bar">
                <p className="sol-label">{block.type === 'step' ? `Step ${++step}` : NAMES[block.type]}</p>
                <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                <button type="button" aria-label="Move down" disabled={index === solution.blocks.length - 1} onClick={() => move(index, 1)}>↓</button>
                <button type="button" aria-label="Delete block" onClick={() => setBlocks(solution.blocks.filter((item) => item.id !== block.id))}>×</button>
              </div>
              {block.type === 'heading' && <Text rows={1} value={block.text} label="Heading" autoFocus={focusKey === `${block.id}:0`} onChange={(text) => patch(block.id, { text })} />}
              {block.type === 'text' && <RichText value={block.text} label="Explain in words" autoFocus={focusKey === `${block.id}:0`} onChange={(text) => patch(block.id, { text })} />}
              {block.type === 'callout' && (
                <>
                  <div className="sol-kinds">
                    {Object.entries(CALLOUT_KINDS).map(([kind, name]) => (
                      <button type="button" key={kind} aria-pressed={block.kind === kind} onClick={() => patch(block.id, { kind } as Partial<Block>)}>{name}</button>
                    ))}
                  </div>
                  <RichText value={block.text} label="What should the reader remember? (**bold**, ==highlight==)" autoFocus={focusKey === `${block.id}:0`} onChange={(text) => patch(block.id, { text })} />
                </>
              )}
              {(block.type === 'step' || block.type === 'answer') && (
                <RichText value={block.text} label={block.type === 'step' ? 'What happens in this step?' : 'Answer in words (optional)'} onChange={(text) => patch(block.id, { text })} />
              )}
              {(block.type === 'equation' || block.type === 'step' || block.type === 'answer') &&
                maths(block.id, block.lines, NAMES[block.type], (lines) => patch(block.id, { lines }))}
              {block.type === 'equation' && (
                <label className="sol-check">
                  <input type="checkbox" checked={block.inline ?? false} onChange={(e) => patch(block.id, { inline: e.target.checked })} />
                  Keep inside the sentence (inline)
                </label>
              )}
              {block.type === 'image' && (
                <>
                  <img src={block.src} alt={block.caption || 'Diagram'} />
                  <Text rows={1} value={block.caption} label="Caption (optional)" onChange={(caption) => patch(block.id, { caption })} />
                </>
              )}
            </section>
          ))}

          <div className="sol-add" aria-label="Add to solution">
            {ADD.map(([type, label]) => <button type="button" key={type} onClick={() => insert(newBlock(type))}>+ {label}</button>)}
            <label className="sol-file">
              + Diagram
              <input type="file" accept="image/*" onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setImageError('')
                readImage(file).then((src) => insert(newBlock('image', src)), () => setImageError('That picture could not be opened.'))
              }} />
            </label>
          </div>
          {imageError && <p className="error" role="alert">{imageError}</p>}
        </div>
      </div>

      {/* Always here, so nothing jumps when you move between boxes. */}
      <div className="sol-tools" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
        <div className="sol-groups">
          {Object.keys(TEMPLATES).map((name) => (
            <button type="button" key={name} aria-pressed={group === name} onClick={() => setGroup(name)}>{name}</button>
          ))}
          <button type="button" onClick={() => {
            const keyboard = window.mathVirtualKeyboard
            if (keyboard.visible) return keyboard.hide()
            if (target.current?.tagName === 'MATH-FIELD' && target.current.isConnected) target.current.focus()
            else place({ name: 'Maths', show: '', insert: '' })
            keyboard.show()
          }}>⌨ Keyboard</button>
        </div>
        <div className="sol-templates">
          <button type="button" aria-label="Inline maths" title="Inline maths" onClick={() => place({ name: 'Maths', show: '', insert: '' })}>+ Maths</button>
          {/* Powers and subscripts stay in reach whichever group is open. */}
          {[...TEMPLATES.Basic.slice(1, 3), ...TEMPLATES[group].filter((t) => !TEMPLATES.Basic.slice(1, 3).includes(t))].map((template) => (
            <button
              type="button"
              key={template.name}
              aria-label={template.name}
              title={template.name}
              onClick={() => place(template)}
              dangerouslySetInnerHTML={{ __html: katex.renderToString(template.show, { throwOnError: false }) }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
