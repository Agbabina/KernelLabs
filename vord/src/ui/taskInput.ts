import { dayKey } from './planning'

/** Parse compact task metadata such as "Read chapter !high #Physics tomorrow". */
export function parseQuickTask(input: string, now = new Date()): { title: string; properties: Record<string, string> } {
  const properties: Record<string, string> = {}
  let title = input
    .replace(/(^|\s)!(low|normal|high|urgent)(?=\s|$)/gi, (_, space: string, priority: string) => {
      properties.priority = priority[0].toUpperCase() + priority.slice(1).toLowerCase()
      return space
    })
    .replace(/(^|\s)#([\p{L}\p{N}_-]+)(?=\s|$)/gu, (_, space: string, area: string) => {
      properties.area = area
      return space
    })
    .replace(/\s+/g, ' ')
    .trim()
  const when = title.match(/\s(today|tomorrow)$/i)
  if (when) {
    const offset = when[1].toLowerCase() === 'tomorrow' ? 1 : 0
    properties.date = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset))
    title = title.slice(0, when.index).trim()
  }
  return { title, properties }
}
