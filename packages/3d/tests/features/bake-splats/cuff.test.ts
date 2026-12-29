import { expect, test } from 'bun:test'
import { splats } from '../../../src/bake-write/splats.ts'
import { samples } from '../../../src/bake/sample.ts'
import { readGlb, readSkin } from '../../../src/scene.ts'
import { bendyFull, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { options } from '../bake/fixture.ts'

function* panelSplats(joint: string, overlap: number) {
  const model = checked(readGlb('panel', glb(bendyFull())))
  const skin = checked(readSkin(model, 'panel'))
  const jointIndex = skin.joints.findIndex(({ name }) => name === joint)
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
    joints: Array.from({ length: 12 }, () => [jointIndex, 0, 0, 0]).flat(),
    weights: Array.from({ length: 12 }, () => [1, 0, 0, 0]).flat(),
  }
  const cloud = splats(model, skin, settings)
  for (const [index, point] of [...samples(model, skin, settings)].entries()) {
    if (Math.abs(cloud.positions[3 * index]!) > 0.04) continue
    const height = cloud.positions[3 * index + 1]!
    const distance = Math.min(height, 0.16 - height)
    const radius = point.size * overlap
    const [length, width, depth] = cloud.scales.slice(3 * index, 3 * index + 3)
    yield { point, height, distance, radius, length, width, depth }
  }
}

function checkSleeve(joint: string, overlap: number) {
  let nearest = 0,
    near = 0,
    middle = 0,
    opposite = 0,
    rim = 0
  for (const { point, height, distance, radius, length, width, depth } of panelSplats(joint, overlap)) {
    if (point.border.length) {
      if (point.border.length === 1 && distance < radius && point.border[0]!.tangent.x) {
        rim++
        expect(length).toBe(Math.fround(radius))
      }
      continue
    }
    if (distance < radius) {
      if (height > 0.08) opposite++
      else if (distance < radius / 2) nearest++
      else near++
      const limit = Math.max(distance, radius / 2)
      expect(length).toBeCloseTo(limit, 7)
      expect(width).toBeCloseTo(limit, 7)
      expect(depth!).toBeLessThanOrEqual(limit * 0.99 + 1e-8)
    } else if (height > 0.06 && height < 0.1) {
      middle++
      expect(length).toBe(Math.fround(radius))
      expect(width).toBe(Math.fround(radius))
    }
  }
  expect(nearest).toBeGreaterThan(0)
  expect(near).toBeGreaterThan(0)
  expect(middle).toBeGreaterThan(0)
  expect(opposite).toBeGreaterThan(0)
  expect(rim).toBeGreaterThan(0)
}

test('upper and lower sleeve splats stop at open cuffs and keep their full overlap mid-sleeve', () => {
  checkSleeve('lowerarm_l', 2.15)
  checkSleeve('upperarm_l', 1.82)
})

test('torso splats keep both axes at full size near open shell borders', () => {
  let near = 0
  for (const { point, distance, radius, length, width } of panelSplats('spine_01', 1.04)) {
    if (point.border.length || distance >= radius) continue
    near++
    expect(length).toBe(Math.fround(radius))
    expect(width).toBe(Math.fround(radius))
  }
  expect(near).toBeGreaterThan(0)
})
