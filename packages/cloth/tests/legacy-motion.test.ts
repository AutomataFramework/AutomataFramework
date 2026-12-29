import { expect, test } from 'bun:test'
import type { SecondaryFigure } from '@automataframework/3d'
import { legacyPlayback } from './motion-page.ts'
import { bones, figure, flag } from './panels.ts'

test('legacy comparisons isolate each figure and reset on release and restart', () => {
  const playback = legacyPlayback()
  const large = figure(flag, 1)
  const small = figure({ ...flag, rows: 2 }, 2)
  function step(actor: SecondaryFigure, tick: number, wind: number) {
    const offsets = new Float32Array(actor.springs.length * 3).fill(NaN)
    playback.step(actor, bones, tick, wind, offsets)
    expect(offsets.every(Number.isFinite)).toBe(true)
    return offsets
  }

  step(large, 0, 6)
  step(small, 0, -6)
  expect(step(large, 1, 6).at(-3)!).toBeGreaterThan(0)
  expect(step(small, 1, -6).at(-3)!).toBeLessThan(0)

  playback.release(large)
  expect(step(large, 2, 6).every((value) => value === 0)).toBe(true)
  expect(step(small, 2, -6).at(-3)!).toBeLessThan(0)

  playback.clear()
  for (const actor of [small, large]) expect(step(actor, 3, 6).every((value) => value === 0)).toBe(true)
})
