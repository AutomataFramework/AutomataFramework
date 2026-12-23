import { expect, test } from 'bun:test'
import { linearToSrgb, srgbToLinear } from '../src/index.ts'

test('every sRGB byte survives a linear round trip', () => {
  for (let byte = 0; byte < 256; byte++) {
    expect(Math.round(255 * linearToSrgb(srgbToLinear(byte / 255)))).toBe(byte)
  }
})

test('the transfer functions include their thresholds in the linear segment', () => {
  expect(linearToSrgb(0.0031308)).toBe(12.92 * 0.0031308)
  expect(srgbToLinear(0.04045)).toBe(0.04045 / 12.92)
})
