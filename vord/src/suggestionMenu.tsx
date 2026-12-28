import { ReactRenderer } from '@tiptap/react'
import type { SuggestionOptions, SuggestionProps, SuggestionKeyDownProps } from '@tiptap/suggestion'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'

export interface MenuItem { title: string }

type Props = SuggestionProps<MenuItem>
type Handle = { onKeyDown: (p: SuggestionKeyDownProps) => boolean }

const Menu = forwardRef<Handle, Props>(({ items, command }, ref) => {
  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [items])
  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (!items.length) return false
      if (event.key === 'ArrowDown') setActive((i) => (i + 1) % items.length)
      else if (event.key === 'ArrowUp') setActive((i) => (i + items.length - 1) % items.length)
      else if (event.key === 'Enter' || event.key === 'Tab') command(items[active])
      else return false
      return true
    },
  }))
  return (
    <div className="slash-menu" role="listbox">
      {items.map((item, i) => (
        <button
          key={i}
          role="option"
          aria-selected={i === active}
          onMouseDown={(e) => { e.preventDefault(); command(item) }}
          onMouseEnter={() => setActive(i)}
        >
          {item.title}
        </button>
      ))}
      {!items.length && <p>No matches</p>}
    </div>
  )
})

/** The floating list shared by the `/` menu and `[[` links. */
export function suggestionMenu<T extends MenuItem>(): SuggestionOptions<T>['render'] {
  return () => {
    let view: ReactRenderer<Handle, Props> | null = null
    const place = (p: Props) => {
      const rect = p.clientRect?.()
      if (!rect || !view) return
      const el = view.element as HTMLElement
      const top = rect.bottom + 6
      el.style.position = 'fixed'
      el.style.zIndex = '20'
      el.style.left = `${Math.min(rect.left, window.innerWidth - 240)}px`
      el.style.top = `${top + 320 > window.innerHeight ? Math.max(8, rect.top - 326) : top}px`
    }
    const close = () => { view?.element.remove(); view?.destroy(); view = null }
    return {
      onStart: (p) => {
        view = new ReactRenderer(Menu, { props: p as unknown as Props, editor: p.editor })
        document.body.appendChild(view.element)
        place(p as unknown as Props)
      },
      onUpdate: (p) => { view?.updateProps(p); place(p as unknown as Props) },
      onKeyDown: (p) => {
        if (p.event.key === 'Escape') { close(); return true }
        return view?.ref?.onKeyDown(p) ?? false
      },
      onExit: close,
    }
  }
}
