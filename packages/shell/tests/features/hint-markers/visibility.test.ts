import { expect, test } from 'bun:test'
import { markerSpots } from '../../../src/features/hint-markers/markers.ts'

test('a hidden projection leaves no ring or hit target and keeps the next marker tied to its own action', () => {
  const things = [0, 1].map((first) => ({ first, at: { x: first, y: 1 }, hints: [], name: undefined }))
  const spots = markerSpots(
    { things, lit: 1, litHere: 0, litThing: 1 },
    ({ x }) => ({ x: 100, y: 120, visible: x === 1 }),
    { left: 10, top: 20 } as DOMRect,
    22,
    { left: 0, top: 0, right: 300, bottom: 300 },
    [],
  )
  expect(spots).toEqual([{ index: 1, x: 90, y: 100 }])
})
