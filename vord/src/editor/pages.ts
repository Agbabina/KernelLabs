import { createContext } from 'react'

export interface PageRef { id: string; title: string }

export type TaskAddResult = 'added' | 'exists' | 'missing-database' | 'empty-title'

export interface PagesApi {
  list: () => PageRef[]
  preview?: (id: string) => { title: string; text: string } | undefined
  tagged?: (tag: string) => PageRef[]
  open: (id: string) => void
  openPipelineCard: (cardId: string) => void
  runPipelineCard: (cardId: string) => Promise<void>
  hasPipelineCard: (cardId: string) => boolean
  /** Creates a page under the current one without leaving it. */
  create: (title: string) => string
  addTaskToDatabase: (title: string, pageId: string, taskId: string, completed: boolean) => TaskAddResult
  hasTask: (pageId: string, taskId: string) => boolean
}

export const PagesContext = createContext<PagesApi>({
  list: () => [],
  open: () => {},
  openPipelineCard: () => {},
  runPipelineCard: async () => {},
  hasPipelineCard: () => false,
  create: () => '',
  addTaskToDatabase: () => 'missing-database',
  hasTask: () => false,
})
