import katex from 'katex'
import { CircleHelp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { alignCheckStates, createEmptyProblem, listFromText, normalizeProblem, type ProblemData } from './problemData'

const LATEX_PARTS = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+\$|\\\([\s\S]+?\\\))/g

function renderProblemText(text: string): ReactNode {
  return text.split(LATEX_PARTS).map((part, index) => {
    const isMath = part.startsWith('$$') || part.startsWith('\\[') ||
      part.startsWith('$') || part.startsWith('\\(')
    if (!isMath) return <span key={index}>{part}</span>

    const display = part.startsWith('$$') || part.startsWith('\\[')
    const latex = display
      ? part.slice(2, -2)
      : part.startsWith('\\(')
        ? part.slice(2, -2)
        : part.slice(1, -1)
    const html = katex.renderToString(latex, { throwOnError: false, displayMode: display })
    return display
      ? <div key={index} className="problem-math-display" dangerouslySetInnerHTML={{ __html: html }} />
      : <span key={index} dangerouslySetInnerHTML={{ __html: html }} />
  })
}

interface ProblemEditorProps {
  problem: ProblemData
  onChange: (patch: Partial<ProblemData>) => void
}

function ProblemEditor({ problem, onChange }: ProblemEditorProps) {
  return (
    <div className="problem-editor">
      <label>
        Problem
        <textarea rows={6} value={problem.statement} onChange={(event) => onChange({ statement: event.target.value })} />
      </label>
      <label>
        Hints (optional, one per line)
        <textarea rows={3} value={problem.hints.join('\n')} onChange={(event) => onChange({ hints: listFromText(event.target.value) })} />
      </label>
      <label>
        Solution (optional)
        <textarea rows={4} value={problem.solution} onChange={(event) => onChange({ solution: event.target.value })} />
      </label>
      <label>
        Proof checklist (optional, one per line)
        <textarea
          rows={3}
          value={problem.checks.join('\n')}
          onChange={(event) => {
            const checks = listFromText(event.target.value)
            onChange({ checks, checkedChecks: alignCheckStates(checks, problem.checkedChecks) })
          }}
        />
      </label>
    </div>
  )
}

function ProblemBlockView({ node, updateAttributes }: NodeViewProps) {
  const problem = normalizeProblem(node.attrs.problem)
  const [editing, setEditing] = useState(() => !problem.statement.trim())
  const [shownHints, setShownHints] = useState(0)
  const [showSolution, setShowSolution] = useState(false)
  const visibleHints = problem.hints.filter((hint) => hint.trim()).slice(0, shownHints)
  const checks = problem.checks
    .map((text, index) => ({ text, checked: problem.checkedChecks[index] ?? false, index }))
    .filter((item) => item.text.trim())
  const hasSolution = Boolean(problem.solution.trim() || checks.length)

  function update(patch: Partial<ProblemData>) {
    updateAttributes({ problem: { ...problem, ...patch } })
  }

  return (
    <NodeViewWrapper className="problem-block">
      <section className="problem-exercise" aria-label="Exercise">
        <header className="problem-header">
          <span className="problem-type">Exercise</span>
          <button type="button" aria-expanded={editing} onClick={() => setEditing((value) => !value)}>
            {editing ? 'Done editing' : 'Edit problem'}
          </button>
        </header>
        {editing && <ProblemEditor problem={problem} onChange={update} />}
        <div className="problem-statement">{renderProblemText(problem.statement || 'Add a problem statement.')}</div>
        <label className="problem-attempt">
          Your proof
          <textarea
            rows={6}
            value={problem.attempt}
            onChange={(event) => update({ attempt: event.target.value })}
            placeholder="Write your proof..."
          />
        </label>
        {visibleHints.map((hint, index) => (
          <aside className="problem-hint" key={`${index}:${hint}`} aria-label={`Hint ${index + 1}`}>
            <strong><CircleHelp size={16} aria-hidden="true" /> Hint {index + 1}</strong>
            <div>{renderProblemText(hint)}</div>
          </aside>
        ))}
        {shownHints < problem.hints.filter((hint) => hint.trim()).length && (
          <button type="button" className="problem-action" onClick={() => setShownHints((count) => count + 1)}>
            Show hint {shownHints + 1}
          </button>
        )}
        {hasSolution && (
          <button type="button" className="problem-action" onClick={() => setShowSolution((value) => !value)}>
            {showSolution ? 'Hide solution' : 'Show solution'}
          </button>
        )}
        {showSolution && hasSolution && (
          <section className="problem-solution" aria-label="Solution">
            <strong>Solution</strong>
            <div>{renderProblemText(problem.solution)}</div>
            {checks.map((check) => (
              <label className="problem-check" key={`${check.index}:${check.text}`}>
                <input
                  type="checkbox"
                  checked={check.checked}
                  onChange={(event) => {
                    const checkedChecks = [...problem.checkedChecks]
                    checkedChecks[check.index] = event.target.checked
                    update({ checkedChecks })
                  }}
                />
                {renderProblemText(check.text)}
              </label>
            ))}
          </section>
        )}
      </section>
    </NodeViewWrapper>
  )
}

export const ProblemBlock = Node.create({
  name: 'problem',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      problem: {
        default: createEmptyProblem(),
        parseHTML: (element) => {
          const value = element.getAttribute('data-problem')
          return value ? JSON.parse(value) : createEmptyProblem()
        },
        renderHTML: (attributes) => ({ 'data-problem': JSON.stringify(attributes.problem) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-problem-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-problem-block': '' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ProblemBlockView)
  },
})
