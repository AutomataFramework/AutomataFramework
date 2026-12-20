import { expect, test } from 'bun:test'
import { stickPush } from '../../../src/features/touch-places/push.ts'

test('a stick reads nothing near its middle and at most a full push at its edge', () => {
  expect(stickPush(2, 0, 50)).toEqual([0, 0])
  expect(stickPush(25, 0, 50)).toEqual([0.5, 0])
  const [x, y] = stickPush(100, 100, 50)
  expect(Math.hypot(x, y)).toBeCloseTo(1)
})

test('G27: measure the push and dead zone along the stick axis before clamping', () => {
  expect(stickPush(50, 100, 50, 'horizontal')).toEqual([1, 0])
  expect(stickPush(100, -25, 50, 'vertical')).toEqual([0, -0.5])
  expect(stickPush(8, 100, 50, 'horizontal')).toEqual([0, 0])
})
