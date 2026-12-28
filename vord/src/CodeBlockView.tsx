import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react'

export function CodeBlockView({ node, updateAttributes, extension }: NodeViewProps) {
  const languages: string[] = extension.options.lowlight.listLanguages()
  return (
    <NodeViewWrapper className="code-block">
      <select
        contentEditable={false}
        aria-label="Code language"
        value={node.attrs.language ?? ''}
        onChange={(e) => updateAttributes({ language: e.target.value || null })}
      >
        <option value="">auto</option>
        {[...languages].sort().map((l) => <option key={l}>{l}</option>)}
      </select>
      <pre>
        <NodeViewContent<'code'> as="code" />
      </pre>
    </NodeViewWrapper>
  )
}
