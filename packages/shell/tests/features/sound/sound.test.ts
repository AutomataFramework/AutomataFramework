import { expect, test } from 'bun:test'
import { loudness, mix } from '../../../src/features/sound/sound.ts'

const decibels = (value: number): number => 20 * Math.log10(loudness(value))
const settings = { master: 80, music: 60, effects: 100, background: 70, mute: false }

test('in play the buses take the sliders as they are', () => {
  const levels = mix(settings, { playing: true, hidden: false })
  expect([levels.effects, levels.mute]).toEqual([1, false])
  expect(levels.music).toBeCloseTo(10 ** -0.8)
})

test('off play, music drops to 30 percent of its slider; effects stay', () => {
  const off = mix(settings, { playing: false, hidden: false })
  expect(off.music).toBeCloseTo(10 ** -0.8 * 0.3)
  expect(off.effects).toBe(1)
})

test('a hidden page and Mute silence everything', () => {
  expect(mix(settings, { playing: true, hidden: true }).mute).toBe(true)
  expect(mix({ ...settings, mute: true }, { playing: true, hidden: false }).mute).toBe(true)
})

test('background sound has its own slider, and drops to 30 percent of it off play, as music does', () => {
  expect(mix({ ...settings, background: 40 }, { playing: true, hidden: false }).background).toBeCloseTo(10 ** -1.2)
  expect(mix({ ...settings, background: 40 }, { playing: false, hidden: false }).background).toBeCloseTo(
    10 ** -1.2 * 0.3,
  )
  // Moving one slider never moves another bus.
  const louder = mix({ ...settings, background: 100 }, { playing: true, hidden: false })
  expect([louder.music, louder.effects]).toEqual([10 ** -0.8, 1])
})

test('a slider sets a loudness, not a linear gain: 0 is silent, 100 is full, and each step is the same change in decibels', () => {
  expect(loudness(0)).toBe(0)
  expect(loudness(100)).toBe(1)
  // Half way on the slider sounds about half as loud: 20 dB down, far under a gain of 0.5.
  expect(loudness(50)).toBeCloseTo(0.1)
  for (let value = 5; value <= 100; value += 5) {
    expect(loudness(value)).toBeGreaterThan(loudness(value - 5))
    if (value > 5) expect(decibels(value) - decibels(value - 5)).toBeCloseTo(2)
  }
})

test('every slider uses the loudness, and off play scales the gain to 30% (about 10 dB down)', () => {
  const levels = mix(settings, { playing: true, hidden: false })
  expect(levels.master).toBeCloseTo(loudness(80))
  expect(levels.music).toBeCloseTo(loudness(60))
  expect(levels.background).toBeCloseTo(loudness(70))
  expect(mix(settings, { playing: false, hidden: false }).music).toBeCloseTo(loudness(60) * 0.3)
})
