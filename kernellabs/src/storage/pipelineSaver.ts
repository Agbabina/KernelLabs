import type { PipelineBoard } from '../pipelines/types'

export function createPipelineSaver(
  save: (pipeline: PipelineBoard) => Promise<void>,
  onError: (error: unknown) => void,
) {
  const pending = new Map<string, PipelineBoard>()
  let running: Promise<void> | null = null

  async function drain() {
    while (pending.size) {
      const [id, pipeline] = pending.entries().next().value as [string, PipelineBoard]
      pending.delete(id)
      try {
        await save(pipeline)
      } catch (error) {
        if (!pending.has(id)) pending.set(id, pipeline)
        onError(error)
        return
      }
    }
  }

  function flush() {
    return running ??= drain().finally(() => { running = null })
  }

  return {
    save(pipeline: PipelineBoard) {
      pending.set(pipeline.id, pipeline)
      void flush()
    },
    flush,
    isBusy: () => running !== null || pending.size > 0,
  }
}
