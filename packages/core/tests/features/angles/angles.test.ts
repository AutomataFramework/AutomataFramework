import { expect, test } from 'bun:test'
import { angleOf, arcCosine, cosine, sine } from '../../../src/index.ts'

test('angles repeat bit for bit across quadrants and the ends of the unit interval', () => {
  for (let index = 0; index < 1000; index++) {
    const value = (2 * index) / 999 - 1
    const radians = value * 32 * Math.PI
    const horizontal = Math.cos(radians)
    const vertical = Math.sin(radians)
    const measure = () => [sine(radians), cosine(radians), arcCosine(value), angleOf(vertical, horizontal)]
    const expected = [vertical, horizontal, Math.acos(value), Math.atan2(vertical, horizontal)]
    const first = measure()
    measure().forEach((answer, position) => {
      expect(answer).toBe(first[position]!)
      expect(Math.abs(answer - expected[position]!)).toBeLessThan(1e-12)
    })
  }
})
