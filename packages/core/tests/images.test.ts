import { expect, test } from 'bun:test'
import { createImageColour, createImageGradient, createImageNoise, createImageChecked } from '../src/index.ts'
test('A-29 plain image bytes use RGB order, opaque alpha and a local seed', () => {
  expect(createImageColour(1, 1, 0x123456).bytes).toEqual([18, 52, 86, 255])
  expect(createImageGradient(1, 2, 0, 0xffffff).bytes).toEqual([0, 0, 0, 255, 255, 255, 255, 255])
  expect(createImageChecked(2, 2, 0, 0xff0000).bytes.filter((_, index) => index % 4 === 0)).toEqual([0, 255, 255, 0])
  expect(createImageNoise(5, 6, 4)).toEqual(createImageNoise(5, 6, 4))
  expect(createImageNoise(5, 6, 4)).not.toEqual(createImageNoise(5, 6, 5))
})
