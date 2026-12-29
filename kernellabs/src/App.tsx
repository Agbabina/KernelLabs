import type { JSONContent } from '@tiptap/core'
import { Database, FilePlus2, GraduationCap, Home, PanelLeftClose, PanelLeftOpen, Search, Workflow } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
import { reconcilePageTodos, trashTasksFromPage } from './storage/todoAutomation'
import { docText, docTitle } from './storage/text'
import { findTags } from './editor/tags'
import type { DatabaseProperty, Note } from './storage/types'
import { DatabaseView } from './ui/DatabaseView'
import { PageTree } from './ui/PageTree'
import { Palette } from './ui/Palette'
import { QuickCapture } from './ui/QuickCapturePanel'
import { createCapturedNote } from './ui/quickCapture'
import { StudyView } from './ui/StudyView'
import { STUDY_FORMAT, isStudyAction, readStudyReply, studyMarkdown, type StudyResult } from './study/outputs'
import { addResult, loadLibrary, saveLibrary } from './study/store'
import { PipelineCanvas } from './pipelines/PipelineCanvas'
import { EMPTY_PIPELINE, cardInputs, resetCardAndDependents, updateCardStatus, type PipelineBoard, type PipelineData } from './pipelines/types'
import { upsertPipelineResult } from './pipelines/results'
import { newNoteContent, noteTitleFor, noteToText } from './pipelines/notes'

const TASK_PROPERTIES: DatabaseProperty[] = [
  { key: 'area', name: 'Area', type: 'area' },
  { key: 'subject', name: 'Subject', type: 'subject' },
  { key: 'status', name: 'Status', type: 'status' },
  { key: 'priority', name: 'Priority', type: 'priority' },
]

const blank = (parentId: string | null = null, title = '', content?: JSONContent): Note => {
  const now = Date.now()
  const first = title ? { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] } : { type: 'paragraph' }
  return { id: crypto.randomUUID(), parentId, title: title || 'Untitled', content: content ?? { type: 'doc', content: [first] }, createdAt: now, updatedAt: now }
}

const databasePage = (title: string, databaseType: 'tasks' | 'table' = 'table'): Note => {
  const page = blank(null, title)
  return { ...page, kind: 'database', databaseType, databaseProperties: TASK_PROPERTIES }
}

type Services = {
  saver: ReturnType<typeof createSaver>
  search: ReturnType<typeof createSearch>
  pipelineSaver: ReturnType<typeof createPipelineSaver>
}
type ThemePreference = 'system' | 'light' | 'dark'
type EditorFont = 'sans' | 'serif' | 'mono'

const isThemePreference = (value: string): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark'
const isEditorFont = (value: string): value is EditorFont =>
  value === 'sans' || value === 'serif' || value === 'mono'

const readTheme = (): ThemePreference => {
  const value = localStorage.getItem('kernellabs.theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}

const readEditorFont = (): EditorFont => {
  const value = localStorage.getItem('kernellabs.editorFont')
  return value === 'serif' || value === 'mono' ? value : 'sans'
}

/** The sidebar shrinks to a rail on small windows until the user expands it. */
const readRail = () => {
  const value = localStorage.getItem('kernellabs.rail')
  return value === null ? window.innerWidth < 720 : value === 'true'
}
const readHomeSeen = () => localStorage.getItem('kernellabs.homeSeen') === '1'

type View = 'home' | 'notes' | 'pipelines' | 'study'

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
    } else if (tasks.databaseType !== 'tasks') {
      tasks = { ...tasks, databaseType: 'tasks' }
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
  const [view, setView] = useState<View>('notes')
  const [rail, setRail] = useState(readRail)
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

  useLayoutEffect(() => {
    document.documentElement.dataset.sidebar = rail ? 'rail' : 'full'
    localStorage.setItem('kernellabs.rail', String(rail))
  }, [rail])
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
      if (!homeSeen && !notes.some((note) => !note.deletedAt && !note.kind)) setView('home')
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
    const existing = notes.find((note) => !note.deletedAt && !note.kind && note.title === problem.title && JSON.stringify(note.content).includes('"problem"'))
    go('notes')
    if (existing) return setActiveId(existing.id)
    setActiveId(add(null, problem.title, practiceNote(problem)))
  }, [notes, add, go])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return
      const key = e.key.toLowerCase()
      if (key === 'k') { e.preventDefault(); e.stopPropagation(); setPalette((p) => !p) }
      if (key === 'n') { e.preventDefault(); create(null) }
      if (key === 's') e.preventDefault() // already saved
      if (key === '\\') { e.preventDefault(); setRail((value) => !value) }
      if (key === 'h' && e.shiftKey) { e.preventDefault(); go('home') }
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

  function trashRow(note: Note) {
    const trashed = { ...note, deletedAt: Date.now(), updatedAt: Date.now() }
    services.current?.saver.save(trashed)
    services.current?.search.remove(note.id)
    setNotes((all) => all.map((item) => item.id === note.id ? trashed : item))
  }

  function restoreRow(note: Note) {
    const { deletedAt: _deletedAt, ...restored } = note
    const activeNote = { ...restored, updatedAt: Date.now() }
    services.current?.saver.save(activeNote)
    services.current?.search.put(activeNote)
    setNotes((all) => all.map((item) => item.id === note.id ? activeNote : item))
  }

  async function deleteRowPermanently(note: Note) {
    setNotes((current) => current.filter((item) => item.id !== note.id))
    await services.current?.saver.remove(note.id)
    services.current?.search.remove(note.id)
  }

  function change(content: JSONContent) {
    if (active) update({ ...active, content, title: docTitle(content), updatedAt: Date.now() }, true)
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
          response = await fetch('http://localhost:8080/api/ai/run', {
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
          throw new Error('AI service unreachable. Check that it is running on localhost:8080.')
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
          latestCard.prompt !== card.prompt ||
          latestCard.action !== card.action ||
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

  async function remove() {
    if (!active) return
    setConfirming(false)
    const taskUpdates = active.kind === 'database' || active.kind === 'database-row'
      ? []
      : trashTasksFromPage(active.id, notes)
    for (const task of taskUpdates) {
      services.current?.saver.save(task)
      services.current?.search.remove(task.id)
    }
    await services.current?.saver.remove(active.id)
    services.current?.search.remove(active.id)
    // Pages inside the deleted one move up a level instead of disappearing.
    const rest = notes
      .filter((n) => n.id !== active.id)
      .map((n) => {
        const updatedTask = taskUpdates.find((task) => task.id === n.id)
        if (updatedTask) return updatedTask
        if (n.parentId !== active.id) return n
        const moved = active.kind === 'database'
          ? { ...n, parentId: active.parentId ?? null, kind: undefined, databaseId: undefined, properties: undefined, updatedAt: Date.now() }
          : { ...n, parentId: active.parentId ?? null, updatedAt: Date.now() }
        services.current?.saver.save(moved)
        return moved
      })
    setNotes(rest)
    if (rest.length) setActiveId(rest[0].id)
    else create(null)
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

  const sidebar =
    <aside aria-label={rail ? 'Sidebar (collapsed)' : undefined}>
      <div className="sidebar-head">
        <button className="brand" onClick={() => go('home')} aria-current={view === 'home' ? 'page' : undefined} title="Vord home (Ctrl+Shift+H)">
          <BrandMark />
          <span className="label">Vord</span>
        </button>
        <button className="rail-toggle" onClick={() => setRail((value) => !value)} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={rail} title="Toggle sidebar (Ctrl+\\)">
          {rail ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>
      <button className="action" onClick={() => setPalette(true)} title="Search and commands (Ctrl+K)"><Search size={16} /><span className="label">Search</span><kbd>Ctrl K</kbd></button>
      <button className="action" onClick={() => create(null)} title="New page (Ctrl+N)"><FilePlus2 size={16} /><span className="label">New page</span><kbd>Ctrl N</kbd></button>
      <button className="action" onClick={addDatabase} title="New database"><Database size={16} /><span className="label">New database</span></button>
      <button className="action" aria-current={view === 'pipelines' ? 'page' : undefined} onClick={() => go('pipelines')} title="Pipelines"><Workflow size={16} /><span className="label">Pipelines</span></button>
      <button className="action" aria-current={view === 'study' ? 'page' : undefined} onClick={() => go('study')} title="Study"><GraduationCap size={16} /><span className="label">Study</span></button>
      <p className="section">Pages</p>
      <nav className="pages-nav" aria-label="Pages">
        <PageTree notes={notes} activeId={view === 'notes' ? activeId : ''} onOpen={(id) => { setActiveId(id); go('notes') }} onAdd={create} />
      </nav>
        <section className="appearance" aria-label="Appearance settings">
          <p className="section">Appearance</p>
          <label>
            Theme
            <select value={theme} onChange={(event) => {
              if (isThemePreference(event.target.value)) setTheme(event.target.value)
            }}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Editor font
            <select value={editorFont} onChange={(event) => {
              if (isEditorFont(event.target.value)) setEditorFont(event.target.value)
            }}>
              <option value="sans">Sans serif</option>
              <option value="serif">Serif</option>
              <option value="mono">Monospace</option>
            </select>
          </label>
        </section>
    </aside>

  return (
    <PagesContext.Provider value={pages}>
    <div className="app">
      {sidebar}
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {view === 'home' ? (
          <Landing
            onStart={() => create(null)}
            onPractice={practise}
            onNotes={notes.some((note) => !note.deletedAt && !note.kind) ? () => go('notes') : undefined}
          />
        ) : view === 'study' ? (
          <StudyView
            todos={notes.filter((note) => !note.deletedAt && note.kind === 'database-row' && note.databaseId === tasksDatabase()?.id)}
            onOpenPipelines={() => go('pipelines')}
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
            onTrashRow={trashRow}
            onRestoreRow={restoreRow}
            onDeleteRow={deleteRowPermanently}
            onAddProperty={(property) => update({
              ...active,
              databaseProperties: [...(active.databaseProperties ?? TASK_PROPERTIES), property],
              updatedAt: Date.now(),
            })}
          />
        ) : active ? (
          <>
            <nav className="trail" aria-label="Breadcrumb">
              {trail.map((n) => <button key={n.id} onClick={() => setActiveId(n.id)}>{n.title}</button>)}
            </nav>
            <Editor key={active.id} pageId={active.id} content={active.content} onChange={change} />
          </>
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
            <p>Delete "{active.title}"? This cannot be undone.</p>
            <button onClick={remove}>Delete</button>{' '}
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
