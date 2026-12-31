import type { AssetBrief, AssetResult } from '../contract/contract.ts'

export function audioResult(
  brief: AssetBrief,
  seed: number,
  bytes: Uint8Array,
  provider: string,
  model: string | null,
  costUsd: number,
): AssetResult {
  const output = brief.outputs[0]!
  return {
    files: [{ class: output.class, name: output.file, bytes }],
    provenance: { provider, model, sourceUrl: null, license: 'proprietary', prompt: brief.prompt, seed, costUsd },
  }
}
