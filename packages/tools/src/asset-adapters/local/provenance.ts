import type { AdapterContext, Provenance } from '../contract/contract.ts'

export function provenance(context: AdapterContext, seed: number, prompt: string | null): Provenance {
  const license = context.setting('license')
  return {
    provider: 'local',
    model: null,
    sourceUrl: null,
    license: typeof license === 'string' ? license : 'proprietary',
    prompt,
    seed,
    costUsd: 0,
  }
}
