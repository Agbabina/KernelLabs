import { createContext } from 'react'

export interface PageRef { id: string; title: string }

export interface PagesApi {
  list: () => PageRef[]
  open: (id: string) => void
  /** Creates a page under the current one without leaving it. */
  create: (title: string) => string
}

export const PagesContext = createContext<PagesApi>({ list: () => [], open: () => {}, create: () => '' })
