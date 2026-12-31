import { provenanceSchema, type AdapterContext, type Provenance } from '../contract/contract.ts'

export function provenance(context: AdapterContext, seed: number, prompt: string | null): Provenance {
  return {
    provider: 'local',
    model: null,
    sourceUrl: null,
    license: provenanceSchema.shape.license.parse(context.setting('license') ?? 'proprietary'),
    prompt,
    seed,
    costUsd: 0,
  }
}
