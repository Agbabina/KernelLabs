import { createStore, del, set, values } from 'idb-keyval'
import type { Solution } from './types'

// Kept in IndexedDB (browser and desktop) because pictures are too big for localStorage.
let db: ReturnType<typeof createStore> | undefined
const solutions = () => (db ??= createStore('vord-solutions', 'solutions'))

export const loadSolutions = async () =>
  (await values<Solution>(solutions())).sort((a, b) => b.updatedAt - a.updatedAt)
export const saveSolution = (solution: Solution) => set(solution.id, solution, solutions())
export const deleteSolution = (id: string) => del(id, solutions())
