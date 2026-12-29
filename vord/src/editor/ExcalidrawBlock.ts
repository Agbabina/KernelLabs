import { mergeAttributes, Node as TiptapNode, type NodeViewRendererProps } from '@tiptap/core'
import { createRoot, type Root } from 'react-dom/client'
import { createElement } from 'react'

/** How long to wait after the last stroke before saving the scene. */
const SAVE_DEBOUNCE = 500

const readScene = (raw: string | null | undefined): unknown[] => {
  try {
    const parsed = JSON.parse(raw ?? '')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const darkEditor = (): boolean => {
  const theme = document.documentElement.dataset.theme
  if (theme === 'dark' || theme === 'light') return theme === 'dark'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

/**
 * A drawing block. ProseMirror stores the Excalidraw scene as JSON in the node
 * attributes and treats the block as opaque; the drawing canvas is only
 * mounted (lazily) while it is being edited, and a static SVG preview is
 * shown the rest of the time.
 */
class ExcalidrawView {
  dom: HTMLElement
  private body: HTMLElement
  private reactRoot: Root | null = null
  private preview: HTMLImageElement
  private saveTimer: number | undefined
  private editing = false
  private pending: string | null = null

  constructor(private props: NodeViewRendererProps) {
    this.dom = document.createElement('div')
    this.dom.className = 'excalidraw-block'
    this.body = document.createElement('div')
    this.body.className = 'excalidraw-body'
    this.preview = document.createElement('img')
    this.preview.className = 'excalidraw-preview'
    this.preview.alt = 'Drawing'
    this.preview.draggable = false
    this.body.append(this.preview)
    this.dom.append(this.body)
    this.renderPlaceholder()
    this.dom.addEventListener('mousedown', this.onMouseDown, true)
    if (readScene(this.props.node.attrs.scene).length) void this.refreshPreview()
  }

  private onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || this.editing) return
    event.preventDefault()
    event.stopPropagation()
    void this.open()
  }

  private renderPlaceholder() {
    if (readScene(this.props.node.attrs.scene).length) return
    this.preview.style.display = 'none'
    const hint = document.createElement('div')
    hint.className = 'excalidraw-hint'
    const icon = document.createElement('span')
    icon.textContent = '✎'
    const label = document.createElement('p')
    label.textContent = 'Drawing — click to sketch'
    hint.append(icon, label)
    this.body.append(hint)
  }

  /** Open the interactive canvas, loading Excalidraw only when it is needed. */
  async open() {
    if (this.editing) return
    this.editing = true
    const { Excalidraw } = await import('@excalidraw/excalidraw')
    const { node } = this.props

    const stage = document.createElement('div')
    stage.className = 'excalidraw-stage'
    const bar = document.createElement('div')
    bar.className = 'excalidraw-bar'
    const done = document.createElement('button')
    done.type = 'button'
    done.textContent = 'Done'
    done.addEventListener('click', () => this.close())
    bar.append(done)

    this.body.replaceChildren(stage)
    this.reactRoot = createRoot(stage)
    this.reactRoot.render(createElement(Excalidraw, {
      theme: darkEditor() ? 'dark' : 'light',
      initialData: { elements: readScene(node.attrs.scene) as never },
      onChange: (elements: readonly unknown[]) => {
        window.clearTimeout(this.saveTimer)
        this.pending = JSON.stringify(elements)
        this.saveTimer = window.setTimeout(() => {
          this.flush()
        }, SAVE_DEBOUNCE)
      },
    }))
    this.dom.append(bar)
    this.body.classList.add('editing')
  }

  close() {
    if (!this.editing) return
    this.editing = false
    window.clearTimeout(this.saveTimer)
    this.flush()
    this.reactRoot?.unmount()
    this.reactRoot = null
    this.dom.querySelector('.excalidraw-bar')?.remove()
    this.body.classList.remove('editing')
    this.body.replaceChildren(this.preview)
    void this.refreshPreview()
  }

  private flush() {
    if (this.pending === null) return
    const scene = this.pending
    this.pending = null
    if (scene !== this.props.node.attrs.scene) this.updateNodeAttributes({ scene })
  }

  /** Render the current scene as a static SVG image. */
  private async refreshPreview() {
    if (this.editing || !this.preview.isConnected) return
    const elements = readScene(this.props.node.attrs.scene)
    if (!elements.length) return
    const { exportToSvg } = await import('@excalidraw/excalidraw')
    const svg = await exportToSvg({ elements: elements as never })
    const xml = new XMLSerializer().serializeToString(svg)
    this.preview.style.display = ''
    this.preview.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    this.dom.querySelector('.excalidraw-hint')?.remove()
  }

  /** Update this node's attributes (the scene) in the document. */
  private updateNodeAttributes(attributes: Record<string, unknown>) {
    const { editor, getPos } = this.props
    const position = getPos()
    if (typeof position !== 'number') return
    editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...this.props.node.attrs, ...attributes }))
  }

  update(node: NodeViewRendererProps['node']) {
    if (node.type.name !== 'excalidraw') return false
    this.props.node = node
    if (!this.editing && readScene(node.attrs.scene).length) void this.refreshPreview()
    return true
  }

  selectNode() {
    this.dom.dataset.selected = 'true'
  }

  deselectNode() {
    delete this.dom.dataset.selected
  }

  stopEvent(event: Event) {
    return event.target instanceof Node && this.dom.contains(event.target)
  }

  ignoreMutation() {
    return true
  }

  destroy() {
    window.clearTimeout(this.saveTimer)
    this.dom.removeEventListener('mousedown', this.onMouseDown, true)
    this.reactRoot?.unmount()
    this.reactRoot = null
  }
}

export const ExcalidrawBlock = TiptapNode.create({
  name: 'excalidraw',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      scene: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-scene') ?? '',
        renderHTML: (attributes) => (attributes.scene ? { 'data-scene': attributes.scene } : {}),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="excalidraw"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'excalidraw' })]
  },

  addNodeView() {
    return (props: NodeViewRendererProps) => new ExcalidrawView(props)
  },
})
