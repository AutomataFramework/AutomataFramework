import { sine, ticksPerSecond } from '@automataframework/core'
import { readWav, writeWav } from '../../world-builder/src/codecs/wav.ts'
import { loudnessCues } from '../src/index.ts'

export const markers = [
  { tick: 0, shape: 'closed' },
  { tick: 4, shape: 'narrow' },
  { tick: 8, shape: 'open' },
  { tick: 12, shape: 'wide' },
] as const

export function voiceWav() {
  const sampleRate = 22050
  const samples = new Float32Array((16 * sampleRate) / ticksPerSecond)
  const levels = [0, 0.08, 0.3, 0.85]
  for (let i = 0; i < samples.length; i++) {
    const step = Math.floor((i * ticksPerSecond) / (4 * sampleRate))
    samples[i] = levels[step]! * sine((2 * Math.PI * 300 * i) / sampleRate)
  }
  return writeWav({ sampleRate, channels: [samples] })
}

export function voiceCues() {
  const { sampleRate, channels } = readWav(voiceWav())
  return loudnessCues(channels[0]!, sampleRate, 19)
}
if (import.meta.main) process.stdout.write(JSON.stringify(voiceCues()))
