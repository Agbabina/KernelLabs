import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { useContext } from 'react'
import { textToBlocks } from '../editor/aiText'
import { PagesContext } from '../editor/pages'
import { StudyActions } from '../study/StudyActions'
import { renderMarkdown } from './Markdown'

function PipelineResultView({ node, deleteNode, editor, getPos }: NodeViewProps) {
  const pages = useContext(PagesContext)
  const { cardId, title, markdown, targetNoteId, targetNoteTitle } = node.attrs
  const cardExists = pages.hasPipelineCard(cardId)
  const currentTargetTitle = pages.list().find((page) => page.id === targetNoteId)?.title ?? targetNoteTitle

  function makeEditable() {
    const from = getPos()
    const blocks = textToBlocks(markdown ?? '', pages.list())
    if (from === undefined || !blocks.length) return
    editor.chain().focus().insertContentAt({ from, to: from + node.nodeSize }, blocks).run()
  }

  return (
    <NodeViewWrapper className="pipeline-result" contentEditable={false}>
      <header className="pipeline-result-header">
        <strong>{title || 'Pipeline result'}</strong>
        {targetNoteId && (
          <button
            type="button"
            className="pipeline-result-tag"
            title={`Open ${targetNoteTitle}`}
            onClick={() => pages.open(targetNoteId)}
          >
            #{currentTargetTitle || 'Note'}
          </button>
        )}
        <div className="pipeline-result-controls">
          {cardExists && <button type="button" onClick={() => pages.openPipelineCard(cardId)}>Edit prompt</button>}
          {cardExists && <button type="button" onClick={() => { void pages.runPipelineCard(cardId) }}>Run again</button>}
          {cardExists && <button type="button" onClick={() => pages.openPipelineCard(cardId)}>Open card</button>}
          <button type="button" onClick={makeEditable}>Edit text</button>
          <button type="button" onClick={deleteNode}>Delete</button>
        </div>
      </header>
      <div className="pipeline-result-body">{renderMarkdown(markdown ?? '')}</div>
      {markdown && <StudyActions text={markdown} source={cardId || targetNoteId} />}
    </NodeViewWrapper>
  )
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pipelineResult: {
      insertPipelineResult: (attrs: {
        cardId: string
        title: string
        markdown: string
        targetNoteId: string
        targetNoteTitle: string
      }) => ReturnType
    }
  }
}

export const PipelineResultBlock = Node.create({
  name: 'pipelineResult',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      cardId: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-card-id'),
        renderHTML: (attrs) => ({ 'data-card-id': attrs.cardId }),
      },
      title: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-title'),
        renderHTML: (attrs) => ({ 'data-title': attrs.title }),
      },
      markdown: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-markdown'),
        renderHTML: (attrs) => ({ 'data-markdown': attrs.markdown }),
      },
      targetNoteId: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-target-note-id'),
        renderHTML: (attrs) => ({ 'data-target-note-id': attrs.targetNoteId }),
      },
      targetNoteTitle: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-target-note-title'),
        renderHTML: (attrs) => ({ 'data-target-note-title': attrs.targetNoteTitle }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-pipeline-result]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-pipeline-result': '' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(PipelineResultView)
  },

  addCommands() {
    return {
      insertPipelineResult:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    }
  },
})
