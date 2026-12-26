import { test, expect } from 'bun:test'
import { prefabKind3D, resolveScene3D, sceneKind3D } from '@automataframework/3d/scene'
import { contentValue, serialize } from '@automataframework/core'
import {
  addBody3D,
  addSceneBodies3D,
  bodyPosition3D,
  loadPhysics3D,
  moveBodyTo3D,
  physicsComponents3D,
} from '../../../src/index.ts'
import { emptyWorld, point } from '../../lib/physics.ts'

const engine = await loadPhysics3D()
const cube = { id: 'box', shape: 'box', size3D: { x: 1, y: 1, z: 1 } } as const
function saved(type: string) {
  const game = emptyWorld(engine)
  try {
    const scene = contentValue(sceneKind3D({ components: physicsComponents3D }), {
      format: 2,
      kind: 'scene3D',
      id: 'yard',
      objects: [{ id: 'crate', position3D: point(1), components: { body3D: { type, shapes: [cube] } } }],
    })
    addSceneBodies3D(game.own, resolveScene3D(scene))
    game.advance(3)
    return serialize(game.state).physics
  } finally {
    game.own.destroy()
  }
}

test('legacy scene body types produce the same snapshot bytes', () => {
  expect(saved('fixed')).toEqual(saved('static'))
  expect(saved('dynamic')).toEqual(saved('rigidbody'))
  expect(saved('dynamic')).not.toEqual(saved('static'))
})
test('legacy prefab bodies and partial overrides upgrade before validation', () => {
  const options = { components: physicsComponents3D }
  const body3D = { type: 'fixed', shapes: [cube] }
  const objects = [{ id: 'lid', components: { body3D } }]
  const prefab = contentValue(prefabKind3D(options), { format: 1, kind: 'prefab3D', id: 'crate', objects })
  expect(prefab.objects[0]!.components?.body3D).toEqual({ ...body3D, type: 'static' })
  const overrides = { lid: { components: { body3D: { type: 'dynamic' } } } }
  const scene = contentValue(sceneKind3D(options), {
    format: 2,
    kind: 'scene3D',
    id: 'yard',
    prefabs: { crate: { objects } },
    objects: [{ id: 'box', prefab: 'crate', overrides }],
  })
  expect(scene.prefabs!.crate!.objects).toEqual(prefab.objects)
  expect(scene.objects[0]!.overrides!.lid!.components?.body3D).toEqual({ type: 'rigidbody' })
  expect(physicsComponents3D.body3D.safeParse(body3D).success).toBe(false)
})
test('a position-driven platform carries a crate in 3D', () => {
  const game = emptyWorld(engine)
  try {
    addBody3D(
      game.own,
      'lift',
      { type: 'kinematic', movedBy: 'position', shapes: [{ ...cube, size3D: { x: 6, y: 1, z: 4 } }] },
      point(0),
    )
    addBody3D(game.own, 'crate', { type: 'rigidbody', lockRotation: true, shapes: [cube] }, point(1))
    expect(() => moveBodyTo3D(game.own, 'crate', point(2))).toThrow(/crate.*rigidbody/)
    for (let tick = 1; tick <= 120; tick++) {
      moveBodyTo3D(game.own, 'lift', { ...point(0), x: tick / 60 })
      game.advance(1)
    }
    expect(bodyPosition3D(game.own, 'crate').x).toBeGreaterThan(1.7)
  } finally {
    game.own.destroy()
  }
})
