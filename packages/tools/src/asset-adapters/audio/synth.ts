import { seededRandom } from '@automataframework/core'
import { defineAssetAdapter } from '../contract/contract.ts'
import { audioResult, localLicense } from './result.ts'
import { wav } from './wav.ts'

const rate = 44100
function render(preset: string, seed: number, seconds: number) {
  const random = seededRandom(seed)
  const samples = new Float32Array(Math.round(rate * seconds))
  const pitch = 0.95 + random() * 0.1
  let filtered = 0
  for (let index = 0; index < samples.length; index++) {
    const time = index / rate
    const phase = time * pitch * 2 * Math.PI
    const position = index / (samples.length - 1)
    const noise = random() * 2 - 1
    filtered += (noise - filtered) * (0.05 + 0.3 * position)
    const fade = Math.min(1, time * 1000, (1 - position) * 30)
    let value: number
    switch (preset) {
      case 'impact':
        value = (Math.sin(phase * (85 + 95 * Math.exp(-time * 20))) + filtered) * Math.exp(-time * 12)
        break
      case 'step':
        value =
          (filtered + 0.25 * Math.sin(phase * 135)) * (Math.exp(-time * 24) + Math.exp(-Math.abs(time - 0.09) * 38))
        break
      case 'whoosh':
        value = filtered * Math.sin(Math.PI * position) ** 2
        break
      case 'hum':
        value = Math.sin(phase * 110) + 0.2 * Math.sin(phase * 220)
        break
      default:
        value = (Math.sin(phase * 1450) + 0.4 * noise) * Math.exp(-time * 95)
    }
    samples[index] = value * fade * 0.6
  }
  return wav(samples, rate)
}

export const synth = defineAssetAdapter({
  name: 'synth',
  label: 'Synth',
  capabilities: ['sound'],
  authMode: 'none',
  source: 'generated',
  hosts: [],
  async generate(brief, { seed }, context) {
    context.signal.throwIfAborted()
    const preset = /\b(impact|step|whoosh|click|hum)\b/i.exec(brief.subject)?.[0].toLowerCase() ?? 'click'
    const seconds = brief.request.seconds ?? 0.5
    if (seconds < 0.001 || seconds > 30) throw Error('Choose a sound duration between 0.001 and 30 seconds.')
    return audioResult(brief, seed, render(preset, seed, seconds), 'local', preset, 0, localLicense(context))
  },
})
