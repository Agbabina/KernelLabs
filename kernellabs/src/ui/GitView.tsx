import { useEffect, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { GitBranch, GitCommitHorizontal, RefreshCw, Save } from 'lucide-react'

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
  files: GitFile[]
  commits: GitCommit[]
}

const fallback: GitState = {
  branch: 'main',
  files: [],
  commits: [],
}

export function GitView() {
  const [state, setState] = useState<GitState>(fallback)
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [repoPath, setRepoPath] = useState(() => localStorage.getItem('kernellabs.gitRepo') ?? '')

  async function refresh(path = repoPath) {
    if (!isTauri()) {
      setNotice('Live repository status is available in the desktop app. Enter a repository folder here to use the same workspace there.')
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

  function connectRepository(event: React.FormEvent) {
    event.preventDefault()
    localStorage.setItem('kernellabs.gitRepo', repoPath.trim())
    void refresh(repoPath)
  }

  async function commit() {
    const text = message.trim()
    if (!text || busy) return
    setBusy(true)
    try {
      const output = await invoke<string>('git_commit', { message: text, repoPath: repoPath.trim() || null })
      setMessage('')
      setNotice(output)
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="git-view" aria-label="Git repository">
      <header className="git-header">
        <div>
          <p className="git-eyebrow">SOURCE CONTROL</p>
          <h1><GitBranch size={20} /> {state.branch || 'Repository'}</h1>
        </div>
        <button type="button" className="git-refresh" onClick={() => void refresh()} disabled={busy}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      <form className="git-repository-form" onSubmit={connectRepository}>
        <label htmlFor="git-repository-path">Repository folder</label>
        <input id="git-repository-path" value={repoPath} onChange={(event) => setRepoPath(event.target.value)} placeholder="Leave blank to use the app’s current folder" />
        <button type="submit" disabled={busy}>Open repository</button>
      </form>

      {notice && <p className="git-notice" role="status">{notice}</p>}

      <div className="git-layout">
        <aside className="git-changes">
          <div className="git-section-heading">
            <strong>Changes</strong>
            <span>{state.files.length}</span>
          </div>
          {state.files.map((file) => (
            <div className="git-file" key={file.path}>
              <span data-status={file.status}>{file.status}</span>
              <strong>{file.path}</strong>
            </div>
          ))}
          {!state.files.length && <p className="git-empty">Working tree is clean.</p>}
          <form className="git-commit-box" onSubmit={(event) => { event.preventDefault(); void commit() }}>
            <textarea
              aria-label="Commit message"
              placeholder="Commit message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={3}
            />
            <button type="submit" disabled={!message.trim() || busy}>
              <Save size={15} /> Commit all changes
            </button>
          </form>
        </aside>

        <div className="git-history">
          <div className="git-section-heading">
            <strong>Recent commits</strong>
            <span>{state.commits.length}</span>
          </div>
          <div className="git-graph">
            {state.commits.map((commit) => (
              <article className="git-commit" key={commit.hash}>
                <GitCommitHorizontal size={18} />
                <div>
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
