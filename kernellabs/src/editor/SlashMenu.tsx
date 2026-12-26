import { Extension } from '@tiptap/core'
import { ReactRenderer } from '@tiptap/react'
import Suggestion, { type SuggestionProps, type SuggestionKeyDownProps } from '@tiptap/suggestion'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { filterCommands, type SlashCommand } from './commands'

type Props = SuggestionProps<SlashCommand>
type Handle = { onKeyDown: (p: SuggestionKeyDownProps) => boolean }

const Menu = forwardRef<Handle, Props>(({ items, command }, ref) => {
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  const select = (index: number) => {
    activeRef.current = index
    setActive(index)
  }
  useEffect(() => { select(0) }, [items])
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
    <div className="slash-menu" role="listbox">
      {items.map((item, i) => (
        <button
          key={item.title}
          id={`slash-option-${i}`}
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

export const SlashMenu = Extension.create({
  name: 'slashMenu',
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashCommand>({
        editor: this.editor,
        char: '/',
        allow: ({ state }) => !state.selection.$from.parent.type.spec.code,
        items: ({ query }) => filterCommands(query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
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
              view = new ReactRenderer(Menu, { props: p, editor: p.editor })
              document.body.appendChild(view.element)
              place(p)
            },
            onUpdate: (p) => { view?.updateProps(p); place(p) },
            onKeyDown: (p) => {
              if (p.event.key === 'Escape') { close(); return true }
              return view?.ref?.onKeyDown(p) ?? false
            },
            onExit: close,
          }
        },
      }),
    ]
  },
})
