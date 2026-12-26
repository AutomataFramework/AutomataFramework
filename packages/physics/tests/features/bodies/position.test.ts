import { test, expect } from 'bun:test'
import { serialize } from '@automataframework/core'
import { addBody3D, bodyPosition3D, loadPhysics3D, moveBodyTo3D, physicsComponents3D } from '../../../src/index.ts'
import { emptyWorld, point } from '../../lib/physics.ts'

const engine = await loadPhysics3D()
const cube = { id: 'box', shape: 'box', size3D: { x: 1, y: 1, z: 1 } } as const
function saved(type: string) {
  const game = emptyWorld(engine)
  try {
    const body = physicsComponents3D.body3D.parse({ type, shapes: [cube] })
    addBody3D(game.own, 'crate', body, point(1))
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
