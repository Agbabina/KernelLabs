import { findTags } from '../editor/tags'
import { linksTo } from '../storage/links'
import type { Note } from '../storage/types'

export interface GraphNode { id: string; label: string; kind: 'page' | 'book' | 'database' | 'tag' }
export interface GraphEdge { id: string; source: string; target: string; kind: 'inside' | 'link' | 'tag' }

/** Pages, books and tags, and how they are joined. Task rows are left out. */
export function buildGraph(all: Note[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const notes = all.filter((note) => !note.deletedAt && note.kind !== 'database-row')
  const ids = new Set(notes.map((note) => note.id))
  const nodes: GraphNode[] = notes.map((note) => ({
    id: note.id,
    label: note.title || 'Untitled',
    kind: note.kind === 'book' || note.kind === 'database' ? note.kind : 'page',
  }))
  const edges = new Map<string, GraphEdge>()
  const join = (source: string, target: string, kind: GraphEdge['kind']) =>
    edges.set(`${kind}:${source}:${target}`, { id: `${kind}:${source}:${target}`, source, target, kind })
  const tags = new Set<string>()
  for (const note of notes) {
    if (note.parentId && ids.has(note.parentId)) join(note.parentId, note.id, 'inside')
    if (note.taggedNoteId && ids.has(note.taggedNoteId)) join(note.id, note.taggedNoteId, 'link')
    for (const other of notes) if (other.id !== note.id && linksTo(note.content, other.id)) join(note.id, other.id, 'link')
    for (const tag of findTags(note.content)) {
      tags.add(tag)
      join(note.id, `tag:${tag}`, 'tag')
    }
  }
  for (const tag of tags) nodes.push({ id: `tag:${tag}`, label: `#${tag.replace(/^#/, '')}`, kind: 'tag' })
  return { nodes, edges: [...edges.values()] }
}

/** A small force layout: everything pushes apart, joined things pull together. Same input, same picture. */
export function layoutGraph(nodes: GraphNode[], edges: GraphEdge[]): Map<string, { x: number; y: number }> {
  const points = nodes.map((node, i) => {
    const angle = i * 2.39996 // golden angle, so no two start in the same place
    const radius = 70 * Math.sqrt(i + 1)
    return { id: node.id, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  })
  const byId = new Map(points.map((point) => [point.id, point]))
  const rounds = nodes.length > 300 ? 60 : 200
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds
    const moves = points.map(() => ({ x: 0, y: 0 }))
    for (let a = 0; a < points.length; a++) {
      for (let b = a + 1; b < points.length; b++) {
        const dx = points[a].x - points[b].x || 0.1
        const dy = points[a].y - points[b].y || 0.1
        const force = 18000 / (dx * dx + dy * dy)
        moves[a].x += dx * force / 100; moves[a].y += dy * force / 100
        moves[b].x -= dx * force / 100; moves[b].y -= dy * force / 100
      }
    }
    const index = new Map(points.map((point, i) => [point.id, i]))
    for (const edge of edges) {
      const from = byId.get(edge.source)
      const to = byId.get(edge.target)
      if (!from || !to) continue
      const dx = to.x - from.x
      const dy = to.y - from.y
      const distance = Math.hypot(dx, dy) || 1
      const pull = (distance - 160) * 0.04 / distance
      const a = moves[index.get(from.id)!]
      const b = moves[index.get(to.id)!]
      a.x += dx * pull; a.y += dy * pull
      b.x -= dx * pull; b.y -= dy * pull
    }
    points.forEach((point, i) => {
      // A gentle pull to the middle keeps loose pages from drifting away.
      const x = moves[i].x - point.x * 0.01
      const y = moves[i].y - point.y * 0.01
      const length = Math.hypot(x, y) || 1
      const step = Math.min(length, 30 * heat + 1)
      point.x += (x / length) * step
      point.y += (y / length) * step
    })
  }
  return new Map(points.map(({ id, x, y }) => [id, { x: Math.round(x), y: Math.round(y) }]))
}
