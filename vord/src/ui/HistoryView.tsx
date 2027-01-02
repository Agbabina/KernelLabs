import { savedBackups } from '../study/autoBackup'
import { useEffect, useState } from 'react'
import { changesBetween, type Change } from '../history/diff'
import { loadCommits, makeBackup, readBackup, restoreExtras, saveCommit, type Backup, type Commit } from '../history/store'
import type { PipelineBoard } from '../pipelines/types'
import { downloadFile } from '../solutions/share'
import type { Note } from '../storage/types'

interface Props {
  notes: Note[]
  pipelines: PipelineBoard[]
  onRestoreNote: (note: Note) => void
  onRestoreBackup: (backup: Backup) => Promise<void>
}

function Changes({ changes, action }: { changes: Change[]; action?: (change: Change) => React.ReactNode }) {
  return changes.map((change) => (
    <details className="history-change" key={change.id}>
      <summary><span data-kind={change.kind}>{change.kind}</span> {change.title || 'Untitled'}{action?.(change)}</summary>
      <pre>{change.lines.map((line, i) => <div key={i} data-line={line.kind}>{line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '- ' : '  '}{line.text}</div>)}</pre>
    </details>
  ))
}

export function HistoryView({ notes, pipelines, onRestoreNote, onRestoreBackup }: Props) {
  const [commits, setCommits] = useState<Commit[] | null>(null)
  const [message, setMessage] = useState('')
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')
  const fail = (e: unknown) => setNotice(e instanceof Error ? e.message : String(e))

  useEffect(() => { loadCommits().then(setCommits, fail) }, [])

  const pending = commits ? changesBetween(commits[0]?.notes ?? [], notes) : []
  const open = commits?.find((c) => c.id === openId)
  const openIndex = commits?.findIndex((c) => c.id === openId) ?? -1

  function commit(event: React.FormEvent) {
    event.preventDefault()
    if (!message.trim() || !pending.length) return
    saveCommit(message.trim(), notes).then((saved) => {
      setCommits((all) => [saved, ...(all ?? [])])
      setMessage('')
      setNotice('Saved.')
    }, fail)
  }

  async function download() {
    const day = new Date().toISOString().slice(0, 10)
    downloadFile(new File([JSON.stringify(await makeBackup(notes, pipelines))], `vord-backup-${day}.json`, { type: 'application/json' }))
    setNotice('Backup downloaded. Keep it somewhere safe.')
  }

  async function restore(file: File) {
    const backup = readBackup(await file.text())
    if (!window.confirm(`Bring back ${backup.notes.length} pages from this file? Pages with the same identity are replaced.`)) return
    await onRestoreBackup(backup)
    await restoreExtras(backup)
    location.reload()
  }

  function restoreNote(id: string) {
    const old = open?.notes.find((n) => n.id === id)
    if (!old || !window.confirm(`Put “${old.title}” back to how it was in this save?`)) return
    onRestoreNote({ ...old, deletedAt: undefined, updatedAt: Date.now() })
    setNotice(`Restored “${old.title}”.`)
  }

  return (
    <section className="history-view" aria-label="Source control">
      <header>
        <h1>Source control</h1>
        <p>Save versions of your notes, see what changed, and bring old ones back.</p>
        <div className="history-actions">
          <button type="button" onClick={() => void download().catch(fail)}>Download backup</button>
          <button type="button" onClick={() => void savedBackups().then(([last]) => {
            if (!last) return window.alert('No automatic backup yet.')
            downloadFile(new File([last.json], `vord-auto-backup-${new Date(last.at).toISOString().slice(0, 10)}.json`, { type: 'application/json' }))
          }).catch(fail)}>Download latest auto backup</button>
          <label>Restore from file
            <input type="file" accept="application/json,.json" onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) restore(file).catch(fail)
            }} />
          </label>
        </div>
      </header>
      {notice && <p role="status">{notice}</p>}

      <h2>Changes since your last save ({pending.length})</h2>
      <form className="quick-task" onSubmit={commit}>
        <input aria-label="Commit message" placeholder="What did you change?" value={message} onChange={(e) => setMessage(e.target.value)} />
        <button type="submit" disabled={!message.trim() || !pending.length}>Commit</button>
      </form>
      <Changes changes={pending} />

      <h2>History</h2>
      {commits?.map((c) => (
        <button type="button" className="history-commit" aria-pressed={openId === c.id} key={c.id} onClick={() => setOpenId(openId === c.id ? '' : c.id)}>
          <strong>{c.message}</strong><small>{new Date(c.time).toLocaleString()}</small>
        </button>
      ))}
      {commits && !commits.length && <p>No saves yet.</p>}
      {open && (
        <>
          <h2>Changed in “{open.message}”</h2>
          <Changes
            changes={changesBetween(commits![openIndex + 1]?.notes ?? [], open.notes)}
            action={(change) => change.kind === 'deleted' ? null : <button type="button" onClick={(e) => { e.preventDefault(); restoreNote(change.id) }}>Restore this version</button>}
          />
        </>
      )}
    </section>
  )
}
