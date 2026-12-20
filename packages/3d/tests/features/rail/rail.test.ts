import { expect, test } from 'bun:test'
import { nearestOnRail3D, railPoint3D, cameraComponents3D } from '../../../src/scene.ts'
test('CAM-110 interpolate whole spans and project on the flat with earliest ties', () => {
  const points3D = [0, 4, 8].map((x) => ({ x, y: 3, z: 0 }))
  const rail = { points3D }
  points3D.forEach((point, index) => expect(railPoint3D(rail, index)).toEqual(point))
  expect(railPoint3D(rail, 0.5).x).toBe(1.75)
  const beside = { x: 4, y: 30, z: 2 }
  expect(nearestOnRail3D(rail, beside)).toBeCloseTo(1, 2)
  const folded = { points3D: [...points3D, { x: 4, y: 30, z: 0 }] }
  expect(nearestOnRail3D(folded, beside)).toBe(1)
  const run = () => nearestOnRail3D(folded, { ...beside, x: 2.345 })
  expect(run()).toBe(run())
  expect(
    cameraComponents3D.rail3D.safeParse({ points3D: Array.from({ length: 65 }, () => ({ ...beside })) }).success,
  ).toBe(false)
})
