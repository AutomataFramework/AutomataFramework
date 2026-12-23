import { expect, test } from 'bun:test'
import { seededRandom } from '@automataframework/core'
import { readGlb3D, readSkin3D, readSplats3D } from '../../../src/scene.ts'
import { samples, triangles } from '../../../src/bake/sample.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { bytes, bake, options } from '../bake/fixture.ts'
const model = checked(readGlb3D('hero', bytes))
const skin = checked(readSkin3D(model, 'hero'))
test('baking rounds the first seed addition before reducing it to 32 bits', () => {
  const large = samples(model, skin, { ...options, seed: Number.MAX_SAFE_INTEGER - 1 })
  const rounded = samples(model, skin, { ...options, seed: -1 })
  expect(large.next().value).toEqual(rounded.next().value)
})
const areas = [4.75, 1.5, 1.125, 0.84375, 1.125, 0.84375]
test('BAKE-5 and BAKE-8 each triangle receives its area share, positions and joint weights', () => {
  const settings = { ...options, density: { face: 1, hands: 1 } }
  const points = checked(readSplats3D('points', bake(settings))).splats[0]!
  const positions = model.meshes[0]!.positions
  const primitive = skin.primitives[0]!
  const random = seededRandom(settings.seed)
  const counts = Array<number>(72).fill(0)
  const total = areas.reduce((a, b) => a + b)
  const triangleAreas = counts.map((_, triangle) => {
    const lengths = [0, 1, 2]
      .map((axis) => {
        const values = [0, 1, 2].map((i) => positions[triangle * 9 + 3 * i + axis]!)
        return Math.max(...values) - Math.min(...values)
      })
      .filter(Boolean)
    return (lengths[0]! * lengths[1]!) / 2
  })
  const ends = triangleAreas.map((_, triangle) => triangleAreas.slice(0, triangle + 1).reduce((a, b) => a + b))
  let index = 0
  for (const { corners, shares, end } of samples(model, skin, settings)) {
    const triangle = corners[0]! / 3
    counts[triangle] = counts[triangle]! + 1
    const place = ((index + random()) / settings.count) * total
    expect(end).toBe(ends[triangle]!)
    expect(ends.findIndex((limit) => limit > place)).toBe(triangle)
    const root = Math.sqrt(random()),
      last = random()
    expect(shares).toEqual([1 - root, root * (1 - last), root * last])
    for (let axis = 0; axis < 3; axis++) {
      const value = corners.reduce((sum, corner, i) => sum + shares[i]! * positions[3 * corner + axis]!, 0)
      expect(Math.abs(points.positions[3 * index + axis]! - value)).toBeLessThan(1 / 65536)
    }
    const expected = Array<number>(7).fill(0)
    for (const [i, corner] of corners.entries())
      for (let slot = 4 * corner; slot < 4 * corner + 4; slot++) {
        const joint = primitive.joints[slot]!
        expected[joint] = expected[joint]! + shares[i]! * primitive.weights[slot]!
      }
    for (let slot = index * 4; slot < index * 4 + 4; slot++) {
      const joint = points.joints![slot]!
      expected[joint] = expected[joint]! - points.weights![slot]!
    }
    expect(Math.max(...expected.map(Math.abs))).toBeLessThan(1 / 16777216)
    index++
  }
  expect(index).toBe(settings.count)
  for (const [box, area] of areas.entries()) {
    const count = counts.slice(box * 12, box * 12 + 12).reduce((a, b) => a + b)
    expect(Math.abs(count - (area * settings.count) / total)).toBeLessThanOrEqual(1)
  }
  const exact = Array<number>(72).fill(0)
  for (const { corners } of samples(model, skin, { ...settings, count: total * 256 })) {
    const triangle = corners[0]! / 3
    exact[triangle] = exact[triangle]! + 1
  }
  expect(exact).toEqual(triangleAreas.map((area) => area * 256))
})
test('BAKE-6 head and hand points per area, and blended triangle density', () => {
  const counts = areas.map(() => 0)
  for (const { corners } of samples(model, skin, options)) {
    const box = Math.floor(corners[0]! / 36)
    counts[box] = counts[box]! + 1
  }
  const densities = counts.map((count, index) => count / areas[index]!)
  for (const [index, ratio] of [1, 4, 1, 3, 1, 3].entries())
    expect(Math.abs(densities[index]! / densities[0]! / ratio - 1)).toBeLessThan(0.05)
  const mixed = structuredClone(skin)
  mixed.primitives[0]!.joints[0] = 3
  mixed.primitives[0]!.joints[4] = 4
  expect(triangles(model, mixed, options).result[0]!.factor).toBe(5 / 3)
})

test('baked scales include the coverage factor and preserve the 10:1 disc ratio', () => {
  const points = checked(readSplats3D('points', bake())).splats[0]!
  const { total } = triangles(model, skin, options)
  let index = 0
  for (const { factor } of samples(model, skin, options)) {
    const radius = 1.274 * Math.sqrt(total / (options.count * factor * Math.PI)) * Math.sqrt(3)
    expect(points.scales.slice(index, index + 3)).toEqual([radius, radius, radius / 10].map(Math.fround))
    index += 3
  }
  expect(index).toBe(points.scales.length)
})

test('covered triangles are never sampled, with or without cloth weights', () => {
  // The second box stands in for skin under clothes, which binds to no cloth particle but carries the attributes.
  const covered = Array.from({ length: 12 }, (_, i) => 12 + i)
  const hidden = { ...model, source: { ...model.source, extras: { automataCovered: covered } } }
  const primitive = skin.primitives[0]!
  const { length } = primitive.joints
  const cloth = { joints: Array<number>(length).fill(0), weights: Array<number>(length).fill(0) }
  for (const primitives of [[primitive], [{ ...primitive, cloth }]]) {
    const picked = [...samples(hidden, { ...skin, primitives }, options)]
    expect(picked).toHaveLength(options.count)
    expect(picked.filter(({ corners }) => covered.includes(corners[0]! / 3))).toEqual([])
    expect(triangles(hidden, { ...skin, primitives }, options).result).toHaveLength(60)
  }
})
