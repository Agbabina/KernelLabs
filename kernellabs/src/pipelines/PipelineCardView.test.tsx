// @vitest-environment jsdom
import { ReactFlowProvider } from '@xyflow/react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import type { PipelineCard, PipelineData } from './types'
import { PipelineCanvas, PipelineCardView } from './PipelineCanvas'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type CardData = Parameters<typeof PipelineCardView>[0]['data']

function CardHarness({
  type = 'ask',
  onCanvasKeyDown = vi.fn(),
  onCanvasClick = vi.fn(),
  output = '',
  status = 'idle',
}: {
  type?: PipelineCard['type']
  onCanvasKeyDown?: () => void
  onCanvasClick?: () => void
  output?: string
  status?: PipelineCard['status']
}) {
  const [card, setCard] = useState<PipelineCard>({
    id: 'card-1',
    type,
    x: 0,
    y: 0,
    title: type === 'ask' ? 'Ask 1' : 'Insert into Note 1',
    prompt: '',
    targetNoteId: null,
    output,
    status,
    action: 'custom',
    studyLevel: 'intermediate',
  })
  const data: CardData = {
    ...card,
    notes: [{ id: 'note-1', title: 'Existing page' }],
    blockedReason: '',
    onChange: (patch) => setCard((current) => ({ ...current, ...patch })),
    onDelete: vi.fn(),
    onRun: vi.fn(),
  }

  return (
    <div onKeyDown={onCanvasKeyDown} onClick={onCanvasClick}>
      <ReactFlowProvider>
        <PipelineCardView data={data} />
      </ReactFlowProvider>
    </div>
  )
}

function CanvasHarness() {
  const [pipeline, setPipeline] = useState<PipelineData>({
    cards: [{
      id: 'card-1',
      type: 'ask',
      x: 0,
      y: 0,
      title: 'Ask 1',
      prompt: '',
      targetNoteId: null,
      output: '',
      status: 'idle',
      action: 'custom',
      studyLevel: 'intermediate',
    }],
    connections: [],
  })

  return (
    <PipelineCanvas
      pipeline={pipeline}
      notes={[]}
      onChange={setPipeline}
      onRunCard={vi.fn()}
    />
  )
}

test('typing in a pipeline canvas keeps the active card field focused', async () => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, contentRect: DOMRect.fromRect({ width: 400, height: 400 }) } as ResizeObserverEntry], this)
    }
    unobserve() {}
    disconnect() {}
  })
  vi.stubGlobal('DOMMatrixReadOnly', class {
    m22 = 1
    constructor(_transform: string) {}
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(DOMRect.fromRect({ width: 400, height: 400 }))
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400)
  const user = userEvent.setup()
  render(<CanvasHarness />)

  const title = await screen.findByRole('textbox', { name: 'Card title' }) as HTMLInputElement
  await user.click(title)
  await user.type(title, ' with several characters')
  expect(title.value).toBe('Ask 1 with several characters')
  expect(document.activeElement).toBe(title)

  act(() => title.setSelectionRange(5, 5))
  await user.keyboard(' edited')
  expect(title.value).toBe('Ask 1 edited with several characters')
  expect(title.selectionStart).toBe(12)
  expect(document.activeElement).toBe(title)

  const prompt = screen.getByRole('textbox', { name: 'Prompt' }) as HTMLTextAreaElement
  await user.click(prompt)
  await user.type(prompt, 'A complete prompt sentence')
  expect(prompt.value).toBe('A complete prompt sentence')
  expect(document.activeElement).toBe(prompt)

  await user.keyboard('{Backspace}{Delete}')
  expect(screen.getByTestId('rf__node-card-1')).toBeTruthy()
}, 10000)

test('typing in card fields preserves focus and the caret through controlled updates', async () => {
  const user = userEvent.setup()
  const onCanvasKeyDown = vi.fn()
  render(<CardHarness onCanvasKeyDown={onCanvasKeyDown} />)

  const title = screen.getByRole('textbox', { name: 'Card title' }) as HTMLInputElement
  await user.click(title)
  await user.type(title, ' with several characters')
  expect(title.value).toBe('Ask 1 with several characters')
  expect(document.activeElement).toBe(title)

  act(() => title.setSelectionRange(5, 5))
  await user.keyboard(' edited')
  expect(title.value).toBe('Ask 1 edited with several characters')
  expect(document.activeElement).toBe(title)
  expect(title.selectionStart).toBe(12)

  const prompt = screen.getByRole('textbox', { name: 'Prompt' }) as HTMLTextAreaElement
  await user.click(prompt)
  await user.type(prompt, 'A complete prompt sentence')
  expect(prompt.value).toBe('A complete prompt sentence')
  expect(document.activeElement).toBe(prompt)

  await user.keyboard('{Backspace}{Delete}')
  expect(screen.getByRole('article', { name: 'Ask 1 edited with several characters: Idle' })).toBeTruthy()
  expect(onCanvasKeyDown).not.toHaveBeenCalled()
})

test('renders card output Markdown, LaTeX, and fenced code', () => {
  render(<CardHarness output={'The value is $x^2$.\n\n```python\nprint("hello")\n```'} />)

  const output = screen.getByRole('status', { name: 'Card output' })
  expect(output.querySelector('.katex')).toBeTruthy()
  expect(output.querySelector('pre code')?.getAttribute('data-language')).toBe('python')
  expect(output.textContent).toContain('print("hello")')
})

test('shows a yellow working state, disabled button, and spinner while running', () => {
  render(<CardHarness status="running" />)

  const card = screen.getByRole('article', { name: 'Ask 1: Running' })
  expect(card.getAttribute('aria-busy')).toBe('true')
  expect(card.classList.contains('pipeline-card-running')).toBe(true)

  const button = screen.getByRole('button', { name: 'Working Running…' })
  expect(button.hasAttribute('disabled')).toBe(true)
  expect(card.querySelector('.pipeline-card-spinner')).toBeTruthy()
})

test('offers study actions and study levels', async () => {
  const user = userEvent.setup()
  render(<CardHarness />)

  const action = screen.getByRole('combobox', { name: 'Action' }) as HTMLSelectElement
  await user.selectOptions(action, 'flashcards')
  expect(action.value).toBe('flashcards')
  expect(screen.getByRole('option', { name: 'Generate examination questions' })).toBeTruthy()
  expect(screen.getByRole('option', { name: 'Generate mock examination' })).toBeTruthy()

  const level = screen.getByRole('combobox', { name: 'Study level' }) as HTMLSelectElement
  await user.selectOptions(level, 'university')
  expect(level.value).toBe('university')
})

test('run button click runs once without bubbling to the canvas', async () => {
  const user = userEvent.setup()
  const onRun = vi.fn()
  const onCanvasClick = vi.fn()
  const card: PipelineCard = {
    id: 'card-1',
    type: 'ask',
    x: 0,
    y: 0,
    title: 'Ask 1',
    prompt: 'Hello',
    targetNoteId: null,
    output: '',
    status: 'idle',
    action: 'custom',
    studyLevel: 'intermediate',
  }
  const data: CardData = {
    ...card,
    notes: [],
    blockedReason: '',
    onChange: vi.fn(),
    onDelete: vi.fn(),
    onRun,
  }

  render(
    <ReactFlowProvider>
      <div onClick={onCanvasClick}>
        <PipelineCardView data={data} />
      </div>
    </ReactFlowProvider>,
  )

  await user.click(screen.getByRole('button', { name: 'Run' }))
  expect(onRun).toHaveBeenCalledTimes(1)
  expect(onCanvasClick).not.toHaveBeenCalled()
})

test('the insert card keeps a selected page after the controlled update', async () => {
  const user = userEvent.setup()
  render(<CardHarness type="insert" />)

  const select = screen.getByRole('combobox', { name: 'Note to insert into' }) as HTMLSelectElement
  expect(select.classList.contains('nodrag')).toBe(true)
  expect(select.classList.contains('nowheel')).toBe(true)
  await user.selectOptions(select, 'note-1')
  expect(select.value).toBe('note-1')
})

test('Content → Note adds two connected cards', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  const onChange = vi.fn()
  render(<PipelineCanvas pipeline={{ cards: [], connections: [] }} notes={[]} onChange={onChange} onRunCard={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: /Content → Note/ }))
  const next = onChange.mock.calls.at(-1)![0] as PipelineData
  expect(next.cards.map((card) => card.type)).toEqual(['ask', 'create'])
  expect(next.connections).toEqual([expect.objectContaining({ source: next.cards[0].id, target: next.cards[1].id })])
})
