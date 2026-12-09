import { expect, test } from 'bun:test'
import { loudness, mix } from '../../../src/features/sound/sound.ts'

const decibels = (value: number): number => 20 * Math.log10(loudness(value))
// No slider at 100 or 0, so a bus left linear (or left out of the curve) gives another number and fails.
const settings = { master: 80, music: 60, effects: 50, background: 70, mute: false }
// The curve's own numbers, written out so the tests do not lean on `loudness` alone: 80, 70, 60 and 50 are 8, 12, 16
// and 20 dB down.
const at80 = 10 ** -0.4
const at70 = 10 ** -0.6
const at60 = 10 ** -0.8
const at50 = 0.1

test('in play the buses take the sliders as they are, each on the loudness curve', () => {
  const levels = mix(settings, { playing: true, hidden: false })
  expect(levels.master).toBeCloseTo(at80, 4)
  expect(levels.music).toBeCloseTo(at60, 4)
  expect(levels.effects).toBeCloseTo(at50, 4)
  expect(levels.background).toBeCloseTo(at70, 4)
  expect(levels.mute).toBe(false)
})

test('off play, music drops to 30 percent of its gain; effects stay', () => {
  const off = mix(settings, { playing: false, hidden: false })
  expect(off.music).toBeCloseTo(at60 * 0.3, 4)
  expect(off.effects).toBeCloseTo(at50, 4)
})

test('a hidden page and Mute silence everything', () => {
  expect(mix(settings, { playing: true, hidden: true }).mute).toBe(true)
  expect(mix({ ...settings, mute: true }, { playing: true, hidden: false }).mute).toBe(true)
})

test('background sound has its own slider, and drops to 30 percent of its gain off play, as music does', () => {
  expect(mix({ ...settings, background: 40 }, { playing: true, hidden: false }).background).toBeCloseTo(10 ** -1.2, 4)
  expect(mix({ ...settings, background: 40 }, { playing: false, hidden: false }).background).toBeCloseTo(
    10 ** -1.2 * 0.3,
    4,
  )
  // Moving one slider never moves another bus.
  const louder = mix({ ...settings, background: 100 }, { playing: true, hidden: false })
  expect(louder.music).toBeCloseTo(at60, 4)
  expect(louder.effects).toBeCloseTo(at50, 4)
})

test('a slider sets a loudness, not a linear gain: 0 is silent, 100 is full, and each step is the same change in decibels', () => {
  expect(loudness(0)).toBe(0)
  expect(loudness(100)).toBe(1)
  // Half way on the slider sounds about half as loud: 20 dB down, far under a gain of 0.5.
  expect(loudness(50)).toBeCloseTo(at50, 4)
  for (let value = 5; value <= 100; value += 5) {
    expect(loudness(value)).toBeGreaterThan(loudness(value - 5))
    if (value > 5) expect(decibels(value) - decibels(value - 5)).toBeCloseTo(2, 4)
  }
})
