import { expect, test } from 'bun:test'
import { reference } from './reference.ts'

test('CAM-76 closed wall blends the nearest face once, preserving the solid targets', async () => {
  const [bare, half, solid] = await Promise.all([reference(0), reference(0.5), reference(1)])
  expect(half.owner).toEqual(bare.owner)
  expect(half.depth).toEqual(bare.depth)
  const seen = new Set<number>()
  let error = 0
  half.colour.forEach((value, index) => {
    const pixel = index >> 2
    seen.add(bare.owner[pixel]!)
    if (bare.owner[pixel] === 2 && value !== bare.colour[index]) throw new Error('Covered foreground')
    error = Math.max(error, Math.abs(value - (solid.colour[index]! + bare.colour[index]!) / 2))
  })
  expect(seen.size).toBe(3)
  expect(solid.owner[120 * 320 + 160]).toBe(3)
  expect(half.owner[120 * 320 + 160]).toBe(1)
  expect(error).toBeLessThanOrEqual(1)
})
test('CAM-80 Less motion hides partial draws only', async () => {
  const [bare, solid] = await Promise.all([reference(-1), reference(1)])
  await Promise.all(
    ([1, 2] as const).map(async (level) => {
      expect(await reference(0.999, level)).toEqual(bare)
      expect(await reference(1, level)).toEqual(solid)
    }),
  )
})
