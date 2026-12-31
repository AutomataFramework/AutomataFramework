import type { AdapterContext, AssetBrief, AssetResult } from '../contract/contract.ts'

export function localLicense(context: AdapterContext) {
  const license = context.setting('license')
  return typeof license === 'string' ? license : 'proprietary'
}

export function audioResult(
  brief: AssetBrief,
  seed: number,
  bytes: Uint8Array,
  provider: string,
  model: string | null,
  costUsd: number,
  license = 'proprietary',
): AssetResult {
  const output = brief.outputs[0]!
  return {
    files: [{ class: output.class, name: output.file, bytes }],
    provenance: { provider, model, sourceUrl: null, license, prompt: brief.prompt, seed, costUsd },
  }
}
