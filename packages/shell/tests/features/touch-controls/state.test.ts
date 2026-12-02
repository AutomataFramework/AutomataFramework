import { expect, test } from 'bun:test'
import { wantsTouch } from '../../../src/features/touch-controls/state.ts'

test('only ?touch in the address asks for the touch controls on a computer', () => {
  expect(wantsTouch('?touch')).toBe(true)
  expect(wantsTouch('?debug&touch')).toBe(true)
  expect(wantsTouch('?touchy=1')).toBe(false)
  expect(wantsTouch('')).toBe(false)
})
