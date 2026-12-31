import { expect, test } from 'bun:test'
import { createVoices, seededRandom } from '../../../src/audio/voices.ts'

// The voices decide which effects may play (Object Pool in its small form). No Web Audio and no clock of their own:
// the time is handed in, and the random is a seeded one that belongs to the sound, never the game's.

test('criterion 5: with 40 started and none ending, 16 play, and they are the newest 16', () => {
  const voices = createVoices({ random: seededRandom(1) })
  const playing: number[] = []
  for (let n = 0; n < 40; n += 1) {
    const voice = voices.start(`star-${n}`, n, 0.05)
    if (!voice) throw new Error('a different sound is never held back')
    for (const old of voice.evict) playing.splice(playing.indexOf(old), 1)
    playing.push(voice.voice)
    expect(voices.count()).toBe(Math.min(16, n + 1))
  }
  expect(playing).toHaveLength(16)
  expect(voices.count()).toBe(16)
  // Each new one after the 16th gave up exactly one: the one that started first.
  expect(voices.start('star-40', 40, 0)?.evict).toEqual([playing[0] as number])
})

test('criterion 5: a voice that ends frees its place, and ending one twice changes nothing', () => {
  const voices = createVoices({ random: seededRandom(1) })
  const first = voices.start('chime', 0, 0)
  const second = voices.start('jump', 0, 0)
  expect(voices.count()).toBe(2)
  voices.end(first?.voice ?? -1)
  voices.end(first?.voice ?? -1)
  expect(voices.count()).toBe(1)
  voices.end(second?.voice ?? -1)
  expect(voices.count()).toBe(0)
})

test('criterion 6: the same sound again within 0.1 s is dropped; at 0.1 s it plays', () => {
  const voices = createVoices({ random: seededRandom(1) })
  const played = [0, 0.099, 0.1].map((now) => voices.start('chime', now, 0.05) !== undefined)
  expect(played).toEqual([true, false, true])
  expect(voices.count()).toBe(2)
})

test('criterion 6: one frame asking twice makes one sound, and a different sound is never held back', () => {
  const voices = createVoices({ random: seededRandom(1) })
  expect(voices.start('chime', 3, 0.05)).toBeDefined()
  expect(voices.start('chime', 3, 0.05)).toBeUndefined()
  expect(voices.start('jump', 3, 0.05)).toBeDefined()
  expect(voices.start('hit', 3.01, 0.05)).toBeDefined()
  expect(voices.count()).toBe(3)
})

const speeds = (seed: number, spread: number) => {
  const voices = createVoices({ random: seededRandom(seed) })
  return [0, 1, 2, 3, 4].map((n) => voices.start('chime', n, spread)?.rate ?? Number.NaN)
}

test('criterion 7: each copy plays a little higher or lower, inside its spread, the same for the same seed', () => {
  const first = speeds(7, 0.05)
  expect(first.every((rate) => rate >= 0.95 && rate <= 1.05)).toBe(true)
  expect(new Set(first).size).toBeGreaterThan(1)
  expect(speeds(7, 0.05)).toEqual(first)
  expect(speeds(7, 0)).toEqual([1, 1, 1, 1, 1])
  const wide = speeds(7, 0.5)
  expect(wide.every((rate) => rate >= 0.5 && rate <= 1.5)).toBe(true)
  // A spread past 0.5 is held at 0.5, and one below 0 is none.
  expect(speeds(7, 3)).toEqual(wide)
  expect(speeds(7, -1)).toEqual([1, 1, 1, 1, 1])
})

test('the seeded random gives numbers from 0 up to 1, and the same ones for the same seed', () => {
  const a = seededRandom(42)
  const b = seededRandom(42)
  const numbers = Array.from({ length: 100 }, () => a())
  expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true)
  expect(Array.from({ length: 100 }, () => b())).toEqual(numbers)
})

const levels = (repeat: boolean) => {
  const voices = createVoices({ random: seededRandom(8) })
  expect(voices.start('plain', 0, 0)?.gain).toBe(1)
  return [1, 2, 3, 4].map((time) => {
    const voice = voices.start('hit', time, 0.05, 0.04)!
    if (repeat) expect(voices.start('hit', time, 0.05, 0.04)).toBeUndefined()
    return voice.gain
  })
}

test('gain spread is opt-in, repeatable and consumes no random values for dropped effects', () => {
  const first = levels(true)
  expect(first).toEqual(levels(false))
  expect(new Set(first).size).toBeGreaterThan(1)
  expect(first.every((gain) => gain >= 0.96 && gain <= 1.04)).toBe(true)
})
