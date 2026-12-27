export type PipelineCardType = 'ask' | 'insert' | 'create' | 'note'
export type PipelineCardStatus = 'idle' | 'running' | 'success' | 'error'
export type PipelineStudyLevel = 'beginner' | 'intermediate' | 'university' | 'expert'
export type PipelineAction =
  | 'custom'
  | 'advanced-notes'
  | 'summarize'
  | 'rewrite'
  | 'expand'
  | 'translate'
  | 'extract'
  | 'classify'
  | 'compare'
  | 'fact-check'
  | 'generate-title'
  | 'examination-questions'
  | 'mock-exam'
  | 'cbt-exam'
  | 'quiz'
  | 'flashcards-json'
  | 'quiz-json'
  | 'cbt-json'
  | 'exam-json'
  | 'todo-json'
  | 'marking-scheme'
  | 'flashcards'
  | 'study-questions'
  | 'study-tutor'
  | 'find-replace'
  | 'split-text'
  | 'merge-text'
  | 'word-counter'
  | 'character-counter'
  | 'table'
  | 'generate-checklist'
  | 'generate-action-items'
  | 'research-assistant'

export interface PipelineCard {
  id: string
  type: PipelineCardType
  x: number
  y: number
  title: string
  prompt: string
  targetNoteId: string | null
  output: string
  status: PipelineCardStatus
  error?: string
  action: PipelineAction
  studyLevel: PipelineStudyLevel
}

export interface PipelineConnection {
  id: string
  source: string
  target: string
}

export interface PipelineData {
  cards: PipelineCard[]
  connections: PipelineConnection[]
}

export interface PipelineBoard extends PipelineData {
  id: string
  name: string
}

export const EMPTY_PIPELINE: PipelineData = { cards: [], connections: [] }

/** Saved runs can never finish, so loading resets them; a live canvas keeps them. */
export function normalizePipeline(value: unknown, keepRunning = false): PipelineData {
  if (!value || typeof value !== 'object') return EMPTY_PIPELINE
  const candidate = value as Partial<PipelineData>
  const cards = Array.isArray(candidate.cards)
    ? candidate.cards.filter((card): card is PipelineCard =>
      Boolean(card && typeof card === 'object' &&
        typeof card.id === 'string' &&
        ['ask', 'insert', 'create', 'note'].includes(card.type) &&
        typeof card.x === 'number' &&
        typeof card.y === 'number' &&
        typeof card.title === 'string' &&
        typeof card.prompt === 'string' &&
        (typeof card.targetNoteId === 'string' || card.targetNoteId === null) &&
        typeof card.output === 'string' &&
        ['idle', 'running', 'success', 'error'].includes(card.status)),
    ).map((card) => ({
      ...card,
      action: typeof (card as Partial<PipelineCard>).action === 'string'
        ? (card as PipelineCard).action
        : 'custom',
      studyLevel: typeof (card as Partial<PipelineCard>).studyLevel === 'string'
        ? (card as PipelineCard).studyLevel
        : 'intermediate',
      status: card.status === 'running' && !keepRunning ? 'idle' as const : card.status,
      error: card.status === 'running' && !keepRunning ? undefined : card.error,
    }))
    : []
  const cardIds = new Set(cards.map((card) => card.id))
  const connections = Array.isArray(candidate.connections)
    ? candidate.connections.filter((connection): connection is PipelineConnection =>
      Boolean(connection && typeof connection === 'object' &&
        typeof connection.id === 'string' &&
        typeof connection.source === 'string' &&
        typeof connection.target === 'string' &&
        connection.source !== connection.target &&
        cardIds.has(connection.source) &&
        cardIds.has(connection.target)),
    )
    : []

  return { cards, connections }
}

export function normalizePipelineBoard(id: string, value: unknown): PipelineBoard {
  const candidate = value && typeof value === 'object'
    ? value as Partial<PipelineBoard>
    : {}
  return {
    id: typeof candidate.id === 'string' && candidate.id ? candidate.id : id,
    name: typeof candidate.name === 'string' && candidate.name.trim()
      ? candidate.name.trim()
      : 'Pipeline 1',
    ...normalizePipeline(value),
  }
}

export function cardInputs(pipeline: PipelineData, cardId: string) {
  const connections = pipeline.connections.filter((connection) => connection.target === cardId)
  const cards = connections.map((connection) => pipeline.cards.find((card) => card.id === connection.source))
  const blockedBy = cards.flatMap((card) =>
    card && card.status !== 'success' ? [card.title || 'Untitled card'] : [])
  const successfulSources = cards.flatMap((card) => card?.status === 'success' ? [card] : [])
  const inputs = successfulSources.map((card) => card.output)
  return { inputs, blockedBy, hasConnections: connections.length > 0, successfulSources }
}

export function updateCardStatus(
  pipeline: PipelineData,
  cardId: string,
  status: PipelineCardStatus,
  error?: string,
  output?: string,
): PipelineData {
  return {
    ...pipeline,
    cards: pipeline.cards.map((card) => card.id === cardId
      ? { ...card, status, error, ...(output === undefined ? {} : { output }) }
      : card),
  }
}

export function resetCardAndDependents(pipeline: PipelineData, changedId: string): PipelineData {
  const affected = new Set([changedId])
  let added = true
  while (added) {
    added = false
    for (const connection of pipeline.connections) {
      if (affected.has(connection.source) && !affected.has(connection.target)) {
        affected.add(connection.target)
        added = true
      }
    }
  }

  return {
    ...pipeline,
    cards: pipeline.cards.map((card) => affected.has(card.id)
      ? { ...card, status: 'idle', error: undefined }
      : card),
  }
}
