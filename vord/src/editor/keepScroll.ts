/** Remembers where the page was scrolled; call the result to go back there. */
export function keepScroll(from: Element) {
  const saved: [Element, number][] = []
  for (let node: Element | null = from; node; node = node.parentElement) {
    if (node.scrollTop) saved.push([node, node.scrollTop])
  }
  const restore = () => saved.forEach(([node, top]) => { node.scrollTop = top })
  // Focus changes can scroll a frame later.
  return () => { restore(); requestAnimationFrame(() => requestAnimationFrame(restore)) }
}
