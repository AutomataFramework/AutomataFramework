import { expect, test } from 'bun:test'
import { followBack } from '../../../src/features/page/back.ts'

/** A stand-in page: a history of entries, a Back button, and the shell's steps as a number. */
function standIn(on = true) {
  const events = new EventTarget()
  const entries: unknown[] = [null]
  let at = 0
  let depth = 0
  const backs: number[] = []
  const history = {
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
