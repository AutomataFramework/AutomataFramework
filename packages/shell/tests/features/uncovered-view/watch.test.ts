import { expect, test } from 'bun:test'
import type { SafeBox } from '../../../src/features/safe-box/safe-box.ts'
import { watchUncovered } from '../../../src/features/uncovered-view/watch.ts'

test('G2, G8: intersect fractional safe and canvas edges once, in game box pixels', () => {
  const published: SafeBox[] = []
  const box = { querySelector: () => null } as unknown as HTMLElement
  const watcher = watchUncovered(box, (rectangle) => published.push(rectangle))
  const safe = { left: 16.25, top: 3, width: 300.25, height: 400.5 }
  const canvas = { left: 12, top: 10.5, width: 350, height: 360.25 }
  watcher.update(safe, canvas, [])
  watcher.update({ ...safe }, { ...canvas }, [])
  expect(published).toEqual([{ left: 16.25, top: 10.5, width: 300.25, height: 360.25 }])
  expect(watcher.searches()).toBe(1)
})

test('Pause keeps eight pixels of clearance across the letterbox edge', () => {
  const published: SafeBox[] = []
  const watcher = watchUncovered({ querySelector: () => null } as unknown as HTMLElement, (rectangle) =>
    published.push(rectangle),
  )
  const safe = { left: 0, top: 0, width: 640, height: 480 }
  const pause = { closest: () => null, getBoundingClientRect: () => ({ width: 48, height: 48, bottom: 60 }) }
  watcher.placed({ getBoundingClientRect: () => safe, querySelectorAll: () => [pause] } as unknown as HTMLElement)
  for (const top of [59, 60, 64, 68, 72]) watcher.update(safe, { ...safe, top, height: 320 }, [])
  expect(published.map((box) => box.top)).toEqual([68, 68, 68, 68, 72])
})

test('G14: only touch with a measuring button reserves space, and the corner adds none', () => {
  const safe = { left: 0, top: 0, width: 640, height: 360 }
  const probe = { getBoundingClientRect: () => ({ height: 58 }) }
  let use = false
  const box = {
    querySelector: (selector: string) => (selector === '.act-measure' && use ? probe : null),
  } as unknown as HTMLElement
  const published: SafeBox[] = []
  const watcher = watchUncovered(box, (rectangle) => published.push(rectangle))
  watcher.update(safe, safe, [], true)
  expect(watcher.row()).toBeUndefined()
  use = true
  watcher.update(safe, safe, [], true)
  expect(watcher.row()?.slots).toHaveLength(3)
  expect(published.at(-1)?.height).toBeLessThan(safe.height)
  watcher.update(safe, safe, [], false)
  expect(published.at(-1)).toEqual(safe)
  const narrow = { ...safe, width: 160, height: 100 }
  watcher.update(narrow, narrow, [], true)
  expect(watcher.row()?.kept).toBe(false)
  expect(published.at(-1)).toEqual(narrow)
})
