import { expect, test } from 'bun:test'
import { deviceCanBuzz } from '../../../src/features/page/buzz.ts'

const device = (vibrate: boolean, coarse: boolean) => ({
  navigator: (vibrate ? { vibrate: () => true } : {}) as unknown as Navigator,
  matchMedia: ((query: string) => ({ matches: query === '(pointer: coarse)' && coarse })) as Window['matchMedia'],
})

test('a device can buzz only when its browser can vibrate it and a finger is its main pointer', () => {
  expect(deviceCanBuzz(device(true, true))).toBe(true)
  // A computer's browser may have vibrate and do nothing with it.
  expect(deviceCanBuzz(device(true, false))).toBe(false)
  // Safari on an iPad has no vibrate.
  expect(deviceCanBuzz(device(false, true))).toBe(false)
})
