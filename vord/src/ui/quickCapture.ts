import type { JSONContent } from '@tiptap/core'
import type { Note } from '../storage/types'

export type CaptureDraft =
  | { kind: 'tagged'; targetTitle: string; content: string }
  | { kind: 'note'; title: string | null; content: string }
  | { kind: 'invalid'; message: string }

function commandContent(remainder: string): string | null {
  const match = remainder.match(/^(?:[ \t]+then\b[ \t]*|[ \t]*:[ \t]*|[ \t]*;[ \t]*|\r?\n[ \t]*)([\s\S]*)$/i)
  return match?.[1].trim() || null
}

export function parseCaptureInput(input: string): CaptureDraft {
  const text = input.trim()
  if (!text) return { kind: 'invalid', message: 'Write or dictate something first.' }

  const bracketedTarget = text.match(/^tag\s+to\s+\[\[([^\]\r\n]+)\]\]([\s\S]*)$/i)
  const target = bracketedTarget
    ? { title: bracketedTarget[1].trim(), remainder: bracketedTarget[2] }
    : text.match(/^tag\s+to\s+(.+?)(?:[ \t]+then\b[ \t]*|:[ \t]*|;[ \t]*|\r?\n[ \t]*)([\s\S]*)$/i)
  if (target) {
    const targetTitle = 'title' in target ? target.title : target[1].trim()
    const remainder = 'remainder' in target ? target.remainder : target[2]
    const content = 'remainder' in target ? commandContent(remainder) : remainder.trim()
    if (targetTitle && content) return { kind: 'tagged', targetTitle, content }
    return { kind: 'invalid', message: 'Add note content after the tag command.' }
  }
  if (/^tag\s+to\b/i.test(text)) {
    return { kind: 'invalid', message: 'Use “tag to [[Title]] then your note content”.' }
  }

  const titledNote = text.match(/^title\s+(.+?)(?:[ \t]+then\b[ \t]*|:[ \t]*|;[ \t]*|\r?\n[ \t]*)([\s\S]*)$/i)
  if (titledNote) {
    const title = titledNote[1].trim()
    const content = titledNote[2].trim()
    if (title && content) return { kind: 'note', title, content }
    return { kind: 'invalid', message: 'Add note content after the title command.' }
  }
  if (/^title\b/i.test(text)) {
    return { kind: 'invalid', message: 'Use “title Name then your note content”.' }
  }

  return { kind: 'note', title: null, content: text }
}

export function createCapturedNote(title: string, content: string, taggedNoteId?: string): Note {
  const now = Date.now()
  const blocks: JSONContent[] = [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] },
    ...content.split(/\r?\n/).map((line): JSONContent => line
      ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
      : { type: 'paragraph' }),
  ]
  return {
    id: crypto.randomUUID(),
    title,
    content: { type: 'doc', content: blocks },
    createdAt: now,
    updatedAt: now,
    taggedNoteId,
  }
}

export function titleFromCapture(content: string): string {
  return content.split(/\r?\n/).map((line) => line.trim()).find(Boolean)?.slice(0, 80) ?? 'Quick capture'
}

export function splitCaptureTitle(content: string, explicitTitle: string | null): { title: string; body: string } {
  if (explicitTitle) return { title: explicitTitle.slice(0, 80), body: content }
  const [firstLine = '', ...remaining] = content.split(/\r?\n/)
  return { title: firstLine.trim().slice(0, 80) || 'Quick capture', body: remaining.join('\n').trim() }
}
