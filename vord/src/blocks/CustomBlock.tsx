import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { MathField } from '../solutions/MathField'
import type { BlockData } from './templates'
import './blocks.css'

function View({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const data = node.attrs.data as BlockData
  const set = (index: number, value: string) =>
    updateAttributes({ data: { ...data, fields: data.fields.map((f, i) => i === index ? { ...f, value } : f) } })

  return (
    <NodeViewWrapper className="custom-block" style={{ '--block': data.color }} contentEditable={false}>
      <header>
        <strong>{data.name}</strong>
        <button type="button" aria-label={`Delete ${data.name} block`} onClick={deleteNode}>×</button>
      </header>
      {data.fields.map((field, index) => (
        <div className="custom-field" key={index}>
          <span>{field.label}</span>
          {field.kind === 'maths'
            ? <MathField value={field.value} label={field.label} autoFocus={false} onChange={(v) => set(index, v)} onEnter={() => {}} />
            : <textarea aria-label={field.label} rows={1} value={field.value} onChange={(e) => set(index, e.target.value)} />}
        </div>
      ))}
    </NodeViewWrapper>
  )
}

export const CustomBlock = Node.create({
  name: 'customBlock',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      data: {
        default: { name: 'Block', color: '#1769d1', fields: [] },
        parseHTML: (element) => {
          try { return JSON.parse(element.getAttribute('data-custom-block') ?? '') } catch { return undefined }
        },
        renderHTML: ({ data }) => ({ 'data-custom-block': JSON.stringify(data) }),
      },
    }
  },
  parseHTML: () => [{ tag: 'div[data-custom-block]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes)],
  // Typing inside the fields belongs to the fields, not to the page around them.
  addNodeView: () => ReactNodeViewRenderer(View, { stopEvent: () => true }),
})
