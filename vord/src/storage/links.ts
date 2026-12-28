import type { JSONContent } from '@tiptap/core'

/** True if the document contains a [[link]] to the page. */
export const linksTo = (node: JSONContent, id: string): boolean =>
  (node.type === 'pageLink' && node.attrs?.id === id) || (node.content?.some((c) => linksTo(c, id)) ?? false)
