import { expect, test } from 'bun:test'
import { mix } from '../../../src/features/sound/sound.ts'

const settings = { master: 80, music: 60, effects: 100, background: 70, mute: false }

test('in play the buses take the sliders as they are', () => {
  expect(mix(settings, { playing: true, hidden: false })).toEqual({
    master: 0.8,
    music: 0.6,
    effects: 1,
    background: 0.7,
    mute: false,
  })
})

test('off play, music drops to 30 percent of its slider; effects stay', () => {
  const off = mix(settings, { playing: false, hidden: false })
  expect(off.music).toBeCloseTo(0.18)
  expect(off.effects).toBe(1)
})

test('a hidden page and Mute silence everything', () => {
  expect(mix(settings, { playing: true, hidden: true }).mute).toBe(true)
  expect(mix({ ...settings, mute: true }, { playing: true, hidden: false }).mute).toBe(true)
})

test('background sound has its own slider, and drops to 30 percent of it off play, as music does', () => {
  expect(mix({ ...settings, background: 40 }, { playing: true, hidden: false }).background).toBeCloseTo(0.4)
  expect(mix({ ...settings, background: 40 }, { playing: false, hidden: false }).background).toBeCloseTo(0.12)
  // Moving one slider never moves another bus.
  const louder = mix({ ...settings, background: 100 }, { playing: true, hidden: false })
  expect([louder.music, louder.effects]).toEqual([0.6, 1])
})
