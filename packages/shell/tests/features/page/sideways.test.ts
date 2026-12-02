import { expect, test } from 'bun:test'
import { needsTurning } from '../../../src/features/page/sideways.ts'

test('only a wide game on a touch screen held upright asks to be turned', () => {
  const wide: [number, number] = [640, 360]
  expect(needsTurning(wide, { width: 360, height: 640, coarse: true })).toBe(true)
  expect(needsTurning(wide, { width: 640, height: 360, coarse: true })).toBe(false)
  // A computer window that is tall is not a phone to turn.
  expect(needsTurning(wide, { width: 500, height: 900, coarse: false })).toBe(false)
  // A tall game is happy upright.
  expect(needsTurning([360, 640], { width: 360, height: 640, coarse: true })).toBe(false)
  // A square game fits either way.
  expect(needsTurning([400, 400], { width: 360, height: 640, coarse: true })).toBe(false)
})
