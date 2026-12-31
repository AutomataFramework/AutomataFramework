import { expect, test } from 'bun:test'
import { sound, type SoundVoice } from '../../../src/index.ts'
import { playVoice } from '../../../src/audio/voice/play-voice.ts'

const voice: SoundVoice = {
  wave: 'triangle',
  hertz: { from: 300, to: 100 },
  seconds: { attack: 0, hold: 0.25, release: 0 },
}
const layer = { id: 'noise', wave: 'noise', delay: 0.125, gain: 0.25, seed: 7 } as const

test('sound files allow up to four extra layers without nesting', () => {
  const file = { format: 1, kind: 'sound', id: 'hit', voice }
  expect(sound.schema.safeParse(file).success).toBe(true)
  const accepts = (layers: unknown[]) => sound.schema.safeParse({ ...file, voice: { ...voice, layers } }).success
  const layers = Array.from({ length: 5 }, (_, index) => ({ ...layer, id: `noise-${index}` }))
  expect(accepts(layers.slice(0, 4))).toBe(true)
  expect(accepts(layers)).toBe(false)
  for (const invalid of [{ delay: -1 }, { gain: -1 }, { layers: [layer] }, { hertz: { from: 0, to: 8 } }])
    expect(accepts([{ ...layer, ...invalid }])).toBe(false)
})

test('sound files reject duplicate voice layer ids', () => {
  const voiceWithLayers = { ...voice, layers: [layer, { ...layer, wave: 'sine' }] }
  const result = sound.schema.safeParse({ format: 1, kind: 'sound', id: 'hit', voice: voiceWithLayers })
  expect(result.error?.issues[0]?.path).toEqual(['voice', 'layers', 1, 'id'])
})

test('layers share the start clock, inherit the envelope and scale the parent gain', () => {
  const starts: number[] = []
  const ends: number[] = []
  const levels: number[] = []
  const sweeps: number[] = []
  const context = {
    createGain: () => ({ connect() {}, gain: { setValueAtTime: (value: number) => levels.push(value) } }),
    createOscillator: () => ({
      connect() {},
      start: (at: number) => starts.push(at),
      stop: (at: number) => ends.push(at),
      frequency: { setValueAtTime() {}, linearRampToValueAtTime: (value: number) => sweeps.push(value) },
    }),
  } as unknown as BaseAudioContext
  const layers = [{ ...layer, wave: 'sine' as const, hertz: { from: 600, to: 200 } }]
  playVoice(context, {} as AudioNode, { ...voice, layers }, 0.5, 2)
  expect(starts).toEqual([2, 2.125])
  expect(ends).toEqual([2.25, 2.375])
  expect(levels).toEqual([0.5, 0.5, 0.125, 0.125])
  expect(sweeps).toEqual([100, 200])
})
