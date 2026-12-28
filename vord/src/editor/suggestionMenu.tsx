import { ReactRenderer } from '@tiptap/react'
import type { SuggestionOptions, SuggestionProps, SuggestionKeyDownProps } from '@tiptap/suggestion'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

export interface MenuItem { title: string }

type Props = SuggestionProps<MenuItem>
type Handle = { onKeyDown: (p: SuggestionKeyDownProps) => boolean }

const Menu = forwardRef<Handle, Props>(({ items, command }, ref) => {
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const select = (index: number) => {
    activeRef.current = index
    setActive(index)
  }
  useEffect(() => { select(0) }, [items])
  useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, items])
  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (!items.length) return false
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        select((activeRef.current + 1) % items.length)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        select((activeRef.current + items.length - 1) % items.length)
      } else if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        command(items[Math.min(activeRef.current, items.length - 1)])
      }
      else return false
      return true
    },
  }))
  return (
    <div ref={menuRef} className="slash-menu nodrag nowheel" role="listbox" aria-activedescendant={`suggestion-option-${active}`}>
      {items.map((item, i) => (
        <button
          key={i}
          className="nodrag nowheel"
          id={`suggestion-option-${i}`}
          role="option"
          aria-selected={i === active}
          onMouseDown={(e) => { e.preventDefault(); command(item) }}
          onMouseEnter={() => select(i)}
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
      el.style.zIndex = '1000'
      el.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 240))}px`
      el.style.top = `${top + 320 > window.innerHeight ? Math.max(8, rect.top - 326) : top}px`
    }
    const mount = (p: Props) => {
      if (view) return
      view = new ReactRenderer(Menu, { props: p as unknown as Props, editor: p.editor })
      document.body.appendChild(view.element)
      place(p)
    }
    const close = () => { view?.element.remove(); view?.destroy(); view = null }
    return {
      onStart: (p) => mount(p as unknown as Props),
      onUpdate: (p) => {
        const current = p as unknown as Props
        if (view) {
          view.updateProps(current)
          place(current)
        } else {
          mount(current)
        }
      },
      onKeyDown: (p) => {
        if (p.event.key === 'Escape') {
          if (!view) return false
          close()
          return true
        }
        return view?.ref?.onKeyDown(p) ?? false
      },
      onExit: close,
    }
  }
}
