import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  hashState,
  restoreState,
  serialize,
  step,
  type Simulation,
} from '@automataframework/core'
import { addBody2D, applyBodyImpulse2D, bodyVelocity2D, loadPhysics2D, physicsModule2D } from '../../../src/2d.ts'
import {
  addBody3D,
  bodyRotation3D,
  loadPhysics3D,
  physicsModule3D,
  setBodyAngularVelocity,
} from '../../../src/index.ts'
import { point, start } from '../../lib/physics.ts'

function replay(simulation: Simulation) {
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  function advance() {
    for (let tick = 0; tick < 30; tick++) step(simulation, [])
    return hashState(simulation)
  }
  const expected = advance()
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(advance()).toBe(expected)
}

test('a planar impulse adds momentum in newton seconds and survives an immediate save', async () => {
  const physics = physicsModule2D(await loadPhysics2D(), () => ({ pixelsPerMetre: 32, gravity2D: { x: 0, y: 0 } }))
  const { plan, content } = await createEngine().add(physics).build()
  using simulation = createSimulation(plan, content, start)
  addBody2D(
    simulation,
    'crate',
    {
      type: 'rigidbody',
      velocity2D: { x: 10, y: 0 },
      shapes: [{ shape: 'box', size2D: { x: 32, y: 32 }, density: 2 }],
    },
    { x: 0, y: 0 },
  )
  serialize(simulation)
  applyBodyImpulse2D(simulation, 'crate', { x: 2, y: -1 })
  expect(bodyVelocity2D(simulation, 'crate')).toEqual({ x: 42, y: -16 })
  replay(simulation)
})

test('setting spatial spin replaces angular velocity and survives an immediate save', async () => {
  const { plan, content } = await createEngine()
    .add(physicsModule3D(await loadPhysics3D()))
    .build()
  using simulation = createSimulation(plan, content, start)
  addBody3D(simulation, 'ball', { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 1 }] }, point(0))
  setBodyAngularVelocity(simulation, 'ball', point(-1))
  serialize(simulation)
  setBodyAngularVelocity(simulation, 'ball', point(Math.PI))
  replay(simulation)
  const rotation = bodyRotation3D(simulation, 'ball')
  expect(rotation.y).toBeCloseTo(Math.SQRT1_2, 3)
  expect(rotation.w).toBeCloseTo(Math.SQRT1_2, 3)
})
