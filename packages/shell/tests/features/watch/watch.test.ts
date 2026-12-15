import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { wireReplay } from '../../../src/features/watch/watch.ts'

// The page fits the picture on the next frame; here the next frame is now.
Object.assign(globalThis, { requestAnimationFrame: (next: () => void) => next() })

/** The page's side of a replay, with stand-ins for the parts it reads. */
function wired(offersSpeed: boolean, view: 'screen' | 'replay' = 'screen') {
  const kept = { gameSpeed: 50, motion: 0 }
  const parts = {
    navigator: { view: atom({ kind: view }) },
    session: { slow: () => 1, same: () => null, debugSpeed: atom(1), state: () => ({ tick: 7 }) },
    viewer: { speed: atom('fast'), at: atom({ first: 0, now: 7, last: 90 }) },
    settings: { get: (name: string) => kept[name as keyof typeof kept] },
    fit: () => undefined,
    offersSpeed,
  }
  return wireReplay(parts as unknown as Parameters<typeof wireReplay>[0])
}

test('Game speed counts only in a game that offers its slider', () => {
  expect(wired(true).speed()).toBe(0.5)
  expect(wired(false).speed()).toBe(1)
})

test("in a replay the replay's own speed counts, and replay() reads the moment shown", () => {
  expect(wired(true, 'replay').speed()).toBe(2)
  expect(wired(true, 'replay').replay()).toEqual({ tick: 7, first: 0, last: 90, speed: 'fast', same: null })
  expect(wired(true).replay()).toBeNull()
})
