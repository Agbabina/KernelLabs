import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { looksLikeMarkdown, markdownToHtml } from '../files/markdown'

export const MarkdownPaste = Extension.create({
  name: 'markdownPaste',
  priority: 1000,
  addProseMirrorPlugins() {
    const editor = this.editor
    return [new Plugin({
      props: {
        handlePaste: (_view, event) => {
          const text = event.clipboardData?.getData('text/plain') ?? ''
          const html = event.clipboardData?.getData('text/html') ?? ''
          // Copies from Vord keep their own format, and code stays as typed.
          if (editor.isActive('codeBlock') || html.includes('data-pm-slice') || !looksLikeMarkdown(text)) return false
          return editor.commands.insertContent(markdownToHtml(text))
        },
      },
    })]
  },
})
