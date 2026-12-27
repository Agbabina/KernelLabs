import { useEffect, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { ArrowDown, ArrowUp, FileText, GitBranch, GitCommitHorizontal, Plus, RefreshCw, RotateCcw, Save } from 'lucide-react'
import { fadeUp, staggerIn } from './motion'

interface GitFile {
  status: string
  path: string
}

interface GitCommit {
  hash: string
  author: string
  subject: string
  relativeTime: string
}

interface GitState {
  branch: string
  upstream?: string
  ahead?: number
  behind?: number
  files: GitFile[]
  commits: GitCommit[]
}

const fallback: GitState = {
  branch: 'main',
  files: [],
  commits: [],
}

const badgeFor = (status: string) => {
  const code = status.replace(/\s/g, '')
  if (code === '??') return { letter: '?', kind: 'untracked', label: 'Untracked' }
  if (code.includes('A')) return { letter: 'A', kind: 'added', label: 'Added' }
  if (code.includes('D')) return { letter: 'D', kind: 'deleted', label: 'Deleted' }
  if (code.includes('R')) return { letter: 'R', kind: 'renamed', label: 'Renamed' }
  if (code.includes('C')) return { letter: 'C', kind: 'copied', label: 'Copied' }
  return { letter: 'M', kind: 'modified', label: 'Modified' }
}

const isStaged = (status: string) => {
  const x = status[0]
  return x !== ' ' && x !== '?'
}

export function GitView() {
  const [state, setState] = useState<GitState>(fallback)
  const [commitText, setCommitText] = useState('')
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [repoPath, setRepoPath] = useState(() => localStorage.getItem('kernellabs.gitRepo') ?? '')
  const desktop = isTauri()

  async function refresh(path = repoPath) {
    if (!desktop) {
      setNotice('Live repository status runs in the desktop app. Enter a repository folder here to use the same workspace there.')
      return
    }
    setBusy(true)
    try {
      const next = await invoke<GitState>('git_status', { repoPath: path.trim() || null })
      setState(next)
      setNotice('')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void refresh(repoPath)
  }, [])

  useEffect(() => {
    fadeUp('.git-view')
    staggerIn('.git-file')
  }, [state])

  function connectRepository(event: React.FormEvent) {
    event.preventDefault()
    localStorage.setItem('kernellabs.gitRepo', repoPath.trim())
    void refresh(repoPath)
  }

  async function run(command: 'git_commit' | 'git_pull' | 'git_push', payload: Record<string, unknown> = {}) {
    setBusy(true)
    setStatus('')
    try {
      const output = await invoke<string>(command, { ...payload, repoPath: repoPath.trim() || null })
      setStatus(output)
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function commit() {
    const text = commitText.trim()
    if (!text || busy) return
    await run('git_commit', { message: text })
    setCommitText('')
  }

  async function stageFile(file: GitFile) {
    setBusy(true)
    try {
      await invoke<string>('git_stage_file', { path: file.path, repoPath: repoPath.trim() || null })
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function discardFile(file: GitFile) {
    const badge = badgeFor(file.status)
    if (!window.confirm(`Discard local changes to “${file.path}”? This cannot be undone.`)) return
    setBusy(true)
    try {
      await invoke<string>('git_discard_file', { path: file.path, untracked: badge.kind === 'untracked', repoPath: repoPath.trim() || null })
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const staged = state.files.filter((file) => isStaged(file.status))
  const unstaged = state.files.filter((file) => !isStaged(file.status))

  const fileRow = (file: GitFile) => {
    const badge = badgeFor(file.status)
    const folder = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/') + 1) : ''
    const name = file.path.slice(folder.length)
    return (
      <div className="git-file" key={file.path} data-kind={badge.kind}>
        <span className="git-file-badge" data-kind={badge.kind} title={badge.label}>{badge.letter}</span>
        <FileText size={14} className="git-file-icon" />
        <span className="git-file-path"><span className="git-file-folder">{folder}</span><strong>{name}</strong></span>
        <span className="git-file-actions">
          {!isStaged(file.status) && <button type="button" title="Stage file" aria-label={`Stage ${file.path}`} onClick={() => void stageFile(file)}><Plus size={13} /></button>}
          <button type="button" title="Discard changes" aria-label={`Discard changes to ${file.path}`} onClick={() => void discardFile(file)}><RotateCcw size={13} /></button>
        </span>
      </div>
    )
  }

  return (
    <section className="git-view" aria-label="Git repository">
      <header className="git-header">
        <div className="git-header-title">
          <p className="git-eyebrow">SOURCE CONTROL</p>
          <h1><GitBranch size={20} /> {state.branch || 'Repository'}</h1>
          {desktop && state.upstream && (
            <div className="git-sync-chips">
              {state.behind ? <span className="git-chip" data-way="behind"><ArrowDown size={12} /> {state.behind} behind</span> : null}
              {state.ahead ? <span className="git-chip" data-way="ahead"><ArrowUp size={12} /> {state.ahead} ahead</span> : null}
              {!state.ahead && !state.behind && <span className="git-chip">in sync</span>}
            </div>
          )}
        </div>
        <div className="git-header-actions">
          <button type="button" className="git-refresh" onClick={() => void refresh()} disabled={busy} title="Refresh status"><RefreshCw size={15} /> Refresh</button>
          {desktop && (
            <>
              <button type="button" className="git-sync" onClick={() => void run('git_pull')} disabled={busy} title="Pull from remote"><ArrowDown size={15} /> Pull</button>
              <button type="button" className="git-sync" onClick={() => void run('git_push')} disabled={busy} title="Push to remote"><ArrowUp size={15} /> Push</button>
            </>
          )}
        </div>
      </header>

      <form className="git-repository-form" onSubmit={connectRepository}>
        <label htmlFor="git-repository-path">Repository folder</label>
        <input id="git-repository-path" value={repoPath} onChange={(event) => setRepoPath(event.target.value)} placeholder="Leave blank to use the app’s current folder" />
        <button type="submit" disabled={busy}>Open repository</button>
      </form>

      {notice && <p className="git-notice" role="status">{notice}</p>}
      {status && <p className="git-status" role="status">{status}</p>}

      <div className="git-layout">
        <aside className="git-changes">
          <div className="git-section-heading">
            <strong>Changes</strong>
            {state.files.length > 0 && <span>{state.files.length}</span>}
          </div>

          {!desktop && (
            <p className="git-browser-hint">
              Source control needs the desktop build. The repository folder you set here is remembered and used there.
            </p>
          )}

          {staged.length > 0 && (
            <>
              <p className="git-group-label">Staged ({staged.length})</p>
              {staged.map(fileRow)}
            </>
          )}
          {unstaged.length > 0 && (
            <>
              <p className="git-group-label">{staged.length ? 'Unstaged' : 'Files'} ({unstaged.length})</p>
              {unstaged.map(fileRow)}
            </>
          )}
          {!state.files.length && <p className="git-empty">{desktop ? 'Working tree is clean.' : 'No changes to show yet.'}</p>}

          <form className="git-commit-box" onSubmit={(event) => { event.preventDefault(); void commit() }}>
            <textarea
              aria-label="Commit message"
              placeholder={state.files.length ? 'Commit message — describe the change' : 'Stage changes first to commit'}
              value={commitText}
              onChange={(event) => setCommitText(event.target.value)}
              rows={3}
            />
            <button type="submit" disabled={!commitText.trim() || busy || !state.files.length}>
              <Save size={15} /> Commit all changes
            </button>
          </form>
        </aside>

        <div className="git-history">
          <div className="git-section-heading">
            <strong>Recent commits</strong>
            {state.commits.length > 0 && <span>{state.commits.length}</span>}
          </div>
          <div className="git-graph">
            {state.commits.map((commit, index) => (
              <article className="git-commit" key={commit.hash} data-last={index === state.commits.length - 1 || undefined}>
                <span className="git-commit-dot"><GitCommitHorizontal size={18} /></span>
                <div className="git-commit-body">
                  <strong>{commit.subject}</strong>
                  <small>{commit.author} · {commit.relativeTime}</small>
                </div>
                <code>{commit.hash}</code>
              </article>
            ))}
            {!state.commits.length && <p className="git-empty">No commit history available.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}
