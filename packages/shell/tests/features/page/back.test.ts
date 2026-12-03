import { expect, test } from 'bun:test'
import { followBack } from '../../../src/features/page/back.ts'

/** A stand-in page: a history of entries, a Back button, and the shell's steps as a number. */
function standIn(on = true, left = 0) {
  const events = new EventTarget()
  // `left`: entries a page before a reload pushed, with the reloaded page on the last of them.
  const entries: unknown[] = [null, ...Array.from({ length: left }, (_, n) => ({ automataStep: n + 1 }))]
  let at = left
  let depth = 0
  const backs: number[] = []
  const history = {
    get state(): unknown {
      return entries[at]
    },
    pushState(state: unknown): void {
      entries.splice(at + 1, entries.length, state)
      at += 1
    },
    go(by: number): void {
      at += by
      events.dispatchEvent(Object.assign(new Event('popstate'), { state: entries[at] }))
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
    pressBack: () => history.go(-1),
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
