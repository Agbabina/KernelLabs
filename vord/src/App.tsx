import { API_BASE } from './apiBase'
import type { JSONContent } from '@tiptap/core'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, CalendarDays, Check, Code2, FilePlus2, GitBranch, Plus, Search, Sparkles, SquareCheckBig, Target, Waypoints, Trash2, Database as DatabaseIcon, RotateCcw } from 'lucide-react'
import { Editor } from './editor/Editor'
import { BrandMark, Landing } from './landing/Landing'
import { practiceNote, type PracticeProblem } from './landing/problems'
import { PagesContext, type PagesApi, type TaskAddResult } from './editor/pages'
import { openStore } from './storage'
import { linksTo } from './storage/links'
import { createSaver } from './storage/saver'
import { createPipelineSaver } from './storage/pipelineSaver'
import { createSearch } from './storage/search'
import { findTaskFromPage } from './storage/taskLinks'
import { reconcilePageTodos } from './storage/todoAutomation'
import { docText } from './storage/text'
import { findTags } from './editor/tags'
import type { DatabaseProperty, Note } from './storage/types'
import { DatabaseView } from './ui/DatabaseView'
import { CalendarView } from './ui/PlanningViews'
import { QuickTask } from './ui/QuickTask.tsx'
import { SidebarCalendar } from './ui/SidebarCalendar'
import { dayKey } from './ui/planning'
import { fadeUp, staggerIn } from './ui/motion'
import { FONTS, isEditorFont, type EditorFont } from './preferences'
import { HistoryView } from './ui/HistoryView'
import { ExportNote } from './export/ExportNote'
import { GoalsView } from './goals/GoalsView'
import './features.css'
import { PageTree } from './ui/PageTree'
import { useNoteMenu } from './ui/useNoteMenu'
import { Palette } from './ui/Palette'
import { QuickCapture } from './ui/QuickCapturePanel'
import { createCapturedNote } from './ui/quickCapture'
import { StudyView } from './ui/StudyView'
import { STUDY_FORMAT, isStudyAction, readStudyReply, studyMarkdown, type StudyResult } from './study/outputs'
import { addResult, loadLibrary, saveLibrary } from './study/store'
import { OPEN_STUDY } from './study/StudyActions'
import { PipelineCanvas } from './pipelines/PipelineCanvas'
import { EMPTY_PIPELINE, cardInputs, resetCardAndDependents, updateCardStatus, type PipelineBoard, type PipelineData } from './pipelines/types'
import { upsertPipelineResult } from './pipelines/results'
import { newNoteContent, noteTitleFor, noteToText } from './pipelines/notes'

const SolutionsView = lazy(() => import('./solutions/SolutionsView'))
const GraphView = lazy(() => import('./graph/GraphView').then((module) => ({ default: module.GraphView })))

const BASE_PROPERTIES: DatabaseProperty[] = [
  { key: 'area', name: 'Area', type: 'area' },
  { key: 'subject', name: 'Subject', type: 'subject' },
  { key: 'status', name: 'Status', type: 'status' },
  { key: 'priority', name: 'Priority', type: 'priority' },
]
const TASK_PROPERTIES: DatabaseProperty[] = [
  ...BASE_PROPERTIES,
  { key: 'date', name: 'Due date', type: 'date' },
]

const blank = (parentId: string | null = null, title = '', content?: JSONContent): Note => {
  const now = Date.now()
  const first = title ? { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] } : { type: 'paragraph' }
  return { id: crypto.randomUUID(), parentId, title: title || 'Untitled', content: content ?? { type: 'doc', content: [first] }, createdAt: now, updatedAt: now }
}

const databasePage = (title: string, databaseType: 'tasks' | 'table' = 'table'): Note => {
  const page = blank(null, title)
  return { ...page, kind: 'database', databaseType, databaseProperties: databaseType === 'tasks' ? TASK_PROPERTIES : BASE_PROPERTIES }
}

type Services = {
  saver: ReturnType<typeof createSaver>
  search: ReturnType<typeof createSearch>
  pipelineSaver: ReturnType<typeof createPipelineSaver>
}
type ThemePreference = 'system' | 'light' | 'dark'

const isThemePreference = (value: string): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark'

const readTheme = (): ThemePreference => {
  const value = localStorage.getItem('kernellabs.theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}

const readEditorFont = (): EditorFont => {
  const value = localStorage.getItem('kernellabs.editorFont')
  return isEditorFont(value) ? value : 'excalidraw'
}

const readHomeSeen = () => localStorage.getItem('kernellabs.homeSeen') === '1'

type View = 'home' | 'notes' | 'pipelines' | 'study' | 'solutions' | 'today' | 'calendar' | 'git' | 'books' | 'goals' | 'graph' | 'trash'

let loading: Promise<Services & { notes: Note[]; pipelines: PipelineBoard[] }> | undefined
function load(onError: (e: unknown) => void) {
  return (loading ??= (async () => {
    const store = await openStore()
    let notes = await store.all()
    const saver = createSaver(store, onError)
    const pipelineSaver = createPipelineSaver((pipeline) => store.savePipeline(pipeline), onError)
    const pipelines = await store.loadPipelines()
    if (!pipelines.length) {
      pipelines.push({ id: 'default', name: 'Pipeline 1', ...EMPTY_PIPELINE })
    }
    pipelines.forEach(pipelineSaver.save)
    const search = createSearch()
    let tasks = notes.find((note) => note.kind === 'database' && note.databaseType === 'tasks')
    if (!tasks) {
      tasks = notes.find((note) => note.kind === 'database' && !note.databaseType && note.title === 'Tasks')
    }
    if (!tasks) {
      tasks = databasePage('Tasks', 'tasks')
      notes.push(tasks)
      await store.save(tasks)
    } else if (tasks.databaseType !== 'tasks' || !tasks.databaseProperties?.some((property) => property.key === 'date')) {
      const databaseProperties = tasks.databaseProperties ?? BASE_PROPERTIES
      tasks = {
        ...tasks,
        databaseType: 'tasks',
        databaseProperties: databaseProperties.some((property) => property.key === 'date')
          ? databaseProperties
          : [...databaseProperties, { key: 'date', name: 'Due date', type: 'date' }],
      }
      notes = notes.map((note) => note.id === tasks!.id ? tasks! : note)
      await store.save(tasks)
    }
    const todoTaskUpdates = notes
      .filter((note) => !note.deletedAt && note.kind !== 'database' && note.kind !== 'database-row')
      .flatMap((page) => reconcilePageTodos(page, notes, tasks!))
    for (const task of todoTaskUpdates) {
      const index = notes.findIndex((note) => note.id === task.id)
      if (index === -1) notes.push(task)
      else notes[index] = task
      await store.save(task)
    }
    notes = notes.sort((a, b) => b.updatedAt - a.updatedAt)
    notes.filter((note) => !note.deletedAt).forEach(search.put)
    return { notes, saver, search, pipelines, pipelineSaver }
  })())
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [activeId, setActiveId] = useState('')
  const [palette, setPalette] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [view, setView] = useState<View>(() => location.hash === '#solutions' ? 'solutions' : 'notes')
  const [studyTab, setStudyTab] = useState<'Flashcards' | 'Quizzes' | 'CBTs' | 'Exams'>('Flashcards')
  const [homeSeen, setHomeSeen] = useState(readHomeSeen)
  /** Leaving home for any workspace view marks the landing as seen. */
  const go = useCallback((next: View) => {
    if (next !== 'home') setHomeSeen(true)
    setView(next)
  }, [])
  const [focusedPipelineCard, setFocusedPipelineCard] = useState<string | null>(null)
  const [pipelines, setPipelines] = useState<PipelineBoard[]>([])
  const [activePipelineId, setActivePipelineId] = useState('')
  const [theme, setTheme] = useState<ThemePreference>(readTheme)
  const [editorFont, setEditorFont] = useState<EditorFont>(readEditorFont)
  const [pickedDay, setPickedDay] = useState(() => dayKey(new Date()))
  const mainRef = useRef<HTMLElement | null>(null)
  // On a phone the menu is a drawer that starts closed.
  const [menu, setMenu] = useState(() => !window.matchMedia?.('(max-width: 640px)').matches)
  const services = useRef<Services>(undefined)
  const pendingTaskIds = useRef(new Set<string>())
  const pipelinesRef = useRef(pipelines)
  const notesRef = useRef(notes)
  pipelinesRef.current = pipelines
  notesRef.current = notes

  useEffect(() => {
    for (const note of notes) {
      const pageId = note.properties?.sourcePageId
      const taskId = note.properties?.sourceTaskId
      if (pageId && taskId) pendingTaskIds.current.delete(`${pageId}:${taskId}`)
    }
  }, [notes])

  useLayoutEffect(() => {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.dataset.theme = theme
    localStorage.setItem('kernellabs.theme', theme)
  }, [theme])

  useLayoutEffect(() => {
    document.documentElement.dataset.font = editorFont
    localStorage.setItem('kernellabs.editorFont', editorFont)
  }, [editorFont])

  useLayoutEffect(() => { document.documentElement.dataset.view = view }, [view])

  useEffect(() => {
    const fail = (e: unknown) => setError(`Could not save or load: ${String(e)}`)
    load(fail).then(({ notes, pipelines, ...rest }) => {
      services.current = rest
      setNotes(notes)
      setPipelines(pipelines)
      setActivePipelineId(pipelines[0].id)
      setActiveId(notes.find((note) => note.kind === 'database' && note.title === 'Tasks')?.id ?? notes[0].id)
      // A fresh install opens on the landing page; anyone with pages goes straight to their notes.
      // A deep link such as #solutions keeps its view.
      setView((current) => (!homeSeen && !notes.some((note) => !note.deletedAt && !note.kind) && current === 'notes' ? 'home' : current))
    }, fail)
  }, [])

  useEffect(() => {
    if (homeSeen) localStorage.setItem('kernellabs.homeSeen', '1')
  }, [homeSeen])

  const add = useCallback((parentId: string | null = null, title = '', content?: JSONContent) => {
    const note = blank(parentId, title, content)
    services.current?.saver.save(note)
    services.current?.search.put(note)
    setNotes((all) => [note, ...all])
    return note.id
  }, [])

  const addRow = useCallback((databaseId: string, open = true) => {
    const note = blank(databaseId)
    note.kind = 'database-row'
    note.databaseId = databaseId
    note.properties = { area: 'General', status: 'Not started', priority: 'Normal' }
    services.current?.saver.save(note)
    services.current?.search.put(note)
    setNotes((all) => [note, ...all])
    if (open) {
      setActiveId(note.id)
      go('notes')
    }
    return note.id
  }, [])

  const addDatabase = useCallback(() => {
    const note = databasePage('New database')
    services.current?.saver.save(note)
    services.current?.search.put(note)
    setNotes((all) => [note, ...all])
    setActiveId(note.id)
    go('notes')
  }, [go])

  const addBook = useCallback((parentId: string | null = null) => {
    const note = blank(parentId, 'Untitled book')
    note.kind = 'book'
    services.current?.saver.save(note)
    services.current?.search.put(note)
    setNotes((all) => [note, ...all])
    setActiveId(note.id)
    go('notes')
  }, [])

  const addTaskToDatabase = useCallback((title: string, pageId: string, taskId: string, completed: boolean): TaskAddResult => {
    const taskTitle = title.trim()
    if (!taskTitle) return 'empty-title'
    const sourceKey = `${pageId}:${taskId}`
    if (pendingTaskIds.current.has(sourceKey) || findTaskFromPage(notes, pageId, taskId)) return 'exists'

    const database = notes.find((note) => note.kind === 'database' && note.databaseType === 'tasks')
    if (!database) {
      setError('Could not add task: the Tasks database is unavailable.')
      return 'missing-database'
    }

    const task = blank(database.id, taskTitle)
    task.kind = 'database-row'
    task.databaseId = database.id
    task.properties = {
      area: 'General',
      status: completed ? 'Done' : 'Not started',
      priority: 'Normal',
      sourcePageId: pageId,
      sourceTaskId: taskId,
    }
    pendingTaskIds.current.add(sourceKey)
    services.current?.saver.save(task)
    services.current?.search.put(task)
    setNotes((all) => [task, ...all])
    return 'added'
  }, [notes])

  const create = useCallback((parentId: string | null = null) => {
    const parent = notes.find((note) => note.id === parentId)
    go('notes')
    if (parent?.kind === 'database') addRow(parent.id)
    else setActiveId(add(parentId))
  }, [add, addRow, notes, go])

  /** A practice problem from the landing page opens as a note with its hints and solution. */
  const practise = useCallback((problem: PracticeProblem) => {
    const existing = notes.find((note) => !note.deletedAt && !note.kind && note.title === problem.title && JSON.stringify(note.content).includes("\"problem\""))
    go('notes')
    if (existing) return setActiveId(existing.id)
    setActiveId(add(null, problem.title, practiceNote(problem)))
  }, [notes, add, go])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const key = e.key.toLowerCase()
      // Home works from anywhere, including while typing in the editor.
      if (key === 'h' && e.shiftKey) { e.preventDefault(); go('home'); return }
      if (e.target instanceof Element && e.target.closest('input, textarea, select, math-field, [contenteditable="true"]')) return
      if (key === 'k') { e.preventDefault(); e.stopPropagation(); setPalette((p) => !p) }
      if (key === 'n') { e.preventDefault(); create(null) }
      if (key === 's') e.preventDefault() // already saved
      if (key === '\\') { e.preventDefault(); setMenu((value) => !value) }
    }
    const onLeave = (e: BeforeUnloadEvent) => {
      if (services.current?.saver.isBusy() || services.current?.pipelineSaver.isBusy()) e.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [create, go])

  useEffect(() => {
    const openStudy = () => go('study')
    window.addEventListener(OPEN_STUDY, openStudy)
    return () => window.removeEventListener(OPEN_STUDY, openStudy)
  }, [go])

  const active = notes.find((n) => n.id === activeId)

  function update(note: Note, syncTodos = false) {
    const taskDatabase = syncTodos
      ? notes.find((item) => item.kind === 'database' && item.databaseType === 'tasks')
      : undefined
    const taskUpdates = syncTodos && taskDatabase
      ? reconcilePageTodos(note, notes, taskDatabase)
      : []
    if (syncTodos && !taskDatabase) setError('Could not sync to-dos: the Tasks database is unavailable.')

    const updates = [note, ...taskUpdates]
    for (const updated of updates) {
      services.current?.saver.save(updated)
      if (updated.deletedAt) services.current?.search.remove(updated.id)
      else services.current?.search.put(updated)
    }
    setNotes((all) => {
      const updatesById = new Map(updates.map((updated) => [updated.id, updated]))
      const existingIds = new Set(all.map((item) => item.id))
      return [
        ...updates.filter((updated) => !existingIds.has(updated.id)),
        ...all.map((item) => updatesById.get(item.id) ?? item),
      ]
    })
  }

  function saveCapture(capturedNotes: Note[]) {
    for (const note of capturedNotes) {
      services.current?.saver.save(note)
      services.current?.search.put(note)
    }
    setNotes((all) => [...capturedNotes, ...all])
  }

  function trashItem(note: Note) {
    const timestamp = Date.now()
    const descendants = new Set<string>([note.id])
    let changed = true
    while (changed) {
      changed = false
      for (const item of notesRef.current) {
        const belongsToDatabase = note.kind === 'database' && item.databaseId === note.id
        const belongsToPage = item.kind === 'database-row' && Boolean(item.properties?.sourcePageId && descendants.has(item.properties.sourcePageId))
        if (!descendants.has(item.id) && (belongsToDatabase || belongsToPage || (item.parentId && descendants.has(item.parentId)))) {
          descendants.add(item.id)
          changed = true
        }
      }
    }
    const trashed = notesRef.current.map((item) => {
      if (!descendants.has(item.id)) return item
      const next = { ...item, deletedAt: timestamp, trashRootId: note.id, updatedAt: timestamp }
      services.current?.saver.save(next)
      services.current?.search.remove(next.id)
      return next
    })
    notesRef.current = trashed
    setNotes(trashed)
    if (activeId && descendants.has(activeId)) {
      const fallback = trashed.find((item) => !item.deletedAt && item.kind !== 'database-row')
      setActiveId(fallback?.id ?? '')
      if (view === 'notes') go('notes')
    }
  }

  function trashRow(note: Note) {
    trashItem(note)
  }

  function restoreItem(note: Note) {
    const rootId = note.trashRootId ?? note.id
    const restored = notesRef.current.map((item) => {
      if (item.id !== rootId && item.trashRootId !== rootId && item.id !== note.id) return item
      const { deletedAt: _deletedAt, trashRootId: _trashRootId, ...rest } = item
      const next = { ...rest, updatedAt: Date.now() }
      services.current?.saver.save(next)
      services.current?.search.put(next)
      return next
    })
    notesRef.current = restored
    setNotes(restored)
  }

  function restoreRow(note: Note) {
    restoreItem(note)
  }

  async function deletePermanently(note: Note) {
    const rootId = note.trashRootId ?? note.id
    const doomed = notesRef.current.filter((item) => item.id === rootId || item.trashRootId === rootId || item.id === note.id)
    const doomedIds = new Set(doomed.map((item) => item.id))
    const remaining = notesRef.current.filter((item) => !doomedIds.has(item.id))
    notesRef.current = remaining
    setNotes(remaining)
    for (const item of doomed) {
      await services.current?.saver.remove(item.id)
      services.current?.search.remove(item.id)
    }
  }

  async function deleteRowPermanently(note: Note) {
    await deletePermanently(note)
  }

  function visiblePageBody(note: Note): JSONContent {
    const content = note.content.content ?? []
    const first = content[0]
    const firstText = first ? docText({ type: 'doc', content: [first] }).trim() : ''
    const hasTitle = first?.type === 'heading' && first.attrs?.level === 1 && firstText === note.title
    const body = hasTitle ? content.slice(1) : content
    return { type: 'doc', content: body.length ? body : [{ type: 'paragraph' }] }
  }

  function withPageTitle(title: string, body: JSONContent): JSONContent {
    return {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: title ? [{ type: 'text', text: title }] : [] },
        ...(body.content ?? []),
      ],
    }
  }

  function change(content: JSONContent) {
    if (active) update({ ...active, content: withPageTitle(active.title, content), updatedAt: Date.now() }, true)
  }

  function renameActive(title: string) {
    if (!active) return
    const nextTitle = title
    update({ ...active, title: nextTitle, content: withPageTitle(nextTitle, visiblePageBody(active)), updatedAt: Date.now() })
  }

  function savePipelineBoard(next: PipelineBoard) {
    const current = pipelinesRef.current
    const exists = current.some((pipeline) => pipeline.id === next.id)
    const updated = exists
      ? current.map((pipeline) => pipeline.id === next.id ? next : pipeline)
      : [...current, next]
    pipelinesRef.current = updated
    setPipelines(updated)
    services.current?.pipelineSaver.save(next)
    return next
  }

  function updatePipelineData(id: string, update: (pipeline: PipelineData) => PipelineData) {
    const current = pipelinesRef.current.find((pipeline) => pipeline.id === id)
    if (!current) return null
    return savePipelineBoard({ ...current, ...update(current) })
  }

  function createPipeline() {
    const next: PipelineBoard = {
      id: crypto.randomUUID(),
      name: `Pipeline ${pipelinesRef.current.length + 1}`,
      ...EMPTY_PIPELINE,
    }
    savePipelineBoard(next)
    setActivePipelineId(next.id)
    setFocusedPipelineCard(null)
  }

  const tasksDatabase = () => notesRef.current.find((note) => note.kind === 'database' && note.databaseType === 'tasks')

  function addTodos(todos: { title: string; priority?: string; date?: string }[], source = '') {
    const database = tasksDatabase()
    if (!database) return
    const existing = new Set(notesRef.current
      .filter((note) => note.databaseId === database.id && note.properties?.sourceCardId === source && !note.deletedAt)
      .map((note) => note.title))
    const rows = todos.filter((todo) => !source || !existing.has(todo.title)).map((todo) => ({
      ...blank(database.id, todo.title),
      kind: 'database-row' as const,
      databaseId: database.id,
      properties: { area: 'General', status: 'Not started', priority: todo.priority ?? 'Normal', date: todo.date ?? '', sourceCardId: source },
    }))
    saveCapture(rows)
    notesRef.current = [...rows, ...notesRef.current]
  }

  function quickAddTask(title: string, properties: Record<string, string>) {
    const database = tasksDatabase()
    if (!database || !title.trim()) return
    const task = {
      ...blank(database.id, title.trim()),
      kind: 'database-row' as const,
      databaseId: database.id,
      properties: { area: 'General', status: 'Not started', priority: 'Normal', ...properties },
    }
    saveCapture([task])
    notesRef.current = [task, ...notesRef.current]
  }

  function keepStudyResult(cardId: string, result: StudyResult) {
    if (result.kind === 'todos') addTodos(result.todos, cardId)
    else saveLibrary(addResult(loadLibrary(), cardId, result))
  }

  // Cards that only move notes around run by themselves once their inputs succeed.
  async function runNoteCards(pipelineId: string, sourceId: string) {
    const pipeline = pipelinesRef.current.find((item) => item.id === pipelineId)
    if (!pipeline) return
    for (const connection of pipeline.connections.filter((item) => item.source === sourceId)) {
      const next = pipeline.cards.find((item) => item.id === connection.target)
      const automatic = next && (next.type === 'insert' || next.type === 'create' || (next.type === 'ask' && isStudyAction(next.action)))
      if (automatic && !cardInputs(pipeline, next.id).blockedBy.length) {
        await runPipelineCard(next.id, pipelineId)
      }
    }
  }

  async function runPipelineCard(cardId: string, pipelineId?: string) {
    const initial = pipelinesRef.current.find((pipeline) =>
      pipelineId ? pipeline.id === pipelineId : pipeline.cards.some((card) => card.id === cardId))
    if (!initial) return
    const card = initial.cards.find((item) => item.id === cardId)
    if (!card || card.status === 'running') return
    const currentPipelineId = initial.id

    const { inputs, blockedBy, hasConnections } = cardInputs(initial, cardId)
    if (blockedBy.length) {
      updatePipelineData(currentPipelineId, (pipeline) =>
        updateCardStatus(pipeline, cardId, 'error', `Waiting for successful input: ${blockedBy.join(', ')}.`))
      return
    }
    if (card.type === 'ask' && card.action === 'custom' && !card.prompt.trim()) {
      updatePipelineData(currentPipelineId, (pipeline) =>
        updateCardStatus(pipeline, cardId, 'error', 'Enter a prompt before running.'))
      return
    }
    if (card.type === 'ask' && card.action !== 'custom' && !card.prompt.trim() && !hasConnections) {
      updatePipelineData(currentPipelineId, (pipeline) =>
        updateCardStatus(pipeline, cardId, 'error', 'Enter source text or connect an input card.'))
      return
    }
    if (card.type === 'insert') {
      if (!hasConnections) {
        updatePipelineData(currentPipelineId, (pipeline) =>
          updateCardStatus(pipeline, cardId, 'error', 'Connect a card that produces content.'))
        return
      }
      const target = notesRef.current.find((note) => note.id === card.targetNoteId && !note.deletedAt && !note.kind)
      if (!target) {
        updatePipelineData(currentPipelineId, (pipeline) =>
          updateCardStatus(pipeline, cardId, 'error', 'Choose an available note to insert into.'))
        return
      }
    }

    if (card.type === 'create' && !hasConnections) {
      updatePipelineData(currentPipelineId, (pipeline) =>
        updateCardStatus(pipeline, cardId, 'error', 'Connect a card that produces content.'))
      return
    }
    if (card.type === 'note') {
      const source = notesRef.current.find((note) => note.id === card.targetNoteId && !note.deletedAt && !note.kind)
      updatePipelineData(currentPipelineId, (pipeline) => source
        ? updateCardStatus(resetCardAndDependents(pipeline, cardId), cardId, 'success', undefined, noteToText(source.content))
        : updateCardStatus(pipeline, cardId, 'error', 'Choose an available note.'))
      if (source) await runNoteCards(currentPipelineId, cardId)
      return
    }

    updatePipelineData(currentPipelineId, (pipeline) =>
      updateCardStatus(resetCardAndDependents(pipeline, cardId), cardId, 'running'))

    const runningStartedAt = Date.now()
    const keepWorkingStateVisible = async () => {
      const remaining = 900 - (Date.now() - runningStartedAt)
      if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining))
    }
    try {
      if (card.type === 'ask') {
        let response: Response
        try {
          response = await fetch(`${API_BASE}/api/ai/run`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: isStudyAction(card.action) ? `${card.prompt}\n\n${STUDY_FORMAT[card.action]}` : card.prompt,
              inputs,
              action: card.action,
              studyLevel: card.studyLevel,
            }),
          })
        } catch {
          throw new Error('AI service unreachable. Check your connection and try again.')
        }
        if (!response.ok) {
          let detail = ''
          try {
            const body = await response.json() as { detail?: string; message?: string }
            detail = body.detail || body.message || ''
          } catch {
            // Fall back to the HTTP status when the response has no JSON body.
          }
          throw new Error(detail || `AI service returned HTTP ${response.status}.`)
        }

        let result: unknown
        try {
          result = await response.json()
        } catch {
          throw new Error('AI service returned an invalid response.')
        }
        const output = result && typeof result === 'object' && 'output' in result ? result.output : undefined
        if (typeof output !== 'string') {
          throw new Error('AI service returned an invalid response.')
        }

        await keepWorkingStateVisible()

        const latestCard = pipelinesRef.current.find((item) => item.id === currentPipelineId)?.cards.find((item) => item.id === cardId)
        if (!latestCard || latestCard.status !== 'running' ||
          latestCard.prompt !== card.prompt || latestCard.action !== card.action ||
          latestCard.studyLevel !== card.studyLevel) return
        let shown = output
        if (isStudyAction(card.action)) {
          const result = readStudyReply(card.action, output)
          keepStudyResult(cardId, result)
          shown = studyMarkdown(result)
        }
        updatePipelineData(currentPipelineId, (pipeline) =>
          updateCardStatus(pipeline, cardId, 'success', undefined, shown))
        await runNoteCards(currentPipelineId, cardId)
      } else if (card.type === 'create') {
        const currentPipeline = pipelinesRef.current.find((item) => item.id === currentPipelineId)
        if (!currentPipeline) return
        const { successfulSources } = cardInputs(currentPipeline, cardId)
        const markdown = successfulSources.map((source) => source.output).join('\n\n')
        // Running again updates the same note instead of making another.
        const existing = notesRef.current.find((note) => note.id === card.targetNoteId && !note.deletedAt && !note.kind)
        const note = existing ?? blank(null, noteTitleFor(card.prompt, markdown, card.title))
        const results = successfulSources.map((source) => ({
          cardId: source.id,
          title: source.title,
          markdown: source.output,
          targetNoteId: note.id,
          targetNoteTitle: note.title,
        }))
        const saved = {
          ...note,
          content: existing
            ? results.reduce(upsertPipelineResult, existing.content)
            : newNoteContent(note.title, results),
          updatedAt: Date.now(),
        }
        if (existing) update(saved)
        else saveCapture([saved])
        notesRef.current = [saved, ...notesRef.current.filter((item) => item.id !== saved.id)]
        updatePipelineData(currentPipelineId, (pipeline) => {
          const done = updateCardStatus(pipeline, cardId, 'success', undefined, markdown)
          return { ...done, cards: done.cards.map((item) => item.id === cardId ? { ...item, targetNoteId: saved.id } : item) }
        })
        await runNoteCards(currentPipelineId, cardId)
      } else {
        const target = notesRef.current.find((note) => note.id === card.targetNoteId && !note.deletedAt && !note.kind)
        if (!target) throw new Error('The selected note is no longer available.')
        const currentPipeline = pipelinesRef.current.find((item) => item.id === currentPipelineId)
        if (!currentPipeline) return
        const { successfulSources } = cardInputs(currentPipeline, cardId)
        const markdown = successfulSources.map((source) => source.output).join('\n\n')
        const content = successfulSources.reduce((document, source) => upsertPipelineResult(document, {
          cardId: source.id,
          title: source.title,
          markdown: source.output,
          targetNoteId: target.id,
          targetNoteTitle: target.title,
        }), target.content)
        update({
          ...target,
          content,
          updatedAt: Date.now(),
        })
        const latestCard = pipelinesRef.current.find((item) => item.id === currentPipelineId)?.cards.find((item) => item.id === cardId)
        if (!latestCard || latestCard.status !== 'running' || latestCard.targetNoteId !== card.targetNoteId) return
        updatePipelineData(currentPipelineId, (pipeline) =>
          updateCardStatus(pipeline, cardId, 'success', undefined, markdown))
      }
    } catch (runError) {
      await keepWorkingStateVisible()
      const latestCard = pipelinesRef.current.find((item) => item.id === currentPipelineId)?.cards.find((item) => item.id === cardId)
      if (!latestCard || latestCard.status !== 'running') return
      const message = runError instanceof Error ? runError.message : 'The pipeline step failed.'
      updatePipelineData(currentPipelineId, (pipeline) =>
        updateCardStatus(pipeline, cardId, 'error', message.slice(0, 180)))
    }
  }

  function remove() {
    if (!active) return
    setConfirming(false)
    trashItem(active)
  }

  const pages: PagesApi = {
    list: () => notes.filter((n) => !n.deletedAt && n.kind !== 'database-row').map((n) => ({ id: n.id, title: n.title })),
    open: (id) => { go('notes'); setActiveId(id) },
    preview: (id) => {
      const note = notes.find((item) => item.id === id && !item.deletedAt)
      return note && { title: note.title, text: docText(note.content).slice(0, 220) }
    },
    tagged: (tag) => notes
      .filter((note) => !note.deletedAt && findTags(note.content).includes(tag))
      .map((note) => ({ id: note.id, title: note.title })),
    openPipelineCard: (cardId) => {
      const board = pipelinesRef.current.find((pipeline) => pipeline.cards.some((card) => card.id === cardId))
      if (board) setActivePipelineId(board.id)
      setFocusedPipelineCard(cardId)
      go('pipelines')
    },
    runPipelineCard: runPipelineCard,
    hasPipelineCard: (cardId) => pipelinesRef.current.some((pipeline) => pipeline.cards.some((card) => card.id === cardId)),
    create: (title) => add(activeId, title),
    addTaskToDatabase,
    hasTask: (pageId, taskId) =>
      findTaskFromPage(notes, pageId, taskId) !== undefined ||
      pendingTaskIds.current.has(`${pageId}:${taskId}`),
  }

  const trail: Note[] = []
  for (let n = active; n && !trail.includes(n); n = notes.find((p) => p.id === n!.parentId)) trail.unshift(n)
  const backlinks = active
    ? notes.filter((n) => !n.deletedAt && n.id !== active.id && (linksTo(n.content, active.id) || n.taggedNoteId === active.id))
    : []
  const taggedNote = active?.taggedNoteId
    ? notes.find((note) => note.id === active.taggedNoteId && !note.deletedAt)
    : undefined
  const activePipeline = pipelines.find((pipeline) => pipeline.id === activePipelineId)
  const tasksDatabaseNote = notes.find((note) => note.kind === 'database' && note.databaseType === 'tasks')
  const taskRows = notes.filter((note) => !note.deletedAt && note.kind === 'database-row' && note.databaseId === tasksDatabaseNote?.id)
  const today = dayKey(new Date())
  const todayTasks = [...taskRows]
    .filter((task) => Boolean(task.properties?.date) && (task.properties?.date ?? '') <= today)
    .sort((a, b) => (a.properties?.date ?? '').localeCompare(b.properties?.date ?? '') || a.title.localeCompare(b.title))
  const openToday = todayTasks.filter((task) => task.properties?.status !== 'Done').length
  const dayTasks = pickedDay === today
    ? todayTasks
    : [...taskRows]
      .filter((task) => task.properties?.date === pickedDay)
      .sort((a, b) => (a.properties?.start ?? '').localeCompare(b.properties?.start ?? '') || a.title.localeCompare(b.title))
  const { openMenu: openBookMenu, menu: bookMenu } = useNoteMenu((id) => { setActiveId(id); go('notes') }, create, trashItem)
  const books = notes.filter((note) => note.kind === 'book' && !note.deletedAt)
  const rootBooks = books.filter((book) => !book.parentId || !notes.some((note) => note.id === book.parentId && !note.deletedAt))
  const bookChildren = active?.kind === 'book'
    ? notes.filter((note) => note.parentId === active.id && note.kind !== 'database-row' && !note.deletedAt)
    : []
  const bookPages = bookChildren.filter((note) => !note.kind)
  const childBooks = bookChildren.filter((note) => note.kind === 'book')
  // Every page in the book, including those inside its smaller books, in order.
  const pagesUnder = (id: string): typeof notes => notes
    .filter((note) => note.parentId === id && !note.deletedAt && note.kind !== 'database' && note.kind !== 'database-row')
    .flatMap((note) => [...(note.kind ? [] : [note]), ...pagesUnder(note.id)])

  // A restrained entrance for the main pane whenever the workspace changes.
  // Choosing somewhere to go closes the drawer.
  useEffect(() => {
    if (window.matchMedia?.('(max-width: 640px)').matches) setMenu(false)
  }, [view, activeId])

  useEffect(() => {
    if (!mainRef.current) return
    fadeUp(mainRef.current.firstElementChild ?? mainRef.current)
    if (view === 'today') staggerIn('.today-task')
    if (view === 'books') staggerIn('.book-card')
    if (view === 'git') staggerIn('.history-commit')
  }, [view, activeId])

  return (
    <PagesContext.Provider value={pages}>
    <div className={`app${view === 'solutions' ? ' solving' : ''}${menu ? '' : ' menu-closed'}`}>
      {!menu && <button type="button" className="menu-open" aria-label="Show menu" title="Show menu (Ctrl+\)" onClick={() => setMenu(true)}>☰</button>}
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <button type="button" className="sidebar-home" onClick={() => go('home')} aria-current={view === 'home' ? 'page' : undefined} title="Vord home (Ctrl+Shift+H)"><BrandMark /><strong>Vord</strong></button>
          <button type="button" className="sidebar-hide" aria-label="Hide menu" title="Hide menu (Ctrl+\)" onClick={() => setMenu(false)}>«</button>
        </div>
        <button className="sidebar-search" onClick={() => setPalette(true)}><Search size={15} /><span>Search workspace</span><kbd>Ctrl K</kbd></button>
        <div className="sidebar-create">
          <button type="button" onClick={() => create(null)} title="New page"><FilePlus2 size={15} /><span>Page</span></button>
          <button type="button" onClick={() => addBook(null)} title="New book"><BookOpen size={15} /><span>Book</span></button>
          <button type="button" onClick={addDatabase} title="New database"><DatabaseIcon size={15} /><span>Data</span></button>
        </div>
        <div className="sidebar-scroll">
        <section className="sidebar-library">
          <div className="sidebar-section-heading"><span>Library</span><button type="button" aria-label="Create a page" onClick={() => create(null)}><Plus size={15} /></button></div>
          <PageTree notes={notes} activeId={view === 'notes' ? activeId : ''} onOpen={(id) => { setActiveId(id); go('notes') }} onAdd={create} onTrash={trashItem} onMove={(note, parentId) => update({ ...note, parentId, updatedAt: Date.now() })} />
        </section>
        <nav className="sidebar-nav" aria-label="Workspace">
          <details className="sidebar-nav-group" open>
            <summary className="sidebar-nav-heading">Plan</summary>
            <button aria-current={view === 'today' ? 'page' : undefined} onClick={() => go('today')}><SquareCheckBig size={16} /><span>Today</span>{openToday > 0 && <small>{openToday}</small>}</button>
            <button aria-current={view === 'notes' && active?.id === tasksDatabaseNote?.id ? 'page' : undefined} onClick={() => { if (tasksDatabaseNote) { setActiveId(tasksDatabaseNote.id); go('notes') } }}><Check size={16} /><span>Task database</span></button>
            <button aria-current={view === 'calendar' ? 'page' : undefined} onClick={() => go('calendar')}><CalendarDays size={16} /><span>Calendar</span></button>
            <button aria-current={view === 'goals' ? 'page' : undefined} onClick={() => go('goals')}><Target size={16} /><span>Goals</span></button>
          </details>
          <details className="sidebar-nav-group">
            <summary className="sidebar-nav-heading">Knowledge</summary>
            <button aria-current={view === 'books' ? 'page' : undefined} onClick={() => go('books')}><BookOpen size={16} /><span>Books</span>{rootBooks.length > 0 && <small>{rootBooks.length}</small>}</button>
            <button aria-current={view === 'graph' ? 'page' : undefined} onClick={() => go('graph')}><Waypoints size={16} /><span>Graph</span></button>
            <button aria-current={view === 'trash' ? 'page' : undefined} onClick={() => go('trash')}><Trash2 size={16} /><span>Trash</span>{notes.filter((note) => Boolean(note.deletedAt) && (!note.trashRootId || note.trashRootId === note.id)).length > 0 && <small>{notes.filter((note) => Boolean(note.deletedAt) && (!note.trashRootId || note.trashRootId === note.id)).length}</small>}</button>
          </details>
          <details className="sidebar-nav-group">
            <summary className="sidebar-nav-heading">Build & study</summary>
            <button aria-current={view === 'git' ? 'page' : undefined} onClick={() => go('git')}><GitBranch size={16} /><span>Source control</span></button>
            <button aria-current={view === 'pipelines' ? 'page' : undefined} onClick={() => go('pipelines')}><Code2 size={16} /><span>Pipelines</span></button>
            <button aria-current={view === 'study' ? 'page' : undefined} onClick={() => go('study')}><Sparkles size={16} /><span>Study</span></button>
            <button aria-current={view === 'solutions' ? 'page' : undefined} onClick={() => go('solutions')}><span className="sidebar-tool-symbol">∑</span><span>Solutions</span></button>
          </details>
        </nav>
        <details className="sidebar-fold">
          <summary>Tasks for today</summary>
        <section className="sidebar-today" aria-label="Tasks for today">
          <div className="sidebar-section-heading">
            <span>{pickedDay === today ? 'Today’s tasks' : new Date(`${pickedDay}T00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <button type="button" onClick={() => go('today')}>View</button>
          </div>
          {pickedDay !== today && <button type="button" className="sidebar-day-reset" onClick={() => setPickedDay(today)}>← Back to today</button>}
          {dayTasks.filter((task) => task.properties?.status !== 'Done').slice(0, 4).map((task) => (
            <div className="sidebar-task" key={task.id}>
              <button type="button" className="sidebar-task-check" aria-label={`Complete ${task.title}`} onClick={() => update({ ...task, properties: { ...task.properties, status: 'Done' }, updatedAt: Date.now() })} />
              <button type="button" className="sidebar-task-title" onClick={() => { if (tasksDatabaseNote) { setActiveId(tasksDatabaseNote.id); go('notes') } }}>{task.title || 'Untitled task'}</button>
            </div>
          ))}
          {!dayTasks.some((task) => task.properties?.status !== 'Done') && <p className="sidebar-empty">{pickedDay === today ? 'Nothing scheduled. Add a task below.' : 'Nothing scheduled for this day.'}</p>}
          <QuickTask label="Add a task…" extra={{ date: pickedDay === today ? today : pickedDay }} onAdd={quickAddTask} />
        </section>
        </details>
        <details className="sidebar-fold">
          <summary>Mini calendar</summary>
        <SidebarCalendar rows={taskRows} selected={pickedDay} onPickDay={setPickedDay} />
        </details>
        </div>
        <details className="sidebar-settings">
          <summary>Preferences</summary>
          <label>Theme<select value={theme} onChange={(event) => { if (isThemePreference(event.target.value)) setTheme(event.target.value) }}><option value="system">System</option><option value="light">White</option><option value="dark">Dark</option></select></label>
          <label>App font<select value={editorFont} onChange={(event) => { if (isEditorFont(event.target.value)) setEditorFont(event.target.value) }}>{FONTS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        </details>
      </aside>
      <main ref={mainRef}>
        {error && <p className="error" role="alert">{error}</p>}
        {view === 'home' ? (
          <Landing
            onStart={() => create(null)}
            onPractice={practise}
            onNotes={notes.some((note) => !note.deletedAt && !note.kind) ? () => go('notes') : undefined}
          />
        ) : view === 'solutions' ? (
          <Suspense fallback={<p>Loading…</p>}>
            <SolutionsView onExit={() => go('notes')} />
          </Suspense>
        ) : view === 'today' ? (
          <section className="today-workspace">
            <header className="workspace-heading">
              <div><p className="workspace-kicker">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1>Today</h1><p>Tasks due today and anything overdue.</p></div>
              <button className="workspace-secondary" type="button" onClick={() => go('calendar')}><CalendarDays size={16} /> Open calendar</button>
            </header>
            <div className="today-task-entry"><QuickTask label="Add a task…  !high  #area  tomorrow" extra={{ date: today }} onAdd={quickAddTask} /></div>
            <div className="today-list">
              {todayTasks.map((task) => (
                <article className="today-task" data-done={task.properties?.status === 'Done'} key={task.id}>
                  <button type="button" className="today-task-check" aria-label={task.properties?.status === 'Done' ? `Reopen ${task.title}` : `Complete ${task.title}`} onClick={() => update({ ...task, properties: { ...task.properties, status: task.properties?.status === 'Done' ? 'Not started' : 'Done' }, updatedAt: Date.now() })}>{task.properties?.status === 'Done' ? <Check size={15} /> : null}</button>
                  <button type="button" className="today-task-open" onClick={() => { if (tasksDatabaseNote) { setActiveId(tasksDatabaseNote.id); go('notes') } }}><strong>{task.title || 'Untitled task'}</strong><span>{task.properties?.date === today ? 'Due today' : `Overdue · ${task.properties?.date}`}</span></button>
                  <span className="today-priority" data-priority={task.properties?.priority}>{task.properties?.priority ?? 'Normal'}</span>
                </article>
              ))}
              {!todayTasks.length && <div className="today-empty"><Check size={20} /><h2>You’re clear for today</h2><p>Add a task, or browse your calendar to plan ahead.</p></div>}
            </div>
            <footer className="today-footer"><span>{todayTasks.filter((task) => task.properties?.status !== 'Done').length} open</span><button type="button" onClick={() => { if (tasksDatabaseNote) { setActiveId(tasksDatabaseNote.id); go('notes') } }}>Open task database <span aria-hidden="true">→</span></button></footer>
          </section>
        ) : view === 'calendar' ? (
          <section className="calendar-workspace"><header className="workspace-heading"><div><p className="workspace-kicker">PLAN YOUR WORK</p><h1>Calendar</h1><p>Drag tasks onto a date, or choose a day in the task table.</p></div></header><CalendarView rows={taskRows} onUpdate={update} /></section>
        ) : view === 'goals' ? (
          <GoalsView tasks={taskRows} onUpdate={update} onAdd={quickAddTask} />
        ) : view === 'graph' ? (
          <Suspense fallback={<p>Loading…</p>}>
            <GraphView notes={notes} onOpen={(id) => { setActiveId(id); go('notes') }} />
          </Suspense>
        ) : view === 'git' ? (
          <HistoryView
            notes={notes}
            pipelines={pipelines}
            onRestoreNote={(note) => update(note)}
            onRestoreBackup={async (backup) => {
              for (const note of backup.notes) services.current?.saver.save(note)
              for (const board of backup.pipelines) services.current?.pipelineSaver.save(board)
              // Wait until everything is written before the page reloads.
              while (services.current?.saver.isBusy() || services.current?.pipelineSaver.isBusy()) await new Promise((done) => setTimeout(done, 100))
            }}
          />
        ) : view === 'trash' ? (
          <section className="trash-workspace">
            <header className="workspace-heading">
              <div><p className="workspace-kicker">RECOVER OR REMOVE</p><h1>Trash</h1><p>Deleted notes, books, databases and their contents stay here until permanently removed.</p></div>
            </header>
            <div className="trash-list">
              {notes.filter((note) => Boolean(note.deletedAt) && (!note.trashRootId || note.trashRootId === note.id)).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)).map((note) => {
                const count = note.trashRootId ? notes.filter((item) => item.trashRootId === note.trashRootId && item.id !== note.id).length : 0
                return <article className="trash-item" key={note.id}>
                  <div className="trash-item-icon">{note.kind === 'book' ? <BookOpen size={17} /> : note.kind === 'database' ? <DatabaseIcon size={17} /> : <FilePlus2 size={17} />}</div>
                  <div className="trash-item-copy"><strong>{note.title || 'Untitled'}</strong><span>{note.kind === 'book' ? 'Book' : note.kind === 'database' ? 'Database' : note.kind === 'database-row' ? 'Database row' : 'Note'}{count ? ` · ${count} items inside` : ''} · {new Date(note.deletedAt ?? 0).toLocaleString()}</span></div>
                  <div className="trash-item-actions">
                    <button type="button" onClick={() => restoreItem(note)}><RotateCcw size={14} /> Restore</button>
                    <button type="button" className="trash-danger" onClick={() => { if (window.confirm(`Permanently delete “${note.title || 'Untitled'}” and its contents?`)) void deletePermanently(note) }}>Delete forever</button>
                  </div>
                </article>
              })}
              {!notes.some((note) => Boolean(note.deletedAt) && (!note.trashRootId || note.trashRootId === note.id)) && <div className="trash-empty"><Trash2 size={24} /><h2>Trash is empty</h2><p>Items you delete will appear here. You can restore them at any time.</p></div>}
            </div>
          </section>
        ) : view === 'books' ? (
          <section className="books-workspace">
            <header className="workspace-heading"><div><p className="workspace-kicker">YOUR LIBRARY</p><h1>Books</h1><p>A book collects pages — and other books — into one volume.</p></div><button className="workspace-primary" type="button" onClick={() => addBook(null)}><Plus size={16} /> New book</button></header>
            <div className="book-grid">{rootBooks.map((book) => {
              const count = notes.filter((note) => note.parentId === book.id && note.kind !== 'database-row' && !note.deletedAt).length
              return <div className="book-item" key={book.id} onContextMenu={openBookMenu(book)}><button type="button" className="book-card" onClick={() => { setActiveId(book.id); go('notes') }}><span className="book-card-icon"><BookOpen size={19} /></span><strong>{book.title}</strong><small>{count} {count === 1 ? 'entry' : 'entries'}</small><span className="book-card-arrow">→</span></button><button type="button" className="book-trash" aria-label={`Move ${book.title} to Trash`} onClick={() => trashItem(book)}><Trash2 size={14} /> Move to Trash</button></div>
            })}{!rootBooks.length && <div className="books-empty"><BookOpen size={22} /><h2>Your library is ready</h2><p>Create a book to collect pages, chapters, and code notes in one place.</p><button className="workspace-primary" type="button" onClick={() => addBook(null)}><Plus size={16} /> Create your first book</button></div>}</div>
          {bookMenu}
          </section>
        ) : view === 'study' ? (
          <StudyView
            todos={notes.filter((note) => !note.deletedAt && note.kind === 'database-row' && note.databaseId === tasksDatabase()?.id)}
            onOpenPipelines={() => go('pipelines')}
            initialTab={studyTab}
            onUpdate={update}
            onAddTodo={(title) => addTodos([{ title }])}
            onOpenTasks={() => { const tasks = tasksDatabase(); if (tasks) { setActiveId(tasks.id); go('notes') } }}
          />
        ) : view === 'pipelines' ? (
          <>
            <div className="pipeline-page-header">
              <div>
                <h1>Pipelines</h1>
                <p>Connect cards to generate content and turn it into notes.</p>
              </div>
              <div className="pipeline-board-controls">
                <label>
                  Pipeline
                  <select
                    aria-label="Select pipeline"
                    value={activePipeline?.id ?? ''}
                    onChange={(event) => {
                      setActivePipelineId(event.target.value)
                      setFocusedPipelineCard(null)
                    }}
                  >
                    {pipelines.map((item) => <option key={item.id} value={item.id}>{item.name || 'Untitled pipeline'}</option>)}
                  </select>
                </label>
                {activePipeline && (
                  <label>
                    Name
                    <input
                      aria-label="Pipeline name"
                      value={activePipeline.name}
                      onChange={(event) => savePipelineBoard({ ...activePipeline, name: event.target.value })}
                    />
                  </label>
                )}
                <button type="button" onClick={createPipeline}>New pipeline</button>
              </div>
            </div>
            {activePipeline && (
              <PipelineCanvas
                pipeline={activePipeline}
                notes={notes.filter((note) => !note.deletedAt && !note.kind).map((note) => ({ id: note.id, title: note.title }))}
                focusedCardId={focusedPipelineCard}
                onChange={(next) => updatePipelineData(activePipeline.id, () => next)}
                onRunCard={(cardId) => { void runPipelineCard(cardId, activePipeline.id) }}
                onOpenStudy={(tab) => { setStudyTab(tab); go('study') }}
                onOpenNote={(noteId) => { setActiveId(noteId); go('notes') }}
              />
            )}
          </>
        ) : active?.kind === 'database' ? (
          <DatabaseView
            database={active}
            rows={notes.filter((note) => note.databaseId === active.id && !note.deletedAt)}
            trashedRows={notes.filter((note) => note.databaseId === active.id && Boolean(note.deletedAt))}
            onUpdate={update}
            onAddRow={() => addRow(active.id, false)}
            onQuickAdd={(title, properties) => {
              const row = { ...blank(active.id, title), kind: 'database-row' as const, databaseId: active.id, properties: { area: 'General', status: 'Not started', priority: 'Normal', ...properties } }
              saveCapture([row])
            }}
            onTrashRow={trashRow}
            onRestoreRow={restoreRow}
            onDeleteRow={deleteRowPermanently}
            onImport={([head, ...body]) => {
              const props = [...(active.databaseProperties ?? (active.databaseType === 'tasks' ? TASK_PROPERTIES : BASE_PROPERTIES))]
              const keys = head.slice(1).map((name) => {
                let found = props.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())
                if (!found) props.push((found = { key: crypto.randomUUID(), name: name.trim() || 'Column', type: 'text' }))
                return found.key
              })
              update({ ...active, databaseProperties: props, updatedAt: Date.now() })
              saveCapture(body.map((cells) => ({
                ...blank(active.id, cells[0] || 'Untitled'), kind: 'database-row' as const, databaseId: active.id,
                properties: Object.fromEntries(keys.map((key, i) => [key, cells[i + 1] ?? ''])),
              })))
            }}
            onAddProperty={(property) => update({
              ...active,
              databaseProperties: [...(active.databaseProperties ?? (active.databaseType === 'tasks' ? TASK_PROPERTIES : BASE_PROPERTIES)), property],
              updatedAt: Date.now(),
            })}
          />
        ) : active ? (
          <section className="page-workspace">
            <nav className="trail" aria-label="Breadcrumb">
              {trail.map((n) => <button key={n.id} onClick={() => setActiveId(n.id)}>{n.title}</button>)}
            </nav>
            <header className="page-heading">
              <p className="workspace-kicker">{active.kind === 'book' ? 'BOOK' : 'PAGE'} <span>·</span> Updated {new Date(active.updatedAt).toLocaleDateString()}</p>
              <h1><input aria-label="Page title" value={active.title} onChange={(event) => renameActive(event.target.value)} onBlur={() => { if (!active.title.trim()) renameActive('Untitled') }} /></h1>
              {active.kind === 'book' && <p className="page-heading-subtitle">A collection of {bookChildren.length} {bookChildren.length === 1 ? 'entry' : 'entries'} — {bookPages.length} {bookPages.length === 1 ? 'page' : 'pages'}, {childBooks.length} {childBooks.length === 1 ? 'book' : 'books'}.</p>}
            </header>
            {active.kind === 'book' && <section className="book-contents"><div className="book-contents-heading"><div><h2>Inside this book</h2><p>Keep chapters, notes and smaller books together.</p></div><div className="book-contents-actions"><button className="workspace-secondary" type="button" onClick={() => create(active.id)}><Plus size={15} /> Add page</button><button className="workspace-secondary" type="button" onClick={() => addBook(active.id)}><BookOpen size={15} /> Add book</button></div></div>
              {childBooks.length > 0 && <div className="book-page-list" data-group="books">{childBooks.map((book) => <button type="button" key={book.id} onClick={() => { setActiveId(book.id); go('notes') }}><BookOpen size={15} /><span>{book.title}</span><small>Book →</small></button>)}</div>}
              <div className="book-page-list">{bookPages.map((page) => <button type="button" key={page.id} onClick={() => { setActiveId(page.id); go('notes') }}><FilePlus2 size={15} /><span>{page.title}</span><small>Open page →</small></button>)}{!bookPages.length && !childBooks.length && <p className="book-pages-empty">This book is empty. Add a page or another book to start the first chapter.</p>}</div>
            </section>}
            <button type="button" className="note-trash" onClick={() => trashItem(active)}><Trash2 size={15} /> Move to Trash</button>
            <ExportNote title={active.title} content={active.content} pages={active.kind === 'book' ? pagesUnder(active.id) : undefined} />
            <Editor key={active.id} pageId={active.id} content={visiblePageBody(active)} onChange={change} />
          </section>
        ) : null}
        {view === 'notes' && active?.taggedNoteId && (
          <section className="note-tag-reference" aria-label="Tagged note">
            <span>Tagged to</span>
            {taggedNote
              ? <button className="page-link" type="button" onClick={() => setActiveId(taggedNote.id)}>{taggedNote.title}</button>
              : <span>Note unavailable</span>}
          </section>
        )}
        {view === 'notes' && backlinks.length > 0 && (
          <section className="backlinks">
            <p className="section">Linked from</p>
            {backlinks.map((n) => <button key={n.id} className="page-link" onClick={() => setActiveId(n.id)}>{n.title}</button>)}
          </section>
        )}
      </main>
      {confirming && active && (
        <div className="overlay">
          <div className="math-dialog" role="alertdialog" aria-label="Delete note">
            <p>Delete "{active.title}"? You can restore it from Trash.</p>
            <button onClick={remove}>Move to Trash</button>{' '}
            <button autoFocus onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      {palette && (
        <Palette
          notes={notes.filter((note) => !note.deletedAt && note.kind !== 'database-row')}
          search={(q) => services.current?.search.query(q) ?? []}
          onOpen={(id) => { setActiveId(id); go('notes') }}
          onNew={() => create(null)}
          onDelete={() => setConfirming(true)}
          onClose={() => setPalette(false)}
          onGo={(target) => go(target)}
          currentView={view}
        />
      )}
      <QuickCapture notes={notes} disabled={!services.current} onSave={saveCapture} />
    </div>
    </PagesContext.Provider>
  )
}
