import type { Note } from '../storage/types'

/** A goal is a title and a date. Tasks join it through their "goal" property. */
export interface Goal { id: string; title: string; due: string }

const KEY = 'vord.goals'

export function loadGoals(): Goal[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? (saved as Goal[]) : []
  } catch {
    return []
  }
}

export const saveGoals = (goals: Goal[]) => localStorage.setItem(KEY, JSON.stringify(goals))

export function goalProgress(tasks: Note[], goalId: string) {
  const mine = tasks.filter((task) => task.properties?.goal === goalId)
  const done = mine.filter((task) => task.properties?.status === 'Done').length
  return { tasks: mine, done, percent: mine.length ? Math.round((done / mine.length) * 100) : 0 }
}
