import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { BookmarkCheck } from 'lucide-react'
import type { PageRef } from '../editor/pages'
import { StudyActions } from '../study/StudyActions'
import { isStudyAction } from '../study/outputs'
import { renderMarkdown } from './Markdown'
import {
  EMPTY_PIPELINE,
  cardInputs,
  normalizePipeline,
  resetCardAndDependents,
  type PipelineCard,
  type PipelineConnection,
  type PipelineData,
  type PipelineCardType,
} from './types'

type CardNodeData = PipelineCard & Record<string, unknown> & {
  notes: PageRef[]
  blockedReason: string
  onChange: (patch: Partial<PipelineCard>) => void
  onDelete: () => void
  onRun: () => void
  onOpenNote?: () => void
  onOpenStudy?: () => void
}

type PipelineFlowNode = Node<CardNodeData, 'pipelineCard'>

const statusLabel = {
  idle: 'Idle',
  running: 'Running',
  success: 'Success',
  error: 'Error',
} as const

const typeLabel = {
  ask: 'Ask',
  insert: 'Insert into Note',
  create: 'Create Note',
  note: 'Note',
} as const

const runLabel = { ask: 'Run', insert: 'Insert', create: 'Create note', note: 'Load note' } as const
const studyDestinationFor = (action: PipelineCard['action']): 'Flashcards' | 'Quizzes' | 'CBTs' | 'Exams' | null =>
  action === 'flashcards-json' ? 'Flashcards'
    : action === 'exam-json' ? 'Exams'
      : action === 'cbt-json' ? 'CBTs'
        : action === 'quiz-json' ? 'Quizzes' : null

export function PipelineCardView({ data }: Pick<NodeProps<PipelineFlowNode>, 'data'>) {
  const blocked = Boolean(data.blockedReason)
  const running = data.status === 'running'
  const workWords = ['Cogitating', 'Sleuthing', 'Working', 'Verifying', 'Crystallizing']
  const [workIndex, setWorkIndex] = useState(0)
  const studyDestination = studyDestinationFor(data.action)
  useEffect(() => {
    if (!running) { setWorkIndex(0); return }
    const timer = window.setInterval(() => setWorkIndex((index) => (index + 1) % workWords.length), 1400)
    return () => window.clearInterval(timer)
  }, [running])
  return (
    <article
      className={`pipeline-card pipeline-card-${data.status}`}
      aria-label={`${data.title || 'Untitled card'}: ${statusLabel[data.status]}`}
      aria-busy={running}
    >
      {data.type !== 'note' && <Handle type="target" position={Position.Left} aria-label="Card input" />}
      <header className="pipeline-card-header">
        <label>
          <span>{typeLabel[data.type]}</span>
          <input
            className="nodrag nopan nowheel"
            value={data.title}
            aria-label="Card title"
            onChange={(event) => data.onChange({ title: event.target.value })}
            onKeyDown={(event) => event.stopPropagation()}
          />
        </label>
        <button type="button" className="pipeline-delete nodrag" aria-label={`Delete ${data.title || 'card'}`} onClick={data.onDelete}>×</button>
      </header>
      {data.type === 'ask' ? (
        <>
          <label className="pipeline-prompt">
            <span>Action</span>
            <select
              className="nodrag nopan nowheel"
              value={data.action}
              onChange={(event) => data.onChange({ action: event.target.value as CardNodeData['action'] })}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <optgroup label="AI">
                <option value="custom">Ask AI</option>
                <option value="summarize">Summarize</option>
                <option value="rewrite">Rewrite</option>
                <option value="expand">Expand</option>
                <option value="translate">Translate</option>
                <option value="extract">Extract information</option>
                <option value="classify">Classify</option>
                <option value="compare">Compare</option>
                <option value="fact-check">Fact-check</option>
                <option value="generate-title">Generate title</option>
              </optgroup>
              <optgroup label="Study">
                <option value="advanced-notes">Generate advanced notes</option>
                <option value="examination-questions">Generate examination questions</option>
                <option value="mock-exam">Generate mock examination</option>
                <option value="marking-scheme">Generate marking scheme</option>
                <option value="flashcards">Generate flashcards</option>
                <option value="study-questions">Generate study questions</option>
                <option value="study-tutor">Study tutor</option>
                <option value="research-assistant">Research assistant</option>
                <option value="cbt-exam">CBT examination</option>
                <option value="quiz">Quiz (text)</option>
              </optgroup>
              <optgroup label="Saved to Study">
                <option value="flashcards-json">Flashcards</option>
                <option value="quiz-json">Quiz</option>
                <option value="cbt-json">Timed CBT exam</option>
                <option value="exam-json">Practice exam</option>
                <option value="todo-json">To-dos</option>
              </optgroup>
              <optgroup label="Text">
                <option value="find-replace">Find and replace</option>
                <option value="split-text">Split text</option>
                <option value="merge-text">Merge text</option>
                <option value="word-counter">Word counter</option>
                <option value="character-counter">Character counter</option>
                <option value="table">Generate table</option>
                <option value="generate-checklist">Generate checklist</option>
                <option value="generate-action-items">Generate action items</option>
              </optgroup>
            </select>
          </label>
          <label className="pipeline-prompt">
            <span>Study level</span>
            <select
              className="nodrag nopan nowheel"
              value={data.studyLevel}
              onChange={(event) => data.onChange({ studyLevel: event.target.value as CardNodeData['studyLevel'] })}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="university">University</option>
              <option value="expert">Expert</option>
            </select>
          </label>
          <label className="pipeline-prompt">
            <span>Prompt</span>
            <textarea
              className="nodrag nopan nowheel"
              rows={4}
              value={data.prompt}
              onChange={(event) => data.onChange({ prompt: event.target.value })}
              placeholder="Optional instructions or source text"
              onKeyDown={(event) => event.stopPropagation()}
            />
          </label>
        </>
      ) : data.type === 'create' ? (
        <label className="pipeline-prompt">
          <span>Note title</span>
          <input
            className="nodrag nopan nowheel"
            value={data.prompt}
            placeholder="Leave empty to use the first heading"
            onChange={(event) => data.onChange({ prompt: event.target.value })}
            onKeyDown={(event) => event.stopPropagation()}
          />
        </label>
      ) : (
        <label className="pipeline-prompt">
          <span>{data.type === 'note' ? 'Note' : 'Note to insert into'}</span>
          <select
            className="nodrag nopan nowheel"
            value={data.targetNoteId ?? ''}
            onChange={(event) => data.onChange({ targetNoteId: event.target.value || null })}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <option value="">Choose a note…</option>
            {data.notes.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}
          </select>
        </label>
      )}
      <div className="pipeline-card-actions">
        <span className="pipeline-status" role="status" aria-live="polite">{running ? `${workWords[workIndex]}…` : statusLabel[data.status]}</span>
        <button
          type="button"
          className="nodrag pipeline-card-run-button"
          disabled={running || blocked}
          onPointerDown={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            data.onRun()
          }}
        >
          {running
            ? <><span className="pipeline-card-spinner" aria-label="Working" />Running…</>
            : data.status === 'error'
              ? 'Retry'
              : runLabel[data.type]}
        </button>
      </div>
      {data.error && <p className="pipeline-card-error-message" role="alert">{data.error}</p>}
      {blocked && <p className="pipeline-card-blocked" role="status">{data.blockedReason}</p>}
      <output className="pipeline-output" aria-label="Card output">
        {data.output
          ? <div className="pipeline-card-output-body">{renderMarkdown(data.output)}</div>
          : {
              ask: 'AI response will appear here',
              insert: 'Connected output will be inserted',
              create: 'Connected output becomes a new note',
              note: 'The note content will appear here',
            }[data.type]}
      </output>
      {(data.type === 'create' || data.type === 'note') && data.targetNoteId &&
        data.notes.some((note) => note.id === data.targetNoteId) && (
        <button type="button" className="nodrag pipeline-open-note" onClick={data.onOpenNote}>Open note</button>
      )}
      {data.type !== 'insert' && <Handle type="source" position={Position.Right} aria-label="Card output connection" />}
    </article>
  )
}

const nodeTypes = { pipelineCard: PipelineCardView }

interface Props {
  pipeline?: PipelineData
  notes: PageRef[]
  focusedCardId?: string | null
  onChange: (pipeline: PipelineData) => void
  onRunCard: (cardId: string) => void
  onOpenNote?: (noteId: string) => void
  onOpenStudy?: (tab: 'Flashcards' | 'Quizzes' | 'CBTs' | 'Exams') => void
}

function createCard(
  type: PipelineCardType,
  position: { x: number; y: number },
  index: number,
  action: CardNodeData['action'] = 'custom',
): PipelineCard {
  const ask = type === 'ask'
  const presetTitles: Partial<Record<CardNodeData['action'], string>> = {
    'advanced-notes': 'Generate Content',
    'examination-questions': 'Examination Questions',
    'mock-exam': 'Mock Examination',
    'cbt-exam': 'CBT Examination',
    quiz: 'Quiz Mode',
    'flashcards-json': 'Flashcards',
    'quiz-json': 'Quiz',
    'cbt-json': 'CBT Examination',
    'exam-json': 'Practice Exam',
    'todo-json': 'To-dos',
    'marking-scheme': 'Marking Scheme',
    'flashcards': 'Flashcards',
    'study-questions': 'Study Questions',
    'study-tutor': 'Study Tutor',
    'generate-checklist': 'Study Plan',
    'generate-action-items': 'Action Items',
    'research-assistant': 'Research Assistant',
    summarize: 'Meeting Brief',
  }
  const presetPrompts: Partial<Record<CardNodeData['action'], string>> = {
    'study-questions': 'Create WAEC/JAMB-style objective and theory questions from the source. Include answers and brief explanations.',
    'study-tutor': 'Teach the source step by step, then give a short practice exercise with answers.',
    'generate-checklist': 'Turn the source into a realistic study checklist ordered by priority and difficulty.',
    'examination-questions': 'Generate exam-standard questions from the source with answers and marking guidance.',
    'mock-exam': 'Create a timed mock examination from the source, followed by a marking scheme.',
    'cbt-exam': 'Create a computer-based test with multiple-choice questions, four options, correct answers, and explanations.',
    'flashcards-json': 'Make active-recall flashcards from the source.',
    'quiz-json': 'Make a multiple-choice quiz from the source with mixed difficulty.',
    'cbt-json': 'Create a timed CBT exam with four options per question and an answer key.',
    'exam-json': 'Set an exam from the source with a marking scheme.',
    'todo-json': 'List the study tasks in the source as to-dos.',
    quiz: 'Create an interactive revision quiz from the source with mixed difficulty and answers.',
    flashcards: 'Create active-recall flashcards from the source. Format each as Front and Back.',
    summarize: 'Summarize the source into a clear meeting brief with decisions and important context.',
    'generate-action-items': 'Extract action items from the source, including owner, deadline, priority, and next step.',
    'research-assistant': 'Organize the source into findings, evidence, unanswered questions, and recommended follow-up research.',
    'advanced-notes': 'Turn the source into comprehensive, structured notes with examples and key takeaways.',
  }
  return {
    id: crypto.randomUUID(),
    type,
    x: position.x,
    y: position.y,
    title: ask ? (presetTitles[action] ?? `Ask ${index + 1}`) : `${typeLabel[type]} ${index + 1}`,
    prompt: presetPrompts[action] ?? '',
    targetNoteId: null,
    output: '',
    status: 'idle',
    action,
    studyLevel: 'intermediate',
  }
}

function nextCardPosition(cards: PipelineCard[]) {
  const columns = 2
  const columnSpacing = 340
  const rowSpacing = 360
  const cardWidth = 330
  const cardHeight = 350

  for (let index = 0; ; index += 1) {
    const position = {
      x: 90 + (index % columns) * columnSpacing,
      y: 70 + Math.floor(index / columns) * rowSpacing,
    }
    const overlaps = cards.some((card) =>
      Math.abs(card.x - position.x) < cardWidth &&
      Math.abs(card.y - position.y) < cardHeight)
    if (!overlaps) return position
  }
}

function cardBlockedReason(pipeline: PipelineData, card: PipelineCard, notes: PageRef[]) {
  const inputs = cardInputs(pipeline, card.id)
  const missingInputs = inputs.blockedBy.length
    ? `Waiting for successful input: ${inputs.blockedBy.join(', ')}.`
    : ''
  const presetHasInputs = inputs.hasConnections || Boolean(card.prompt.trim())
  const missingPrompt = card.type === 'ask' && card.action === 'custom' && !card.prompt.trim()
    ? 'Enter a prompt before running.'
    : card.type === 'ask' && !presetHasInputs
      ? 'Enter source text or connect an input card.'
      : ''
  const missingConnection = (card.type === 'insert' || card.type === 'create') && !inputs.hasConnections
    ? 'Connect a card that produces content.'
    : ''
  const picksNote = card.type === 'insert' || card.type === 'note'
  const missingNote = picksNote && !card.targetNoteId ? 'Choose a note first.' : ''
  const unavailableNote = picksNote && card.targetNoteId &&
    !notes.some((note) => note.id === card.targetNoteId)
    ? 'The selected note is unavailable.'
    : ''
  return missingInputs || missingNote || unavailableNote || missingConnection || missingPrompt
}

function PipelineFlow({ pipeline: value, notes, focusedCardId, onChange, onRunCard, onOpenNote, onOpenStudy }: Props) {
  const pipeline = useMemo(() => normalizePipeline(value, true), [value])
  const latest = useRef({ pipeline, onChange, notes, onRunCard })
  latest.current = { pipeline, onChange, notes, onRunCard }
  const flow = useReactFlow<PipelineFlowNode, Edge>()

  function updateCard(id: string, patch: Partial<PipelineCard>) {
    const current = latest.current
    const cards = current.pipeline.cards.map((card) => card.id === id ? { ...card, ...patch } : card)
    const next = resetCardAndDependents({ ...current.pipeline, cards }, id)
    const updatedCards = new Map(next.cards.map((card) => [card.id, card]))
    setNodes((currentNodes) => currentNodes.map((node) => {
      const card = updatedCards.get(node.id)
      return card
        ? { ...node, data: { ...node.data, ...card, blockedReason: cardBlockedReason(next, card, current.notes) } }
        : node
    }))
    current.onChange(next)
  }

  function deleteCard(id: string) {
    const current = latest.current
    const removedConnections = current.pipeline.connections.filter((connection) => connection.source === id)
    const next: PipelineData = {
      cards: current.pipeline.cards.filter((card) => card.id !== id),
      connections: current.pipeline.connections.filter((connection) => connection.source !== id && connection.target !== id),
    }
    current.onChange(removedConnections.reduce(
      (state, connection) => resetCardAndDependents(state, connection.target),
      next,
    ))
  }

  const nodes = useMemo<PipelineFlowNode[]>(() => pipeline.cards.map((card) => {
    return {
      id: card.id,
      type: 'pipelineCard',
      position: { x: card.x, y: card.y },
      selected: card.id === focusedCardId,
      data: {
        ...card,
        notes: latest.current.notes,
        blockedReason: cardBlockedReason(pipeline, card, latest.current.notes),
        onChange: (patch) => updateCard(card.id, patch),
        onDelete: () => deleteCard(card.id),
        onRun: () => latest.current.onRunCard(card.id),
        onOpenStudy: studyDestinationFor(card.action) ? () => onOpenStudy?.(studyDestinationFor(card.action)!) : undefined,
        onOpenNote: () => { if (card.targetNoteId) onOpenNote?.(card.targetNoteId) },
      },
    }
  }), [pipeline, notes, focusedCardId])
  const edges = useMemo<Edge[]>(() => pipeline.connections.map((connection) => ({
    id: connection.id,
    source: connection.source,
    target: connection.target,
    animated: false,
  })), [pipeline.connections])

  const [flowNodes, setNodes, onNodesChange] = useNodesState<PipelineFlowNode>(nodes)
  const [flowEdges, setEdges, onEdgesChange] = useEdgesState(edges)

  useEffect(() => {
    setNodes(nodes)
    setEdges(edges)
  }, [nodes, edges, setNodes, setEdges])

  function addAt(
    type: PipelineCardType,
    position?: { x: number; y: number },
    action: CardNodeData['action'] = 'custom',
  ) {
    const current = latest.current
    const spot = position ?? nextCardPosition(current.pipeline.cards)
    const card = createCard(type, spot, current.pipeline.cards.filter((item) => item.type === type).length, action)
    current.onChange({ ...current.pipeline, cards: [...current.pipeline.cards, card] })
  }

  // Generate Content already connected to Create Note.
  function addNotePipeline() {
    const current = latest.current
    const spot = nextCardPosition(current.pipeline.cards)
    const content = createCard('ask', spot, 0, 'advanced-notes')
    const note = createCard('create', { x: spot.x + 420, y: spot.y },
      current.pipeline.cards.filter((card) => card.type === 'create').length)
    current.onChange({
      cards: [...current.pipeline.cards, content, note],
      connections: [...current.pipeline.connections,
        { id: `e-${content.id}-${note.id}`, source: content.id, target: note.id }],
    })
  }

  // A note feeding study cards: loading the note runs them all.
  function addStudyPipeline(actions: CardNodeData['action'][]) {
    const current = latest.current
    const spot = nextCardPosition(current.pipeline.cards)
    const note = createCard('note', spot, current.pipeline.cards.filter((card) => card.type === 'note').length)
    const cards = actions.map((action, i) => createCard('ask', { x: spot.x + 420, y: spot.y + i * 430 }, i, action))
    current.onChange({
      cards: [...current.pipeline.cards, note, ...cards],
      connections: [...current.pipeline.connections,
        ...cards.map((card) => ({ id: `e-${note.id}-${card.id}`, source: note.id, target: card.id }))],
    })
  }

  function addFromPalette(event: DragEvent<HTMLButtonElement>, type: PipelineCardType, action?: CardNodeData['action']) {
    event.dataTransfer.setData('application/kernellabs-pipeline-card', action ? `ask:${action}` : type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  function dropCard(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const type = event.dataTransfer.getData('application/kernellabs-pipeline-card')
    if (type === 'note-pipeline') { addNotePipeline(); return }
    if (type.startsWith('ask:')) { addAt('ask', flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }), type.slice(5) as CardNodeData['action']); return }
    if (type !== 'ask' && type !== 'insert' && type !== 'create' && type !== 'note') return
    addAt(type, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }

  function connect(connection: Connection) {
    if (!connection.source || !connection.target || connection.source === connection.target) return
    const current = latest.current
    const id = `e-${connection.source}-${connection.target}`
    const nextEdges = addEdge({ ...connection, id }, flowEdges)
    const connections: PipelineConnection[] = nextEdges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
    }))
    current.onChange(resetCardAndDependents({ ...current.pipeline, connections }, connection.target))
  }

  function validConnection(connection: Pick<Edge, 'source' | 'target'>) {
    if (!connection.source || !connection.target || connection.source === connection.target) return false
    const adjacency = new Map<string, string[]>()
    for (const edge of latest.current.pipeline.connections) {
      adjacency.set(edge.source, [...(adjacency.get(edge.source) ?? []), edge.target])
    }
    const pending = [connection.target]
    const seen = new Set<string>()
    while (pending.length) {
      const node = pending.pop()!
      if (node === connection.source) return false
      if (seen.has(node)) continue
      seen.add(node)
      pending.push(...(adjacency.get(node) ?? []))
    }
    return true
  }

  function persistPositions() {
    const current = latest.current
    const positions = new Map(flowNodes.map((node) => [node.id, node.position]))
    current.onChange({
      ...current.pipeline,
      cards: current.pipeline.cards.map((card) => {
        const position = positions.get(card.id)
        return position ? { ...card, x: position.x, y: position.y } : card
      }),
    })
  }

  function deleteElements({ nodes: deletedNodes, edges: deletedEdges }: { nodes: Node[]; edges: Edge[] }) {
    const current = latest.current
    const removedNodes = new Set(deletedNodes.map((node) => node.id))
    const removedEdges = new Set(deletedEdges.map((edge) => edge.id))
    const removedConnections = current.pipeline.connections.filter((connection) =>
      removedEdges.has(connection.id) || removedNodes.has(connection.source))
    const next: PipelineData = {
      cards: current.pipeline.cards.filter((card) => !removedNodes.has(card.id)),
      connections: current.pipeline.connections.filter((connection) =>
        !removedEdges.has(connection.id) &&
        !removedNodes.has(connection.source) &&
        !removedNodes.has(connection.target)),
    }
    const updated = removedConnections.reduce(
      (state, connection) => resetCardAndDependents(state, connection.target),
      next,
    )
    current.onChange(updated)
  }

  return (
    <div className="pipeline-page-layout">
      <aside className="pipeline-palette" aria-label="Pipeline cards">
        <h2>Cards</h2>
        <p>Drag a card onto the canvas.</p>
        <p className="pipeline-palette-section">Ready-made pipelines</p>
        <button type="button" onClick={() => addStudyPipeline(['flashcards-json', 'quiz-json', 'exam-json'])}>
          <strong>Study Pack</strong>
          <span>One note into flashcards, a quiz and an exam.</span>
        </button>
        <button type="button" onClick={() => addStudyPipeline(['todo-json'])}>
          <strong>Note → To-dos</strong>
          <span>Turn a note into tasks.</span>
        </button>
        <p className="pipeline-palette-section">Single cards</p>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask')} onClick={() => addAt('ask')}>
          <strong>Ask</strong>
          <span>Send a prompt and connected results to AI.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData('application/kernellabs-pipeline-card', 'note-pipeline'); event.dataTransfer.effectAllowed = 'copy' }} onClick={addNotePipeline}>
          <strong>Content → Note</strong>
          <span>Both cards below, already connected.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData('application/kernellabs-pipeline-card', 'ask:advanced-notes'); event.dataTransfer.effectAllowed = 'copy' }} onClick={() => addAt('ask', undefined, 'advanced-notes')}>
          <strong>Generate Content</strong>
          <span>Detailed explanations, examples, exercises, and solutions.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'create')} onClick={() => addAt('create')}>
          <strong>Create Note</strong>
          <span>Turn connected output into a new note.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'note')} onClick={() => addAt('note')}>
          <strong>Note</strong>
          <span>Use an existing note as input for other cards.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData('application/kernellabs-pipeline-card', 'ask:examination-questions'); event.dataTransfer.effectAllowed = 'copy' }} onClick={() => addAt('ask', undefined, 'examination-questions')}>
          <strong>Examination Questions</strong>
          <span>Generate questions across multiple formats and difficulty levels.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'mock-exam')} onClick={() => addAt('ask', undefined, 'mock-exam')}>
          <strong>Mock Examination</strong>
          <span>Create a timed examination with a separate marking scheme.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'quiz-json')} onClick={() => addAt('ask', undefined, 'quiz-json')}>
          <strong>Quiz Mode</strong>
          <span>Create an interactive revision quiz with mixed difficulty.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'cbt-json')} onClick={() => addAt('ask', undefined, 'cbt-json')}>
          <strong>Timed CBT Exam</strong>
          <span>Generate objective questions and take the timed attempt in Study.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'flashcards-json')} onClick={() => addAt('ask', undefined, 'flashcards-json')}>
          <strong>Flashcards</strong>
          <span>Generate active-recall front and back cards.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'exam-json')} onClick={() => addAt('ask', undefined, 'exam-json')}>
          <strong>Practice Exam</strong>
          <span>Answer it in Study, then check the marking scheme.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'ask', 'todo-json')} onClick={() => addAt('ask', undefined, 'todo-json')}>
          <strong>To-dos</strong>
          <span>Add tasks from the content to your Tasks database.</span>
        </button>
        <p className="pipeline-palette-section">For students</p>
        <button type="button" onClick={() => addAt('ask', undefined, 'study-questions')}>
          <strong>WAEC / JAMB Revision</strong>
          <span>Generate objective and theory questions with answers and explanations.</span>
        </button>
        <button type="button" onClick={() => addAt('ask', undefined, 'study-tutor')}>
          <strong>Personal Study Tutor</strong>
          <span>Explain connected notes step by step at the selected study level.</span>
        </button>
        <button type="button" onClick={() => addAt('ask', undefined, 'generate-checklist')}>
          <strong>Study Plan</strong>
          <span>Turn a syllabus or goal into a practical revision checklist.</span>
        </button>
        <p className="pipeline-palette-section">For organizations</p>
        <button type="button" onClick={() => addAt('ask', undefined, 'summarize')}>
          <strong>Meeting Brief</strong>
          <span>Turn meeting notes into a concise summary with decisions and context.</span>
        </button>
        <button type="button" onClick={() => addAt('ask', undefined, 'generate-action-items')}>
          <strong>Action Items</strong>
          <span>Extract owners, deadlines, priorities, and next steps from source text.</span>
        </button>
        <button type="button" onClick={() => addAt('ask', undefined, 'research-assistant')}>
          <strong>Research Assistant</strong>
          <span>Organize connected material into findings, gaps, and follow-up questions.</span>
        </button>
        <button type="button" draggable onDragStart={(event) => addFromPalette(event, 'insert')} onClick={() => addAt('insert')}>
          <strong>Insert into Note</strong>
          <span>Append connected output to a selected note.</span>
        </button>
      </aside>
      <div className="pipeline-flow" onDragOverCapture={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' }} onDropCapture={dropCard}>
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={connect}
          isValidConnection={validConnection}
          onNodeDragStop={persistPositions}
          onDelete={deleteElements}
          deleteKeyCode={['Backspace', 'Delete']}
          fitView
          aria-label="Pipeline canvas"
        >
          <Background />
          <Controls />
          <MiniMap pannable zoomable />
        </ReactFlow>
      </div>
    </div>
  )
}

export function PipelineCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <PipelineFlow {...props} />
    </ReactFlowProvider>
  )
}
