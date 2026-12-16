import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { guessNext } from '../../../src/features/preload/guess.ts'
import { preparePick } from '../../../src/features/preload/prepare.ts'

// Step 9 criteria 12 and 13: the guess is the menu's own main button; the pick is made once, while nothing else is
// done, and made fresh when what it was made from changes.

test('the guess: Continue when a save exists, else New game', () => {
  expect(guessNext(true)).toBe('continue')
  expect(guessNext(false)).toBe('new-game')
})

/** A stand-in for the browser's quiet time: each wait is kept until the test lets it run. */
const quiet = () => {
  const waiting: (() => void)[] = []
  return {
    waiting,
    idle: (run: () => void) => void waiting.push(run),
    runAll: () => waiting.splice(0).forEach((run) => run()),
  }
}

test('the pick is made once, only when the browser is quiet, from the guess at that time', () => {
  const hasSave = atom(false)
  const made: string[] = []
  const time = quiet()
  preparePick({ hasSave, prepare: async (pick) => void made.push(pick), drop() {}, changes: [], idle: time.idle })
  expect(made).toEqual([])
  hasSave.set(true)
  time.runAll()
  expect(made).toEqual(['continue'])
  time.runAll()
  expect(made).toEqual(['continue'])
})

test('a change to what the pick was made from drops it and makes it fresh, once per change', () => {
  const hasSave = atom(true)
  const setting = atom(0)
  const language = atom('en')
  const made: string[] = []
  let dropped = 0
  const time = quiet()
  preparePick({
    hasSave,
    prepare: async (pick) => void made.push(pick),
    drop: () => void (dropped += 1),
    changes: [setting.listen, language.listen],
    idle: time.idle,
  })
  time.runAll()
  setting.set(1)
  expect(dropped).toBe(1)
  time.runAll()
  language.set('es')
  hasSave.set(false)
  expect(dropped).toBe(3)
  time.runAll()
  expect(made).toEqual(['continue', 'continue', 'new-game'])
})

test('after the next frame, and without an idle callback (Safari) a short timer stands in', async () => {
  const made: string[] = []
  const frames: FrameRequestCallback[] = []
  const [real, realFrame] = [globalThis.requestIdleCallback, globalThis.requestAnimationFrame]
  Object.assign(globalThis, {
    requestIdleCallback: undefined,
    requestAnimationFrame: (run: FrameRequestCallback) => frames.push(run),
  })
  try {
    preparePick({ hasSave: atom(false), prepare: async (pick) => void made.push(pick), drop() {}, changes: [] })
    await new Promise((done) => setTimeout(done, 120))
    // No frame drawn yet (after a resize, the menu's game is drawn first): nothing is made ready.
    expect(made).toEqual([])
    frames.splice(0).forEach((run) => run(0))
    await new Promise((done) => setTimeout(done, 120))
    expect(made).toEqual(['new-game'])
  } finally {
    Object.assign(globalThis, { requestIdleCallback: real, requestAnimationFrame: realFrame })
  }
})
