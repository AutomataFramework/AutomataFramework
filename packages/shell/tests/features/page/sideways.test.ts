import { expect, test } from 'bun:test'
import { needsTurning } from '../../../src/features/page/sideways.ts'

const upright = { width: 360, height: 640, coarse: true }

test('only a wide game on a touch screen held upright asks to be turned', () => {
  const wide = { size: [640, 360] as const, grows: 'wider' as const }
  expect(needsTurning(wide, upright)).toBe(true)
  expect(needsTurning(wide, { width: 640, height: 360, coarse: true })).toBe(false)
  // A computer window that is tall is not a phone to turn.
  expect(needsTurning(wide, { width: 500, height: 900, coarse: false })).toBe(false)
  // A tall game is happy upright.
  expect(needsTurning({ size: [360, 640], grows: 'wider' }, upright)).toBe(false)
  // A square game fits either way.
  expect(needsTurning({ size: [400, 400], grows: 'none' }, upright)).toBe(false)
})

/** Whether a 640 by 360 game that grows `grows` asks an upright phone to turn. */
const asks = (grows?: 'both' | 'wider' | 'taller' | 'none'): boolean =>
  needsTurning({ size: [640, 360], ...(grows ? { grows } : {}) }, upright)

test('10c, criterion 9: a wide game asks to be turned only when it does not grow taller', () => {
  expect(asks('wider')).toBe(true)
  expect(asks('none')).toBe(true)
  expect(asks('taller')).toBe(false)
  expect(asks('both')).toBe(false)
  // Left out, a game grows both ways.
  expect(asks()).toBe(false)
})
