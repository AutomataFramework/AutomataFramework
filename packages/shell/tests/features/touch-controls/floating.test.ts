import { expect, test } from 'bun:test'
import { stickPlace, stickTakes } from '../../../src/features/floating-stick/floating.ts'
import { stickPush } from '../../../src/features/touch-places/push.ts'

test('every home quadrant takes edge and centre presses even on short stages', () => {
  for (const box of [
    { width: 640, height: 212 },
    { width: 360, height: 492 },
  ]) {
    for (const x of [66, box.width - 66])
      for (const y of [64, box.height - 64]) {
        const home = { x, y, radius: 39 }
        for (const across of [0, box.width / 2 - 1, box.width / 2, box.width - 1])
          for (const down of [0, box.height / 2 - 1, box.height / 2, box.height - 1]) {
            expect(stickTakes([across, down], box, home, [home])).toBe(
              across < box.width / 2 === x < box.width / 2 && down < box.height / 2 === y < box.height / 2,
            )
          }
        expect(stickTakes([x, y], box, home, [home])).toBe(true)
        expect(stickTakes([-1, y], box, home, [home])).toBe(false)
      }
  }
})

test('only the visible action disc can claim a tap in the stick quadrant', () => {
  const box = { width: 360, height: 492 }
  const home = { x: 76, y: 416, radius: 52 }
  const style = { x: 178, y: 364, radius: 30 }
  expect(stickTakes([126, 364], box, home, [home, style])).toBe(true)
  expect(stickTakes([150, 364], box, home, [home, style])).toBe(false)
  expect(stickPush(200, 0, 52)).toEqual([1, 0])
})

test('the floating disc stays inside every edge and follows interior presses exactly', () => {
  const box = { width: 640, height: 212 }
  expect(stickPlace([224, 182], 39, box)).toEqual([224, 173])
  expect(stickPlace([200, 150], 39, box)).toEqual([200, 150])
  expect(stickPlace([3, 4], 39, box)).toEqual([39, 39])
  expect(stickPlace([639, 4], 39, box)).toEqual([601, 39])
  expect(stickPlace([3, 211], 39, box)).toEqual([39, 173])
  expect(stickPlace([639, 211], 39, box)).toEqual([601, 173])
})

test('a box smaller than the disc keeps its top left in view', () => {
  expect(stickPlace([50, 50], 52, { width: 100, height: 100 })).toEqual([52, 52])
})
