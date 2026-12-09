import { expect, test } from 'bun:test'
import { followBack } from '../../../src/features/page/back.ts'

/**
 * A stand-in page: a history of entries, a Back button, and the shell's steps as a number. `slow` is WebKit's way: a
 * `go` lands later (`land`); a push made before it lands drops it, and so does a second `go`: one popstate comes, not two.
 */
function standIn(on = true, left = 0, slow = false) {
  const events = new EventTarget()
  // `left`: entries a page before a reload pushed, with the reloaded page on the last of them.
  const entries: unknown[] = [null, ...Array.from({ length: left }, (_, n) => ({ automataStep: n + 1 }))]
  let at = left
  let depth = 0
  const backs: number[] = []
  let pending: number | undefined
  const move = (by: number): void => {
    at += by
    events.dispatchEvent(Object.assign(new Event('popstate'), { state: entries[at] }))
  }
  const history = {
    get state(): unknown {
      return entries[at]
    },
    pushState(state: unknown): void {
      pending = undefined
      entries.splice(at + 1, entries.length, state)
      at += 1
    },
    go(by: number): void {
      if (!slow) move(by)
      else pending ??= by
    },
  }
  const back = followBack({
    on,
    history,
    events,
    depth: () => depth,
    back: () => {
      backs.push(depth)
      depth -= 1
    },
  })
  return {
    back,
    entries: () => entries.slice(0, at + 1).length,
    setDepth: (next: number) => {
      depth = next
      back.sync()
    },
    pressBack: () => move(-1),
    land: () => {
      const by = pending
      pending = undefined
      if (by !== undefined) move(by)
    },
    gesture: () => events.dispatchEvent(new Event('keydown')),
    backs,
  }
}

test('nothing is pushed before the first gesture; after it, one entry per step', () => {
  const page = standIn()
  page.setDepth(1)
  expect(page.entries()).toBe(1)
  page.gesture()
  expect(page.entries()).toBe(2)
  page.setDepth(3)
  expect(page.entries()).toBe(4)
})

test("Back undoes one step; the shell's own way back takes its entries away without a step more", () => {
  const page = standIn()
  page.gesture()
  page.setDepth(2)
  page.pressBack()
  expect(page.backs).toEqual([2])
  expect(page.entries()).toBe(2)
  // Escape on the screen: the shell goes back, and the page's history goes with it.
  page.setDepth(0)
  expect(page.entries()).toBe(1)
  expect(page.backs).toEqual([2])
})

test('off (in a frame, or "backGesture": false), it pushes nothing', () => {
  const page = standIn(false)
  page.gesture()
  page.setDepth(2)
  expect(page.entries()).toBe(1)
})

test('after a reload on a deeper screen, the entries left from before are settled: one Back leaves the page', () => {
  const page = standIn(true, 3)
  expect(page.entries()).toBe(1)
  expect(page.backs).toEqual([])
  page.gesture()
  page.setDepth(1)
  expect(page.entries()).toBe(2)
  // The settling's own popstate was skipped, so the next Back is a step.
  page.pressBack()
  expect(page.backs).toEqual([1])
})

test("a screen that opens before the shell's own way back has landed waits for it, so the next Back is a step", () => {
  const page = standIn(true, 0, true)
  page.gesture()
  page.setDepth(2)
  // Escape closes a question, and a new one opens at once, before the page has gone back.
  page.setDepth(1)
  page.setDepth(2)
  page.land()
  expect(page.entries()).toBe(3)
  // The player's Back closes the question: the shell's skipped popstate is not left waiting to swallow it.
  page.pressBack()
  expect(page.backs).toEqual([2])
  expect(page.entries()).toBe(2)
})

test("two of the shell's own ways back in a row go one at a time, so the next Back is a step", () => {
  const page = standIn(true, 0, true)
  page.gesture()
  page.setDepth(3)
  // Escape closes a question, then the screen goes back too, before the page has gone back once.
  page.setDepth(2)
  page.setDepth(1)
  page.land()
  page.land()
  expect(page.entries()).toBe(2)
  page.pressBack()
  expect(page.backs).toEqual([1])
})
