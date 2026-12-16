// Step 7, criterion 10: the mouse arrow gets out of the way in play.
import { expect, test } from 'bun:test'
import { padBusy, pointerShows } from '../../../src/features/pointer/pointer.ts'

const play = { playing: true, debug: false, used: 'mouse', still: 0 } as const

test('a mouse that moved shows its arrow; still for 3 s it hides, and not at 2.999 s', () => {
  expect(pointerShows(play)).toBe(true)
  expect(pointerShows({ ...play, still: 2999 })).toBe(true)
  expect(pointerShows({ ...play, still: 2999.999 })).toBe(true)
  expect(pointerShows({ ...play, still: 3000 })).toBe(false)
})

test('a key or a pad hides the arrow at once; a move shows it again', () => {
  expect(pointerShows({ ...play, used: 'keys' })).toBe(false)
  expect(pointerShows({ ...play, used: 'pad' })).toBe(false)
  expect(pointerShows({ ...play, used: 'mouse', still: 0 })).toBe(true)
})

test('never hidden on a screen, nor while the ?debug window is open', () => {
  expect(pointerShows({ ...play, playing: false, used: 'keys', still: 9000 })).toBe(true)
  expect(pointerShows({ ...play, debug: true, used: 'keys', still: 9000 })).toBe(true)
})

// Critic C, round 1, C2: the shell sees a pad press itself, so a pad after a mouse move hides the arrow at once.
const pad = (pressed: boolean, axis = 0) => ({ buttons: [{ pressed }], axes: [axis] }) as unknown as Gamepad
test('a pad is busy while a button is held or a stick is pushed past half, and not at rest', () => {
  expect(padBusy([])).toBe(false)
  expect(padBusy([null, pad(false, 0.4)])).toBe(false)
  expect(padBusy([null, pad(true)])).toBe(true)
  expect(padBusy([pad(false, -0.6)])).toBe(true)
})
