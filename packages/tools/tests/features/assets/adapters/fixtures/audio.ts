import type { AssetBrief, GenerateOptions } from '../../../../../src/index.ts'

export function audioBrief(kind: 'interface' | 'ambience' | 'music' | 'voice', subject: string): AssetBrief {
  return {
    id: 'bell',
    capability: kind === 'interface' || kind === 'ambience' ? 'sound' : kind,
    subject,
    prompt: subject + '. Avoid distortion.',
    outputs: [{ class: kind, file: 'intake/sounds/bell.wav' }],
    must: [],
    mustNot: [],
    size: {},
    budget: {},
    request: { seconds: kind === 'interface' ? 0.25 : 5, loop: kind === 'ambience' || kind === 'music' },
  }
}

export const options: GenerateOptions = { seed: 123, inputs: [] }
export const sample = Buffer.from('RIFF1234WAVE')
