import { describe, expect, it } from 'vitest'
import type { Note } from '../storage/types'
import { goalProgress } from '../goals/store'
import { buildGraph, layoutGraph } from './graph'

const note = (id: string, extra: Partial<Note> = {}): Note =>
  ({ id, parentId: null, title: id, content: { type: 'doc' }, createdAt: 0, updatedAt: 0, ...extra })

describe('graph', () => {
  it('joins children and links, and skips deleted pages and rows', () => {
    const link = { type: 'doc', content: [{ type: 'pageLink', attrs: { id: 'a' } }] }
    const { nodes, edges } = buildGraph([note('a'), note('b', { parentId: 'a', content: link }), note('c', { deletedAt: 1 }), note('d', { kind: 'database-row' })])
    expect(nodes.map((n) => n.id)).toEqual(['a', 'b'])
    expect(edges.map((e) => e.kind).sort()).toEqual(['inside', 'link'])
  })
  it('places every node apart', () => {
    const { nodes, edges } = buildGraph([note('a'), note('b'), note('c')])
    const places = [...layoutGraph(nodes, edges).values()]
    expect(new Set(places.map((p) => `${p.x},${p.y}`)).size).toBe(3)
  })
})

describe('goals', () => {
  it('counts finished tasks', () => {
    const tasks = [note('1', { properties: { goal: 'g', status: 'Done' } }), note('2', { properties: { goal: 'g' } }), note('3')]
    expect(goalProgress(tasks, 'g')).toMatchObject({ done: 1, percent: 50 })
  })
})
