import { useState } from 'react'
import type { Note } from '../storage/types'
import { QuickTask, type QuickAdd } from '../ui/QuickTask.tsx'
import { goalProgress, loadGoals, saveGoals, type Goal } from './store'

interface Props { tasks: Note[]; onUpdate: (note: Note) => void; onAdd: QuickAdd }

export function GoalsView({ tasks, onUpdate, onAdd }: Props) {
  const [goals, setGoals] = useState(loadGoals)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [deleting, setDeleting] = useState('')
  const change = (next: Goal[]) => { saveGoals(next); setGoals(next) }
  const set = (task: Note, properties: Record<string, string>) =>
    onUpdate({ ...task, properties: { ...task.properties, ...properties }, updatedAt: Date.now() })
  const free = tasks.filter((task) => task.properties?.status !== 'Done' && !goals.some((goal) => goal.id === task.properties?.goal))

  return (
    <section className="goals-view">
      <header className="workspace-heading"><div><p className="workspace-kicker">WHAT YOU ARE WORKING TOWARDS</p><h1>Goals</h1><p>Break a goal into small tasks. Tick them and watch the bar fill.</p></div></header>
      <form className="goal-new" onSubmit={(event) => {
        event.preventDefault()
        if (!title.trim()) return
        change([...goals, { id: crypto.randomUUID(), title: title.trim(), due }])
        setTitle(''); setDue('')
      }}>
        <input aria-label="New goal" placeholder="A goal, for example: finish algebra before mocks" value={title} onChange={(event) => setTitle(event.target.value)} />
        <input type="date" aria-label="Goal date" value={due} onChange={(event) => setDue(event.target.value)} />
        <button type="submit" disabled={!title.trim()}>Add goal</button>
      </form>
      {!goals.length && <p className="goal-empty">No goals yet. Write one above.</p>}
      {goals.map((goal) => {
        const progress = goalProgress(tasks, goal.id)
        return (
          <article className="goal-card" key={goal.id} data-done={progress.percent === 100}>
            <header>
              <input aria-label="Goal title" value={goal.title} onChange={(event) => change(goals.map((item) => item.id === goal.id ? { ...item, title: event.target.value } : item))} />
              <strong>{progress.percent}%</strong>
            </header>
            <progress max={100} value={progress.percent} aria-label={`Progress of ${goal.title}`} />
            <small>{progress.done} of {progress.tasks.length} tasks done{goal.due && ` · by ${new Date(`${goal.due}T00:00`).toLocaleDateString()}`}</small>
            {progress.tasks.map((task) => (
              <div className="goal-task" key={task.id}>
                <label><input type="checkbox" checked={task.properties?.status === 'Done'} onChange={(event) => set(task, { status: event.target.checked ? 'Done' : 'Not started' })} /><span>{task.title}</span></label>
                <button type="button" aria-label={`Remove ${task.title} from this goal`} onClick={() => set(task, { goal: '' })}>×</button>
              </div>
            ))}
            <QuickTask label="Add a step…" extra={{ goal: goal.id }} onAdd={onAdd} />
            <footer>
              {free.length > 0 && (
                <select aria-label="Add an existing task" value="" onChange={(event) => { const task = free.find((item) => item.id === event.target.value); if (task) set(task, { goal: goal.id }) }}>
                  <option value="">Add an existing task…</option>
                  {free.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
                </select>
              )}
              {deleting === goal.id
                ? <span>Delete this goal? Its tasks stay. <button type="button" onClick={() => change(goals.filter((item) => item.id !== goal.id))}>Yes</button> <button type="button" onClick={() => setDeleting('')}>No</button></span>
                : <button type="button" onClick={() => setDeleting(goal.id)}>Delete goal</button>}
            </footer>
          </article>
        )
      })}
    </section>
  )
}
