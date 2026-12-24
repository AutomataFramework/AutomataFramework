import type { PipelineManifest, ProgramManager } from '../contract/types.ts'

/** Only a stale name is recoverable. A shader that still exists must build. */
export class UnknownShaderName extends Error {}

export async function warm(
  { entries }: PipelineManifest,
  build: ProgramManager['build'],
  progress?: (fraction: number) => void,
) {
  let built = 0
  for (const [index, entry] of entries.entries()) {
    // Even a synchronous link without parallel shader compilation must leave a paint between entries.
    // oxlint-disable-next-line no-await-in-loop -- one build per frame
    await new Promise(requestAnimationFrame)
    try {
      // oxlint-disable-next-line no-await-in-loop -- wait for both the build and its diagnostics
      await build(entry)
      built++
    } catch (error) {
      if (!(error instanceof UnknownShaderName)) throw error
      // oxlint-disable-next-line no-console -- a stale manifest is a hint, so there is no error to throw
      console.warn(`Skipping pipeline "${entry.id}". ${error.message}`)
    }
    progress?.((index + 1) / entries.length)
  }
  return built
}
