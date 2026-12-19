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
