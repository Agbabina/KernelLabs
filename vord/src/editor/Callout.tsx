import { Node, mergeAttributes, InputRule, wrappingInputRule } from '@tiptap/core'
import {
  BadgeCheck, BookMarked, BookOpen, Bug, ChevronDown, ChevronUp, ChevronsUpDown,
  CircleCheck, CircleHelp, ClipboardList, Info, Landmark, Lightbulb, ListTodo,
  OctagonAlert, Quote, Sigma, Star, TriangleAlert, X,
} from 'lucide-react'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'

export const CALLOUTS = {
  note: { Icon: Info, label: 'Note', color: '#3b82f6' },
  abstract: { Icon: ClipboardList, label: 'Summary', color: '#06b6d4' },
  tip: { Icon: Lightbulb, label: 'Tip', color: '#14b8a6' },
  important: { Icon: Star, label: 'Important', color: '#8b5cf6' },
  success: { Icon: CircleCheck, label: 'Success', color: '#22c55e' },
  question: { Icon: CircleHelp, label: 'Question', color: '#eab308' },
  warning: { Icon: TriangleAlert, label: 'Warning', color: '#f59e0b' },
  danger: { Icon: OctagonAlert, label: 'Danger', color: '#ef4444' },
  bug: { Icon: Bug, label: 'Bug', color: '#ec4899' },
  example: { Icon: BookOpen, label: 'Example', color: '#6366f1' },
  todo: { Icon: ListTodo, label: 'To do', color: '#0ea5e9' },
  quote: { Icon: Quote, label: 'Quote', color: '#8b8b8b' },
  definition: { Icon: BookMarked, label: 'Definition', color: '#6366f1' },
  theorem: { Icon: Landmark, label: 'Theorem', color: '#2f6fd0' },
  proof: { Icon: BadgeCheck, label: 'Proof', color: '#22a06b' },
} as const

const ALIASES: Record<string, keyof typeof CALLOUTS> = {
  info: 'note', summary: 'abstract', tldr: 'abstract', hint: 'tip', check: 'success', done: 'success',
  help: 'question', faq: 'question', caution: 'warning', attention: 'warning', error: 'danger',
  failure: 'danger', fail: 'danger', cite: 'quote',
}

function findCalloutType(type: string): keyof typeof CALLOUTS | null {
  const name = type.toLowerCase()
  return Object.hasOwn(CALLOUTS, name) ? name as keyof typeof CALLOUTS : ALIASES[name] ?? null
}

export type CalloutType = keyof typeof CALLOUTS

export interface CalloutHeader {
  type: CalloutType
  collapsible: boolean
  open: boolean
  title: string
}

export interface CalloutMarkdown extends CalloutHeader {
  body: string[]
  lineEnding?: '\n' | '\r\n'
  trailingNewline?: boolean
}

export function normalizeCalloutType(type: unknown): CalloutType {
  return (typeof type === 'string' && findCalloutType(type)) || 'note'
}

export function parseCalloutHeader(line: string): CalloutHeader | null {
  const match = line.match(/^>\s*\[!(\w+)\]([+-])?\s*(.*)$/)
  if (!match) return null
  const [, rawType, fold, title] = match
  return {
    type: normalizeCalloutType(rawType),
    collapsible: fold !== undefined,
    open: fold !== '-',
    title,
  }
}

export function parseCalloutMarkdown(markdown: string): CalloutMarkdown | null {
  const lineEnding = markdown.includes('\r\n') ? '\r\n' : '\n'
  const trailingNewline = /(?:\r\n|\n|\r)$/.test(markdown)
  const content = trailingNewline ? markdown.replace(/(?:\r\n|\n|\r)$/, '') : markdown
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const header = parseCalloutHeader(lines[0] ?? '')
  if (!header) return null

  const body = lines.slice(1).map((line) => {
    const match = line.match(/^>\s?(.*)$/)
    return match?.[1] ?? null
  })
  if (body.some((line) => line === null)) return null

  return { ...header, body: body as string[], lineEnding, trailingNewline }
}

export function serializeCalloutMarkdown(callout: CalloutMarkdown): string {
  const type = normalizeCalloutType(callout.type)
  const fold = callout.collapsible ? callout.open ? '+' : '-' : ''
  const header = `> [!${type}]${fold}${callout.title ? ` ${callout.title}` : ''}`
  const markdown = [header, ...callout.body.map((line) => `> ${line}`)].join(callout.lineEnding ?? '\n')
  return callout.trailingNewline ? `${markdown}${callout.lineEnding ?? '\n'}` : markdown
}

export function CalloutView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const type = normalizeCalloutType(node.attrs.type)
  const meta = CALLOUTS[type]
  const Icon = meta.Icon
  const collapsible = Boolean(node.attrs.collapsible)
  const open = Boolean(node.attrs.open)

  return (
    <NodeViewWrapper
      className={`callout callout-${type}`}
      data-callout={type}
      data-open={collapsible ? String(open) : undefined}
      style={{ '--callout-color': meta.color } as React.CSSProperties}
    >
      <div className="callout-header" contentEditable={false}>
        {collapsible && (
          <button
            type="button"
            className="callout-toggle"
            aria-label={`${open ? 'Collapse' : 'Expand'} ${meta.label.toLowerCase()}`}
            aria-expanded={open}
            title={open ? 'Collapse' : 'Expand'}
            onClick={() => updateAttributes({ open: !open })}
          >
            {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>
        )}
        <span className="callout-badge" aria-hidden="true"><Icon size={15} /></span>
        <input
          className="callout-title"
          aria-label="Callout title"
          value={node.attrs.title ?? ''}
          placeholder={meta.label}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          onKeyDown={(e) => {
            const position = getPos()
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || typeof position !== 'number') return
            e.preventDefault()
            if (!open) updateAttributes({ open: true })
            editor.chain().focus(position + 2).run()
          }}
        />
        <div className="callout-actions">
          <select
            className="callout-select"
            aria-label="Callout type"
            value={type}
            onChange={(e) => updateAttributes({ type: e.target.value })}
          >
            {Object.entries(CALLOUTS).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
          <button
            type="button"
            className="callout-button"
            title="Insert equation into this callout"
            aria-label="Insert equation into this callout"
            onClick={() => {
              const position = getPos()
              if (typeof position !== 'number') return
              if (!open) updateAttributes({ open: true })
              editor.chain().focus().insertContentAt(position + node.nodeSize - 1, {
                type: 'blockMath',
                attrs: { latex: '\\placeholder' },
              }).run()
            }}
          >
            <Sigma size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`callout-tool ${collapsible ? 'is-on' : ''}`}
            title={collapsible ? 'Stop folding' : 'Make collapsible'}
            aria-label={collapsible ? 'Stop folding this callout' : 'Make this callout collapsible'}
            aria-pressed={collapsible}
            onClick={() => updateAttributes({ collapsible: !collapsible, open: true })}
          >
            <ChevronsUpDown size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="callout-button"
            title="Remove callout, keep text"
            aria-label="Remove callout, keep text"
            onClick={() => {
              const position = getPos()
              if (typeof position !== 'number') return
              const current = editor.state.doc.nodeAt(position)
              if (current) editor.view.dispatch(editor.state.tr.replaceWith(position, position + current.nodeSize, current.content))
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="callout-body" data-open={collapsible ? String(open) : 'true'}>
        <NodeViewContent className="callout-content" />
      </div>
    </NodeViewWrapper>
  )
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (attrs?: { type?: CalloutType; title?: string; collapsible?: boolean; open?: boolean }) => ReturnType
      toggleCallout: (attrs?: { type?: CalloutType; title?: string; collapsible?: boolean; open?: boolean }) => ReturnType
    }
  }
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      type: {
        default: 'note',
        parseHTML: (el) => normalizeCalloutType(el.getAttribute('data-callout')),
        renderHTML: (attrs) => ({ 'data-callout': normalizeCalloutType(attrs.type) }),
      },
      title: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-title') || '',
        renderHTML: (attrs) => ({ 'data-title': attrs.title }),
      },
      collapsible: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-collapsible') === 'true',
        renderHTML: (attrs) => ({ 'data-collapsible': String(Boolean(attrs.collapsible)) }),
      },
      open: {
        default: true,
        parseHTML: (el) => el.getAttribute('data-open') !== 'false',
        renderHTML: (attrs) => ({ 'data-open': String(Boolean(attrs.open)) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'callout' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView)
  },

  addCommands() {
    return {
      setCallout:
        (attrs) =>
          ({ commands }) =>
            commands.wrapIn(this.name, attrs),
      toggleCallout:
        (attrs) =>
          ({ commands }) =>
            commands.toggleWrap(this.name, attrs),
    }
  },

  addInputRules() {
    const calloutType = this.type
    // Typing "> " already makes a blockquote, so "[!type] " must work inside one.
    return [
      new InputRule({
        find: /^(?:>\s*)?\[!(\w+)\]([+-])?\s$/,
        handler: ({ state, range, match }) => {
          const type = findCalloutType(match[1])
          if (!type) return null
          const attrs = { type, collapsible: match[2] !== undefined, open: match[2] !== '-' }
          const $from = state.doc.resolve(range.from)
          const quoted = $from.depth > 1 && $from.node(-1).type.name === 'blockquote'
          const quotePosition = quoted ? $from.before(-1) : 0
          const { tr } = state
          tr.delete(range.from, range.to)
          if (quoted) tr.setNodeMarkup(quotePosition, calloutType, attrs)
          else {
            const block = tr.doc.resolve(range.from).blockRange()
            if (!block) return null
            tr.wrap(block, [{ type: calloutType, attrs }])
          }
        },
      }),
    ]
  },
})