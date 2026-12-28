import { expect, test } from 'bun:test'
import { coreKinds } from '@automataframework/core'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { markers, voiceCues } from './voice.ts'
import { loudnessCues, textCues, markerCues, mouthShapes } from '../src/index.ts'

test('text is NFC, non-Latin letters open and close once, and sound markers keep their offsets', () => {
  expect(textCues('é猫', 9, 4)).toEqual(textCues('e\u0301猫', 9, 4))
  expect(textCues('你好', 9, 4)).toEqual([
    { tick: 9, ...mouthShapes.open },
    { tick: 11, ...mouthShapes.closed },
    { tick: 13, ...mouthShapes.open },
    { tick: 15, ...mouthShapes.closed },
    { tick: 17, ...mouthShapes.rest },
  ])
  const mouth = [
    { tick: 8, shape: 'tongue' },
    { tick: 2, shape: 'teeth' },
  ] as const
  const sound = coreKinds.sound.schema.parse({ id: 'line', file: 'voice', kind: 'sound', format: 1, mouth })
  expect(markerCues(sound.mouth!, 11)).toEqual([
    { tick: 13, ...mouthShapes.teeth },
    { tick: 19, ...mouthShapes.tongue },
  ])
  expect(markerCues(mouth, 11)).toEqual(markerCues(structuredClone(mouth), 11))
})

test('silence stays closed and a one-tick spike does not interrupt a held shape', () => {
  const samples = new Float32Array(4801)
  const closed = [{ tick: 7, ...mouthShapes.closed }]
  expect(loudnessCues(samples, 48000, 7)).toEqual(closed)
  samples.fill(1, 800, 1600)
  expect(loudnessCues(samples, 48000, 7)).toEqual(closed)
  samples.fill(0.25, 2400, 4000)
  expect(loudnessCues(samples, 48000, 7)).toEqual([
    ...closed,
    { tick: 10, ...mouthShapes.open },
    { tick: 12, ...mouthShapes.closed },
  ])
  expect(loudnessCues(new Float32Array(), 48000, 7)).toEqual([])
  expect(() => loudnessCues(samples, 0, 7)).toThrow()
  expect(() => loudnessCues(Float32Array.of(NaN), 48000, 7)).toThrow()
})

test('a rising WAV gives closed, narrow, open and wide at identical ticks in Node and Bun', () => {
  const cues = voiceCues()
  expect(cues).toEqual(markerCues(markers, 19))
  const node = execFileSync('node', [join(import.meta.dirname, 'voice.ts')], { encoding: 'utf8' })
  expect(node).toBe(JSON.stringify(cues))
})
