import { shapeBody } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import { expect, spyOn, test } from 'bun:test'
import { figureTextureCache } from '@automataframework/3d'
import * as drape from '../src/garment-drape/constraints.ts'
import { simulateCloth } from '../src/draw.ts'
import { defaultAppearance } from '../src/author.ts'

test('RST-118 a live step calls neither authoring constraint nor capsule test', () => {
  const recipe = defaultAppearance(automataBase[0].id)
  const { rig } = shapeBody(recipe.base, recipe.body)
  const constraint = spyOn(drape, 'distanceConstraint3D')
  const capsule = spyOn(drape, 'collide3D')
  try {
    const motion = simulateCloth({
      rig,
      order: [0, 1],
      particles: [
        {
          kind: 'spring',
          region: 'hem',
          parent: -1,
          position: [0, 0, 0],
          joints: [0, 0, 0, 0],
          weights: [1, 0, 0, 0],
          pinned: false,
        },
        { kind: 'flexion', joint: 1, direction: [0, 0, 1], gain: 0.02 },
      ],
    })
    const rows = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0])
    motion.step(rows, 0, 5)
    expect(motion.step(rows, 1, 5)[0]).toBeGreaterThan(0)
    expect(constraint).toHaveBeenCalledTimes(0)
    expect(capsule).toHaveBeenCalledTimes(0)
  } finally {
    constraint.mockRestore()
    capsule.mockRestore()
  }
})

test('RST-43 layers share one offset texture upload per drawn tick', () => {
  const cache = figureTextureCache<object>()
  const offsets = new Float32Array(512)
  const first = { offsets, revision: 1 }
  const texture = {}
  cache.set(first, texture)
  expect(cache.changed(first)).toBe(true)
  expect(cache.get({ ...first })).toBe(texture)
  expect(cache.changed({ ...first })).toBe(false)
  expect(cache.changed({ offsets, revision: 2 })).toBe(true)
  expect(cache.changed({ offsets: offsets.slice(), revision: 2 })).toBe(true)
})
