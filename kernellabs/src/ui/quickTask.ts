import { dayKey } from './planning'

/** "Read chapter 3 !high #Physics tomorrow" becomes a title plus its priority, area and date. */
export function parseQuickTask(input: string, now = new Date()): { title: string; properties: Record<string, string> } {
  const properties: Record<string, string> = {}
  let title = input
    .replace(/(^|\s)!(low|normal|high|urgent)(?=\s|$)/gi, (_, space: string, p: string) => {
      properties.priority = p[0].toUpperCase() + p.slice(1).toLowerCase()
      return space
    })
    .replace(/(^|\s)#([\p{L}\p{N}_-]+)(?=\s|$)/gu, (_, space: string, area: string) => {
      properties.area = area
      return space
    })
    .replace(/\s+/g, ' ')
    .trim()
  // Only a date word at the very end counts, so "Plan today's lesson" keeps its name.
  const when = title.match(/\s(today|tomorrow)$/i)
  if (when) {
    const extra = when[1].toLowerCase() === 'tomorrow' ? 1 : 0
    properties.date = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + extra))
    title = title.slice(0, when.index).trim()
  }
  return { title, properties }
}
