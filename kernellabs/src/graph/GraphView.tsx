import { Background, Controls, ReactFlow, type Edge, type Node } from '@xyflow/react'
import { useMemo, useState } from 'react'
import type { Note } from '../storage/types'
import { buildGraph, layoutGraph } from './graph'

/** A map of your pages. Tap one to open it. */
export function GraphView({ notes, onOpen }: { notes: Note[]; onOpen: (id: string) => void }) {
  const graph = useMemo(() => buildGraph(notes), [notes])
  const places = useMemo(() => layoutGraph(graph.nodes, graph.edges), [graph])
  const [hover, setHover] = useState('')
  const near = new Set(graph.edges.filter((edge) => edge.source === hover || edge.target === hover).flatMap((edge) => [edge.source, edge.target]))

  const nodes: Node[] = graph.nodes.map((node) => ({
    id: node.id,
    position: places.get(node.id)!,
    data: { label: node.label },
    className: `graph-node graph-${node.kind}${hover && node.id !== hover && !near.has(node.id) ? ' graph-faded' : ''}`,
  }))
  const edges: Edge[] = graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: 'straight',
    animated: edge.kind === 'link' && (edge.source === hover || edge.target === hover),
    className: `graph-edge graph-edge-${edge.kind}`,
  }))

  return (
    <section className="graph-view">
      <header><h1>Graph</h1><p>Solid line: a page inside another. Blue: a link. Dotted: a #tag. Link pages with [[ and watch the map grow.</p></header>
      <div className="graph-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ maxZoom: 1.2 }}
          minZoom={0.1}
          nodesConnectable={false}
          nodesDraggable={false}
          onNodeClick={(_, node) => { if (!node.id.startsWith('tag:')) onOpen(node.id) }}
          onNodeMouseEnter={(_, node) => setHover(node.id)}
          onNodeMouseLeave={() => setHover('')}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </section>
  )
}
