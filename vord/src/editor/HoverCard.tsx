import { useEffect, useRef, useState } from 'react'
import type { PagesApi } from './pages'

interface Card { top: number; left: number; tag?: string; pageId?: string }

/** Previews a linked page, or lists the pages that share a #tag. */
export function HoverCard({ wrap, pages }: { wrap: HTMLDivElement | null; pages: () => PagesApi }) {
  const [card, setCard] = useState<Card | null>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    if (!wrap) return
    const onOver = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      window.clearTimeout(timer.current)
      if (event.target.closest('.hover-card')) return
      const found = event.target.closest<HTMLElement>('.hashtag, [data-preview]')
      if (!found) {
        timer.current = window.setTimeout(() => setCard(null), 250)
        return
      }
      const box = found.getBoundingClientRect()
      const outer = wrap.getBoundingClientRect()
      setCard({ top: box.bottom - outer.top + 4, left: box.left - outer.left, tag: found.dataset.tag, pageId: found.dataset.preview })
    }
    const onLeave = () => { timer.current = window.setTimeout(() => setCard(null), 250) }
    wrap.addEventListener('mouseover', onOver)
    wrap.addEventListener('mouseleave', onLeave)
    return () => {
      window.clearTimeout(timer.current)
      wrap.removeEventListener('mouseover', onOver)
      wrap.removeEventListener('mouseleave', onLeave)
    }
  }, [wrap])

  if (!card) return null
  const page = card.pageId ? pages().preview?.(card.pageId) : undefined
  const tagged = card.tag ? pages().tagged?.(card.tag) ?? [] : []
  if (!page && !card.tag) return null

  return (
    <div className="hover-card" role="tooltip" style={{ top: card.top, left: card.left }}>
      {page ? (
        <>
          <strong>{page.title}</strong>
          <p>{page.text || 'Empty page'}</p>
        </>
      ) : (
        <>
          <strong>{card.tag}</strong>
          {tagged.map((item) => (
            <button key={item.id} type="button" onClick={() => { setCard(null); pages().open(item.id) }}>{item.title}</button>
          ))}
        </>
      )}
    </div>
  )
}
