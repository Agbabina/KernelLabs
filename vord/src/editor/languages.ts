import { javascript } from '@codemirror/lang-javascript'
import { LanguageDescription, LanguageSupport, StreamLanguage, type StreamParser } from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { normalizeCodeLanguage } from './codeTools'

const GIT_COMMANDS = /^(add|am|apply|bisect|blame|branch|checkout|cherry-pick|clean|clone|commit|config|describe|diff|fetch|grep|init|log|merge|mv|pull|push|rebase|reflog|remote|reset|restore|revert|rm|show|stash|status|submodule|switch|tag|worktree)\b/

/** Git terminal sessions, commit diffs and config files. */
export const gitParser: StreamParser<{ command: boolean }> = {
  name: 'git',
  startState: () => ({ command: false }),
  token(stream, state) {
    if (stream.sol()) {
      state.command = false
      if (stream.match(/^(diff --git|index |\+\+\+ |--- ).*/)) return 'meta'
      if (stream.match(/^@@.*?@@/)) return 'meta'
      if (stream.match(/^\+.*/)) return 'inserted'
      if (stream.match(/^-.*/)) return 'deleted'
      if (stream.match(/^\s*\[[^\]]*\]\s*$/)) return 'heading'
    }
    if (stream.eatSpace()) return null
    if (stream.match(/^#.*/)) return 'comment'
    if (stream.match(/^\$(?=\s)/)) return 'meta'
    if (stream.match(/^git\b/)) { state.command = true; return 'keyword' }
    if (state.command && stream.match(GIT_COMMANDS)) { state.command = false; return 'def' }
    if (stream.match(/^"(\\.|[^"\\])*"?/) || stream.match(/^'[^']*'?/)) return 'string'
    if (stream.match(/^--?[A-Za-z][\w-]*/)) return 'attribute'
    if (stream.match(/^(HEAD([~^]\d*)*|origin(\/[\w./-]+)?)/)) return 'variableName.special'
    if (stream.match(/^[0-9a-f]{7,40}\b/)) return 'number'
    if (!stream.match(/^[\w./]+/)) stream.next()
    return null
  },
}

const git = LanguageDescription.of({
  name: 'Git',
  alias: ['gitconfig', 'gitcommit', 'gitignore'],
  support: new LanguageSupport(StreamLanguage.define(gitParser)),
})

// JSX is enabled so React snippets parse under the JavaScript/TypeScript names.
const jsx = [
  LanguageDescription.of({ name: 'JavaScript', alias: ['js', 'jsx'], support: javascript({ jsx: true }) }),
  LanguageDescription.of({ name: 'TypeScript', alias: ['ts', 'tsx'], support: javascript({ typescript: true, jsx: true }) }),
]

const ALL = [...jsx, git, ...languages.filter((item) => !['JavaScript', 'TypeScript', 'JSX', 'TSX'].includes(item.name))]

// C and C++ share one id, so list them once.
export const LANGUAGE_OPTIONS = ALL
  .filter((item) => item.name !== 'C')
  .map((item) => ({ id: normalizeCodeLanguage(item.name), label: item.name === 'C++' ? 'C / C++' : item.name }))
  .sort((a, b) => a.label.localeCompare(b.label))

export function findLanguage(language: string): LanguageDescription | null {
  const id = normalizeCodeLanguage(language)
  if (!id) return null
  // Octave is the CodeMirror mode used for MATLAB syntax. Do not call
  // findLanguage('octave') here: normalizeCodeLanguage maps octave -> matlab.
  if (id === 'matlab') return LanguageDescription.matchLanguageName(ALL, 'octave', false)
  return ALL.find((item) => normalizeCodeLanguage(item.name) === id)
    ?? LanguageDescription.matchLanguageName(ALL, id, false)
}
