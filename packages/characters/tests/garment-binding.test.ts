import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { appearance, bindCloth, buildOutfit, buildHair } from '../src/author.ts'
import { shapeBody } from './files.ts'
import { rig } from '../../3d/tests/features/figure-live/parts.ts'

const squared = (a: readonly number[], b: ArrayLike<number>) => a.reduce((sum, v, i) => sum + (v - b[i]!) ** 2, 0)
for (const name of ['keeper', 'watchman'])
  test(name + ' blends garment springs by distance and orders parents by depth', { timeout: 60000 }, () => {
    const recipe = appearance(
      JSON.parse(
        readFileSync(new URL('../../examples-3d/figure/public/content/' + name + '.json', import.meta.url), 'utf8'),
      ),
    )
    const body = shapeBody(recipe.base, recipe.body)
    const garment = buildOutfit(body, recipe.outfit)
    const hair = buildHair(body, recipe.hair)
    const binding = bindCloth(garment, hair)
    assert.deepEqual(binding, bindCloth(garment, hair))
    const {
      particles,
      garment: { _CLOTH_PARTICLES: indices, _CLOTH_WEIGHTS: weights },
    } = binding
    const springs = particles.flatMap((node, index) =>
      node.kind === 'spring' && node.region !== 'hair' ? [{ node, index }] : [],
    )
    const pins = springs.filter(({ node }) => node.pinned)
    const gaps = springs.map(({ node }) =>
      Math.sqrt(Math.min(...pins.map((pin) => squared(node.position, pin.node.position)))),
    )
    const longest = Math.max(...gaps)
    assert.ok(longest > 0)
    for (const [i, { node, index }] of springs.entries()) {
      assert.equal(node.depth, gaps[i]! / longest)
      if (i) assert.ok(node.depth! >= springs[i - 1]!.node.depth!)
      if (node.pinned) {
        assert.equal(node.depth, 0)
        continue
      }
      const parent = particles[node.parent]!
      assert.ok(node.parent < index && parent.kind === 'spring' && parent.depth! < node.depth!)
      const nearer = springs.filter((entry) => entry.node.depth! < node.depth!)
      assert.equal(
        squared(node.position, parent.position),
        Math.min(...nearer.map((entry) => squared(node.position, entry.node.position))),
      )
    }
    const beneath: number[] = []
    const bands = new Set<number>()
    const position = (vertex: number) => garment.positions.subarray(vertex * 3, vertex * 3 + 3)
    for (const group of garment.groups) {
      for (const vertex of group.bands) {
        if (!beneath.length) continue
        const point = Array.from(position(vertex))
        const distance = (other: number) => squared(point, position(other))
        const nearest = beneath.reduce((best, other) => (distance(other) < distance(best) ? other : best))
        for (const slots of [indices, weights])
          assert.deepEqual(slots.slice(vertex * 4, vertex * 4 + 4), slots.slice(nearest * 4, nearest * 4 + 4))
        bands.add(vertex)
      }
      beneath.push(...group.surface)
    }
    const accessory = recipe.outfit.findIndex(
      (item) => item.worn && item.slot === (name === 'keeper' ? 'waist' : 'strap'),
    )
    assert.ok(accessory >= 0)
    const start = garment.layers.slice(0, accessory).reduce((sum, layer) => sum + layer.positions.length / 3, 0)
    const count = garment.layers[accessory]!.positions.length / 3
    for (let vertex = start; vertex < start + count; vertex++) {
      assert.ok(bands.has(vertex))
      assert.ok(weights[vertex * 4]! < 1)
    }
    const fixed = new Set(garment.rigid)
    for (let i = 0; i < weights.length; i += 4) {
      const slots = weights.slice(i, i + 4)
      assert.ok(Math.abs(slots.reduce((sum, v) => sum + v, 0) - 1) < 1e-6)
      if (bands.has(i / 4)) continue
      const point = Array.from(garment.positions.slice((i / 4) * 3, (i / 4) * 3 + 3))
      const closest = springs
        .map(({ node, index }) => ({ index, squared: squared(point, node.position), pinned: node.pinned }))
        .toSorted((a, b) => a.squared - b.squared)
      if (fixed.has(i / 4) || (closest[0]!.pinned && closest[0]!.squared === 0)) {
        assert.deepEqual([...slots], [1, 0, 0, 0])
        continue
      }
      assert.ok(Math.max(...slots) < 1)
      const inverse = closest.slice(0, 3).map((item) => 1 / (item.squared + 1e-6))
      const total = inverse.reduce((sum, v) => sum + v, 0)
      for (let j = 0; j < 3; j++) {
        assert.equal(indices[i + j], closest[j]!.index)
        assert.ok(Math.abs(slots[j]! - ((1 - slots[3]!) * inverse[j]!) / total) < 1e-6)
      }
      if (slots[3]) assert.equal(particles[indices[i + 3]!]!.kind, 'flexion')
    }
  })

test('a rigid surface without samples keeps a valid pinned anchor', () => {
  const mesh = { positions: new Float32Array(), pins: [], joints: [], weights: [] }
  const garment = {
    ...mesh,
    positions: Float32Array.of(1, 2, 3),
    joints: [0, 0, 0, 0],
    weights: [1, 0, 0, 0],
    rigid: [0],
    rig,
    free: [],
    groups: [],
    panels: [],
  }
  const result = bindCloth(garment, mesh)
  const anchor = result.particles[result.garment['_CLOTH_PARTICLES'][0]!]!
  assert.ok(anchor.kind === 'spring' && anchor.pinned)
  assert.deepEqual([...result.garment['_CLOTH_WEIGHTS']], [1, 0, 0, 0])
})
