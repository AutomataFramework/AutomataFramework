import { expect, test } from 'bun:test'
import { splats } from '../../../src/bake-write/splats.ts'
import { samples } from '../../../src/bake/sample.ts'
import { readGlb, readSkin } from '../../../src/scene.ts'
import { bendyFull, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { options } from '../bake/fixture.ts'

test('lower sleeve splats stop at the open cuff and keep their full overlap mid-sleeve', () => {
  const model = checked(readGlb('sleeve', glb(bendyFull())))
  const skin = checked(readSkin(model, 'sleeve'))
  const arm = skin.joints.findIndex(({ name }) => name === 'lowerarm_l')
  const settings = { ...options, interpolateBindings: true }
  Object.assign(model.source, { extras: { automataRegions: 1 } })
  // The short first row puts interior triangles just behind the cuff at y = 0.
  Object.assign(model.meshes[0]!, {
    positions: [0, 0.008, 0.08, 0.16].flatMap((y) => [-0.08, 0, 0.08].flatMap((x) => [x, y, 0])),
    indices: [0, 1, 3, 4, 6, 7].flatMap((i) => [i, i + 1, i + 4, i, i + 4, i + 3]),
    normals: Array.from({ length: 12 }, () => [0, 0, 1]).flat(),
    regions: new Uint8Array(12).fill(17),
  })
  skin.primitives[0] = {
    joints: Array.from({ length: 12 }, () => [arm, 0, 0, 0]).flat(),
    weights: Array.from({ length: 12 }, () => [1, 0, 0, 0]).flat(),
  }
  const cloud = splats(model, skin, settings)
  let nearest = 0,
    near = 0,
    middle = 0
  for (const [index, point] of [...samples(model, skin, settings)].entries()) {
    if (point.border.length || Math.abs(cloud.positions[3 * index]!) > 0.04) continue
    const distance = cloud.positions[3 * index + 1]!
    const radius = point.size * 2.15
    const [length, width, depth] = cloud.scales.slice(3 * index, 3 * index + 3)
    if (distance < radius) {
      if (distance < radius / 2) nearest++
      else near++
      const limit = Math.max(distance, radius / 2)
      expect(length).toBeCloseTo(limit, 7)
      expect(width).toBeCloseTo(limit, 7)
      expect(depth!).toBeLessThanOrEqual(limit * 0.99 + 1e-8)
    } else if (distance > 0.06 && distance < 0.1) {
      middle++
      expect(length).toBe(Math.fround(radius))
      expect(width).toBe(Math.fround(radius))
    }
  }
  expect(nearest).toBeGreaterThan(0)
  expect(near).toBeGreaterThan(0)
  expect(middle).toBeGreaterThan(0)
})
