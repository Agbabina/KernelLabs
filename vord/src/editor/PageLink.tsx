import { mergeAttributes, Node } from '@tiptap/core'
import { PluginKey } from '@tiptap/pm/state'
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import Suggestion from '@tiptap/suggestion'
import { useContext } from 'react'
import { PagesContext, type PagesApi } from './pages'
import { suggestionMenu } from './suggestionMenu'

function PageLinkView({ node }: NodeViewProps) {
  const pages = useContext(PagesContext)
  const page = pages.list().find((p) => p.id === node.attrs.id)
  return (
    <NodeViewWrapper as="span">
      <button className="page-link" data-preview={page?.id} disabled={!page} onClick={() => pages.open(node.attrs.id)}>
        {page?.title ?? 'Deleted page'}
      </button>
    </NodeViewWrapper>
  )
}

interface Item { title: string; id?: string; newTitle?: string }

/** Type [[ to link to a page, or to create one. */
export const PageLink = Node.create<{ pages: () => PagesApi }>({
  name: 'pageLink',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    id: { default: null, parseHTML: (el) => el.getAttribute('data-page') },
    label: { default: '' },
  }),
  parseHTML: () => [{ tag: 'span[data-page]' }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'span',
    mergeAttributes({ 'data-page': node.attrs.id, label: HTMLAttributes.label }),
    node.attrs.label,
  ],
  addNodeView: () => ReactNodeViewRenderer(PageLinkView),
  addProseMirrorPlugins() {
    return [
      Suggestion<Item>({
        editor: this.editor,
        pluginKey: new PluginKey('pageLink'),
        char: '[[',
        allowSpaces: true,
        allowedPrefixes: null,
        // Not in code, and not inside an unfinished $...$, where [[ starts a matrix.
        allow: ({ state, range }) => {
          const $from = state.selection.$from
          const before = state.doc.textBetween($from.start(), range.from)
          return !$from.parent.type.spec.code && before.split('$').length % 2 === 1
        },
        items: ({ query }) => {
          const q = query.trim().toLowerCase()
          const all = this.options.pages().list()
          const found: Item[] = all.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 8)
          if (q && !all.some((p) => p.title.toLowerCase() === q)) {
            found.push({ title: `+ Create "${query.trim()}"`, newTitle: query.trim() })
          }
          return found
        },
        command: ({ editor, range, props }) => {
          const id = props.id ?? this.options.pages().create(props.newTitle!)
          editor.chain().focus().insertContentAt(range, [
            { type: this.name, attrs: { id, label: props.newTitle ?? props.title } },
            { type: 'text', text: ' ' },
          ]).run()
        },
        render: suggestionMenu<Item>(),
      }),
    ]
  },
})
