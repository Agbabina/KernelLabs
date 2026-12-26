export interface ProblemData {
  statement: string
  hints: string[]
  solution: string
  checks: string[]
  attempt: string
  checkedChecks: boolean[]
}

export const createEmptyProblem = (): ProblemData => ({
  statement: '',
  hints: [],
  solution: '',
  checks: [],
  attempt: '',
  checkedChecks: [],
})

export function normalizeProblem(value: unknown): ProblemData {
  const data = typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {}
  const strings = (input: unknown) =>
    Array.isArray(input) ? input.filter((item): item is string => typeof item === 'string') : []
  const checkedChecks = Array.isArray(data.checkedChecks)
    ? data.checkedChecks.map((item) => item === true)
    : []

  return {
    statement: typeof data.statement === 'string' ? data.statement : '',
    hints: strings(data.hints),
    solution: typeof data.solution === 'string' ? data.solution : '',
    checks: strings(data.checks),
    attempt: typeof data.attempt === 'string' ? data.attempt : '',
    checkedChecks,
  }
}

export function listFromText(value: string): string[] {
  return value.split(/\r?\n/)
}

export function alignCheckStates(checks: string[], states: boolean[]): boolean[] {
  return checks.map((_, index) => states[index] ?? false)
}
