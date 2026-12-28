import { MathfieldElement } from 'mathlive'
import { useEffect, useRef } from 'react'
import { chip, parts, typedMath } from './inline'
import './MathField'

export interface RichElement extends HTMLDivElement { insertMath: (template: string) => void }

interface Props { value: string; label: string; autoFocus?: boolean; onChange: (value: string) => void }

function serialize(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent!.replace(/\u200B/g, '')
  if (node instanceof HTMLBRElement) return '\n'
  if (node instanceof HTMLElement && node.classList.contains('sol-chip')) {
    const latex = (node.firstChild as MathfieldElement).getValue('latex-expanded')
    return latex ? chip(latex) : ''
  }
  return [...node.childNodes].map(serialize).join('')
}

/** A writing box where words and small equations sit on the same line. */
export function RichText({ value, label, autoFocus, onChange }: Props) {
  const host = useRef<RichElement>(null)
  const latest = useRef(onChange)
  latest.current = onChange

  useEffect(() => {
    const box = host.current!
    let caret: Range | null = null
    const emit = () => latest.current(serialize(box).replace(/\n$/, ''))

    const caretAfter = (node: Node) => {
      let next = node.nextSibling
      if (next?.nodeType !== Node.TEXT_NODE) {
        next = document.createTextNode('\u200B')
        node.parentNode!.insertBefore(next, node.nextSibling)
      }
      box.focus({ preventScroll: true })
      getSelection()!.collapse(next, next.textContent!.startsWith('\u200B') ? 1 : 0)
    }

    function makeChip(latex: string) {
      const wrap = document.createElement('span')
      wrap.className = 'sol-chip'
      wrap.contentEditable = 'false'
      const mf = new MathfieldElement()
      mf.value = latex
      mf.setAttribute('aria-label', 'Inline maths')
      const leave = () => {
        caretAfter(wrap)
        if (!mf.getValue()) wrap.remove()
        emit()
      }
      mf.addEventListener('input', emit)
      mf.addEventListener('move-out', (e) => { e.preventDefault(); leave() })
      mf.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || (e.key === 'Backspace' && !mf.getValue())) { e.preventDefault(); leave() }
      }, { capture: true })
      // An equation left empty disappears instead of leaving a blank box.
      mf.addEventListener('focusout', () => setTimeout(() => {
        if (!wrap.contains(document.activeElement) && wrap.isConnected && !mf.getValue()) { wrap.remove(); emit() }
      }))
      wrap.appendChild(mf)
      // The policy can only be set once the field is on the page.
      if (!window.matchMedia('(pointer: coarse)').matches) queueMicrotask(() => { if (mf.isConnected) mf.mathVirtualKeyboardPolicy = 'manual' })
      return wrap
    }

    box.replaceChildren(...parts(value).map((part) => part.math ? makeChip(part.value) : document.createTextNode(part.value)))

    const remember = () => {
      const selection = getSelection()
      if (selection?.rangeCount && box.contains(selection.anchorNode)) caret = selection.getRangeAt(0).cloneRange()
    }

    box.insertMath = (template) => {
      let range = caret && box.contains(caret.startContainer) ? caret : null
      if (!range) {
        range = document.createRange()
        range.selectNodeContents(box)
        range.collapse(false)
      }
      range.deleteContents()
      // "x" then the power button gives x with an empty power.
      let base = ''
      const before = range.startContainer
      if (template.startsWith('#@') && before.nodeType === Node.TEXT_NODE) {
        base = before.textContent!.slice(0, range.startOffset).match(/[A-Za-z0-9]+$/)?.[0] ?? ''
        if (base) {
          range.setStart(before, range.startOffset - base.length)
          range.deleteContents()
        }
      }
      const wrap = makeChip(base)
      range.insertNode(wrap)
      requestAnimationFrame(() => {
        const mf = wrap.firstChild as MathfieldElement
        mf.focus()
        mf.executeCommand('moveToMathfieldEnd')
        mf.insert(template, { selectionMode: 'placeholder' })
        emit()
      })
    }

    const onInput = (event: Event) => {
      // A space after "x^2" turns it into maths.
      const selection = getSelection()
      const node = selection?.anchorNode
      if ((event as InputEvent).data === ' ' && node?.nodeType === Node.TEXT_NODE && box.contains(node)) {
        const end = selection!.anchorOffset - 1
        const token = node.textContent!.slice(0, end).match(/[^\s\u200B]+$/)?.[0] ?? ''
        const latex = typedMath(token)
        if (latex) {
          const range = document.createRange()
          range.setStart(node, end - token.length)
          range.setEnd(node, end)
          range.deleteContents()
          const wrap = makeChip(latex)
          range.insertNode(wrap)
          const rest = wrap.nextSibling!
          selection!.collapse(rest, 1)
        }
      }
      remember()
      emit()
    }

    box.addEventListener('input', onInput)
    document.addEventListener('selectionchange', remember)
    if (autoFocus) box.focus()
    return () => {
      box.removeEventListener('input', onInput)
      document.removeEventListener('selectionchange', remember)
    }
    // The box owns its contents while mounted; redrawing it would lose the cursor.
  }, [])

  return (
    <div
      ref={host}
      className="sol-text sol-rich"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-placeholder={label}
    />
  )
}
