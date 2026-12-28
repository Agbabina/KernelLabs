import { TaskItem as TaskItemExtension, type TaskItemOptions } from '@tiptap/extension-task-item'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { TaskItemView } from './TaskItemView'
import type { PagesApi } from './pages'

interface TaskItemWithActionsOptions extends TaskItemOptions {
  pages: () => PagesApi
  pageId: string
}

export const createTaskItem = (pages: () => PagesApi, pageId: string) =>
  TaskItemExtension.extend<TaskItemWithActionsOptions>({
    addOptions() {
      return {
        ...this.parent?.(),
        nested: true,
        HTMLAttributes: {},
        taskListTypeName: 'taskList',
        pages,
        pageId,
      }
    },

    addAttributes() {
      return {
        ...this.parent?.(),
        taskId: {
          default: null,
          parseHTML: (element) => element.getAttribute('data-task-id'),
          renderHTML: ({ taskId }) => taskId ? { 'data-task-id': taskId } : {},
        },
      }
    },

    addNodeView() {
      return ReactNodeViewRenderer(TaskItemView, {
        stopEvent: ({ event }) =>
          event.target instanceof Element && event.target.closest('.todo-item-control') !== null,
      })
    },
  }).configure({ nested: true, pages, pageId })
