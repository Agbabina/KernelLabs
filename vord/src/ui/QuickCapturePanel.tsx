import { useEffect, useRef, useState } from 'react'
import { Brain } from 'lucide-react'
import type { Note } from '../storage/types'
import { createCapturedNote, parseCaptureInput, splitCaptureTitle } from './quickCapture'

interface Props {
  notes: Note[]
  disabled?: boolean
  onSave: (notes: Note[]) => void
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: { transcript: string }
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionErrorLike {
  error: string
}

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionFactory = new () => SpeechRecognitionLike
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionFactory
  webkitSpeechRecognition?: SpeechRecognitionFactory
}

export function QuickCapture({ notes, disabled = false, onSave }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [missingTarget, setMissingTarget] = useState('')
  const [pendingContent, setPendingContent] = useState('')
  const [listening, setListening] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close()
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  useEffect(() => () => recognition.current?.stop(), [])

  function appendTranscript(transcript: string) {
    const spoken = transcript.trim()
    if (!spoken) return
    setText((current) => `${current}${current && !current.endsWith('\n') ? ' ' : ''}${spoken}`)
    setMissingTarget('')
    setError('')
  }

  function startDictation() {
    const speechWindow = window as SpeechWindow
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) {
      setError('Speech-to-text is not available here. You can still type your capture.')
      return
    }

    try {
      const instance = new Recognition()
      instance.lang = navigator.language || 'en-US'
      instance.continuous = true
      instance.interimResults = true
      instance.onresult = (event) => {
        const finalTranscript: string[] = []
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index]
          if (result?.isFinal) finalTranscript.push(result[0].transcript)
        }
        if (finalTranscript.length) appendTranscript(finalTranscript.join(' '))
      }
      instance.onerror = (event) => {
        setError(`Speech recognition failed: ${event.error}. You can continue by typing.`)
        setListening(false)
      }
      instance.onend = () => {
        recognition.current = null
        setListening(false)
      }
      recognition.current = instance
      instance.start()
      setListening(true)
      setError('')
    } catch (cause) {
      recognition.current = null
      setListening(false)
      setError(`Could not start speech recognition: ${String(cause)}`)
    }
  }

  function stopDictation() {
    recognition.current?.stop()
    setListening(false)
  }

  function close() {
    stopDictation()
    setOpen(false)
  }

  function reset() {
    stopDictation()
    setOpen(false)
    setText('')
    setError('')
    setMissingTarget('')
    setPendingContent('')
  }

  function saveCapture(content = text) {
    const draft = parseCaptureInput(content)
    if (draft.kind === 'invalid') {
      setError(draft.message)
      return
    }

    if (draft.kind === 'tagged') {
      const matches = notes.filter((note) =>
        !note.deletedAt &&
        note.kind !== 'database-row' &&
        note.title.trim().toLocaleLowerCase() === draft.targetTitle.toLocaleLowerCase(),
      )
      if (matches.length > 1) {
        setError(`More than one note is titled “${draft.targetTitle}”. Rename one before tagging it.`)
        return
      }
      if (!matches.length) {
        setMissingTarget(draft.targetTitle)
        setPendingContent(content)
        setError('')
        return
      }

      const taggedId = matches[0].id
      const { title, body } = splitCaptureTitle(draft.content, null)
      onSave([createCapturedNote(title, body, taggedId)])
      reset()
      return
    }

    const { title, body } = splitCaptureTitle(draft.content, draft.title)
    onSave([createCapturedNote(title, body)])
    reset()
  }

  function createMissingTarget() {
    const draft = parseCaptureInput(pendingContent)
    if (draft.kind !== 'tagged') {
      setError('The capture changed. Please review it and try again.')
      setMissingTarget('')
      return
    }
    const target = createCapturedNote(missingTarget, '')
    const { title, body } = splitCaptureTitle(draft.content, null)
    const capture = createCapturedNote(title, body, target.id)
    onSave([target, capture])
    reset()
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!disabled) saveCapture()
  }

  return (
    <div ref={root} className="quick-capture-root">
      <button
        className="quick-capture-launcher"
        type="button"
        aria-label="Open quick capture"
        title="Quick capture"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Brain size={24} aria-hidden="true" />
      </button>
      {open && (
        <section className="quick-capture-panel" role="dialog" aria-modal="false" aria-labelledby="quick-capture-title">
          <header className="quick-capture-header">
            <h2 id="quick-capture-title">Quick capture</h2>
            <button type="button" className="quick-capture-close" aria-label="Close quick capture" onClick={reset}>×</button>
          </header>
          <p className="quick-capture-help">
            Type or dictate. Use <code>tag to [[Title]] then …</code> to link a new note, or <code>title Name then …</code>.
          </p>
          <form onSubmit={submit}>
            <textarea
              ref={input}
              className="quick-capture-input"
              aria-label="Capture text"
              placeholder="Write something, or start dictating…"
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setMissingTarget('')
                setError('')
              }}
            />
            <div className="quick-capture-actions">
              <button type="button" onClick={listening ? stopDictation : startDictation}>
                {listening ? 'Stop dictation' : 'Speak'}
              </button>
              <button type="submit" className="quick-capture-save">Save note</button>
            </div>
          </form>
          {listening && <p className="quick-capture-status" role="status">Listening…</p>}
          {error && <p className="quick-capture-error" role="alert">{error}</p>}
          {missingTarget && (
            <div className="quick-capture-confirm" role="alert">
              <p>No note titled “{missingTarget}” exists. Create it and save this capture linked to it?</p>
              <button type="button" className="quick-capture-save" onClick={createMissingTarget}>Create target and save</button>
              <button type="button" onClick={() => { setMissingTarget(''); setPendingContent('') }}>Cancel</button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
