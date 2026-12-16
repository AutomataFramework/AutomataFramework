import { expect, test } from 'bun:test'
import { createParts } from '../../../src/features/parts/parts.ts'

/** A clock the test moves by hand. */
const handClock = () => {
  let now = 0
  const due = new Map<number, { at: number; run: () => void }>()
  let next = 1
  return {
    set: (run: () => void, ms: number): number => {
      const id = next++
      due.set(id, { at: now + ms, run })
      return id
    },
    clear: (id: number): void => void due.delete(id),
    pass(ms: number): void {
      now += ms
      for (const [id, one] of due) {
        if (one.at > now) continue
        due.delete(id)
        one.run()
      }
    },
  }
}

test('a pop-up shows its words and leaves by itself after 5 seconds', () => {
  const clock = handClock()
  const parts = createParts(clock)
  parts.say('copySaved')
  expect(parts.popups.get().map((p) => p.word)).toEqual(['copySaved'])
  clock.pass(4999)
  expect(parts.popups.get()).toHaveLength(1)
  clock.pass(1)
  expect(parts.popups.get()).toEqual([])
})

test('a pop-up with a button stays until it is pressed or closed, and pressing it does its job once', () => {
  const clock = handClock()
  const parts = createParts(clock)
  let reloads = 0
  parts.say('newVersion', { label: 'reload', does: () => (reloads += 1) })
  clock.pass(60_000)
  const [shown] = parts.popups.get()
  expect(shown?.action?.label).toBe('reload')
  parts.press(shown?.id ?? -1)
  parts.press(shown?.id ?? -1)
  expect(reloads).toBe(1)
  expect(parts.popups.get()).toEqual([])
})

test('the same words twice show once, and at most three pop-ups show, the oldest leaving first', () => {
  const parts = createParts(handClock())
  parts.say('a')
  parts.say('a')
  expect(parts.popups.get()).toHaveLength(1)
  for (const word of ['b', 'c', 'd']) parts.say(word)
  expect(parts.popups.get().map((p) => p.word)).toEqual(['b', 'c', 'd'])
})

test('a dialog answers with the button pressed; the safe answer is what Escape or B gives', async () => {
  const parts = createParts(handClock())
  const answer = parts.ask({
    title: 'flashingTitle',
    body: 'flashingBody',
    buttons: [
      { id: 'ok', label: 'flashingOk', main: true },
      { id: 'later', label: 'later' },
    ],
    safe: 'ok',
  })
  expect(parts.dialog.get()?.title).toBe('flashingTitle')
  parts.escape()
  expect(await answer).toBe('ok')
  expect(parts.dialog.get()).toBeNull()
})

test('dialogs wait in line: the second shows once the first is answered', async () => {
  const parts = createParts(handClock())
  const first = parts.ask({ title: 'one', buttons: [{ id: 'x', label: 'x' }], safe: 'x' })
  const second = parts.ask({ title: 'two', buttons: [{ id: 'y', label: 'y' }], safe: 'y' })
  expect(parts.dialog.get()?.title).toBe('one')
  parts.answer('x')
  expect(await first).toBe('x')
  expect(parts.dialog.get()?.title).toBe('two')
  parts.answer('nope')
  expect(parts.dialog.get()?.title).toBe('two')
  parts.answer('y')
  expect(await second).toBe('y')
})

// Step 10c: a pop-up with no room in play waits for the next screen. While it waits its 5 seconds do not run.
test('held, a pop-up does not leave; let go, it stays its whole 5 seconds from then', () => {
  const clock = handClock()
  const parts = createParts(clock)
  parts.say('copySaved')
  clock.pass(3000)
  parts.hold(true)
  clock.pass(60_000)
  expect(parts.popups.get()).toHaveLength(1)
  parts.say('noGraphicsCard')
  clock.pass(60_000)
  expect(parts.popups.get()).toHaveLength(2)
  parts.hold(false)
  clock.pass(4999)
  expect(parts.popups.get()).toHaveLength(2)
  clock.pass(1)
  expect(parts.popups.get()).toEqual([])
})
