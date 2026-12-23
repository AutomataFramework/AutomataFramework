import { expect, test } from 'bun:test'
import { brightness, oklab, srgbToLinear } from '../src/index.ts'

test('sRGB decoding includes the threshold in the linear segment', () => {
  expect(srgbToLinear(0)).toBe(0)
  expect(srgbToLinear(0.04045)).toBe(0.04045 / 12.92)
  expect(srgbToLinear(0.5)).toBeCloseTo(0.21404114048223255, 14)
  expect(srgbToLinear(1)).toBe(1)
})

test('brightness weights red, green and blue in channel order', () => {
  expect(brightness(1, 0, 0)).toBe(0.2126)
  expect(brightness(0, 1, 0)).toBe(0.7152)
  expect(brightness(0, 0, 1)).toBe(0.0722)
})

test('Oklab converts a mixed sRGB swatch to lightness and two colour axes', () => {
  const [lightness, a, b] = oklab('#123456')
  expect(lightness).toBeCloseTo(0.3191684205750771, 14)
  expect(a).toBeCloseTo(-0.023387372396987016, 14)
  expect(b).toBeCloseTo(-0.06857614920398591, 14)
})
