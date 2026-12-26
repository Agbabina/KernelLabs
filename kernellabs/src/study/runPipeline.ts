export type Link = { source: string; target: string }
export type Result =
  | { status: 'success'; output: string }
  | { status: 'error'; message: string }
  | { status: 'skipped' }

// Runs each card once all its inputs have succeeded. Independent branches run
// in parallel and keep going when another one fails.
export async function runPipeline(
  ids: string[],
  links: Link[],
  runCard: (id: string, inputs: string[]) => Promise<string>,
  onResult: (id: string, result: Result) => void = () => {},
): Promise<Map<string, Result>> {
  const inputsOf = (id: string) => links.filter((l) => l.target === id).map((l) => l.source)

  // Reject loops and links to missing cards before anything runs.
  const ordered = new Set<string>()
  while (ordered.size < ids.length) {
    const ready = ids.filter((id) => !ordered.has(id) && inputsOf(id).every((i) => ordered.has(i)))
    if (ready.length === 0) throw new Error('The pipeline has a loop or a missing card')
    ready.forEach((id) => ordered.add(id))
  }

  const results = new Map<string, Result>()
  const running = new Map<string, Promise<Result>>()

  const run = (id: string): Promise<Result> => {
    const existing = running.get(id)
    if (existing) return existing
    const promise = (async (): Promise<Result> => {
      const before = await Promise.all(inputsOf(id).map(run))
      const outputs = before.flatMap((r) => (r.status === 'success' ? [r.output] : []))
      let result: Result
      if (outputs.length < before.length) {
        result = { status: 'skipped' }
      } else {
        try {
          result = { status: 'success', output: await runCard(id, outputs) }
        } catch (e) {
          result = { status: 'error', message: e instanceof Error ? e.message : 'Failed' }
        }
      }
      results.set(id, result)
      onResult(id, result)
      return result
    })()
    running.set(id, promise)
    return promise
  }

  await Promise.all(ids.map(run))
  return results
}
