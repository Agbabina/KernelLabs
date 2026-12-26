import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { useEffect, useState } from 'react'
import type { PagesApi, TaskAddResult } from './pages'

export function TaskItemView({ node, updateAttributes, extension, editor, getPos }: NodeViewProps) {
  const [result, setResult] = useState<TaskAddResult | null>(null)
  const pages: () => PagesApi = extension.options.pages
  const pageId: string = extension.options.pageId
  const taskId: string | null = node.attrs.taskId
  const title = node.textContent.trim()
  const alreadyAdded = taskId ? pages().hasTask(pageId, taskId) : false

  useEffect(() => {
    if (!taskId) {
      updateAttributes({ taskId: crypto.randomUUID() })
      return
    }

    const position = getPos()
    if (typeof position !== 'number') return
    let hasEarlierDuplicate = false
    editor.state.doc.descendants((candidate, candidatePosition) => {
      if (
        candidatePosition < position &&
        candidate.type.name === 'taskItem' &&
        candidate.attrs.taskId === taskId
      ) {
        hasEarlierDuplicate = true
      }
    })
    if (hasEarlierDuplicate) updateAttributes({ taskId: crypto.randomUUID() })
  }, [taskId, updateAttributes, editor, getPos])

  function addToTasks() {
    if (!taskId || !title) return
    setResult(pages().addTaskToDatabase(title, pageId, taskId, Boolean(node.attrs.checked)))
  }

  const message = result === 'added'
    ? 'Added to Tasks'
    : result === 'exists' || alreadyAdded
      ? 'Already in Tasks'
      : result === 'missing-database'
        ? 'Tasks database unavailable'
        : ''

  return (
    <NodeViewWrapper as="li" className="todo-item">
      <label className="todo-checkbox todo-item-control">
        <input
          type="checkbox"
          checked={Boolean(node.attrs.checked)}
          className="todo-item-control"
          aria-label={`Mark ${title || 'task'} ${node.attrs.checked ? 'incomplete' : 'complete'}`}
          onChange={(event) => updateAttributes({ checked: event.target.checked })}
        />
      </label>
      <NodeViewContent as="div" className="todo-content" />
      <span className="todo-actions">
        {message && <span className="todo-feedback" role="status">{message}</span>}
        <button
          type="button"
          className="todo-add-task todo-item-control"
          disabled={!title || !taskId}
          aria-label={`Add ${title || 'task'} to Tasks`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={addToTasks}
        >
          {alreadyAdded || result === 'added'
            ? 'Added to Tasks'
            : result === 'exists'
              ? 'Already in Tasks'
              : 'Add to Tasks'}
        </button>
      </span>
    </NodeViewWrapper>
  )
}
