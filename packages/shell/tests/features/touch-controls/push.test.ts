import { expect, test } from 'bun:test'
import { stickPush } from '../../../src/features/touch-controls/push.ts'

test('a stick reads nothing near its middle and at most a full push at its edge', () => {
  expect(stickPush(2, 0, 50)).toEqual([0, 0])
  expect(stickPush(25, 0, 50)).toEqual([0.5, 0])
  const [x, y] = stickPush(100, 100, 50)
  expect(Math.hypot(x, y)).toBeCloseTo(1)
})
