import { expect, test } from 'bun:test'
import {
  createEngine,
  schemaFromJson,
  createSimulation,
  addEffectorEffect2D,
  effectorForces,
  setEffector2D,
  subjectName,
  position2D,
  step,
  serialize,
  restoreState,
} from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { module3D, plainLook3D } from '@automataframework/3d'
import { loadPhysics3D, physicsModule3D, addBody3D, bodyVelocity3D } from '@automataframework/physics'
import { liveWorld } from '../packages/physics/src/world/world.ts'
import { snapshotOf } from '../packages/core/src/content-set/snapshot.ts'

const base = { id: 'wind', effect: 'wind', enabled: true, strength: 10, affects: ['bodies', 'springs', 'particles'] }
const origin = { x: 0, y: 0, z: 0 }
test('extension effects act in key order and the same point and tick give the same force', async () => {
  const volume = { ...base, shape: { box: { x: 4, y: 6 } }, direction2D: { x: 3, y: 4 } }
  const scene = {
    kind: 'scene2D',
    format: 1,
    id: 'room',
    objects: [{ id: 'fan', position2D: { x: 0, y: 0 }, components: { effector2D: volume } }],
  }
  const seen: string[] = []
  const { plan } = await createEngine()
    .add(module2D({ scene: 'room' }), {
      name: 'lift',
      build(engine) {
        addEffectorEffect2D(engine, {
          name: 'rise',
          params: schemaFromJson({
            type: 'object',
            properties: { rate: { type: 'number' } },
            required: ['rate'],
            additionalProperties: false,
          }),
          force(point, effector, tick) {
            return { x: point.x, y: effector.strength + tick }
          },
          act(_simulation, thing) {
            seen.push(thing.key)
          },
        })
      },
    })
    .build()
  using simulation = createSimulation(plan, snapshotOf([scene], { room: scene }, 0), { players: 1, seed: 4 })
  const point = { x: 2, y: 0 }
  const sample = () => effectorForces(simulation, '2D', 'springs')!(point, { x: 1, y: 0 })
  expect(sample()).toMatchObject({ x: 6, y: 8 })
  for (const [effect, x] of [
    ['attract', -10],
    ['repel', 10],
    ['drag', -10],
  ] as const) {
    setEffector2D(simulation, 'wind', { effect })
    expect(sample().x).toBe(x)
  }
  setEffector2D(simulation, 'wind', { effect: 'rise', params: { rate: 1 } })
  simulation.spawn(position2D, subjectName({ name: 'zebra' }))
  simulation.spawn(position2D, subjectName({ name: 'ant' }))
  simulation.spawn(position2D({ x: 3, y: 0 }), subjectName({ name: 'outside' }))
  step(simulation, [])
  expect(seen).toEqual(['entity:name:ant', 'entity:name:zebra'])
  expect(sample()).toEqual(sample())
  expect(sample()).toMatchObject({ x: 2, y: 11 })
  setEffector2D(simulation, 'wind', { params: { rate: false } })
  expect(sample).toThrow()
})
test('wind pushes a rigid body and a collider action saves every disabled shape', async () => {
  const volume = { ...base, shape: { box: { x: 4, y: 4, z: 4 } }, direction3D: { x: 1, y: 0, z: 0 } }
  const scene = {
    kind: 'scene3D',
    format: 2,
    id: 'room',
    objects: [{ id: 'fan', position3D: origin, components: { effector3D: volume } }],
  }
  const { plan } = await createEngine()
    .add(module3D({ scene: 'room', looks: [plainLook3D()] }), physicsModule3D(await loadPhysics3D()))
    .build()
  using simulation = createSimulation(plan, snapshotOf([scene], { room: scene }, 0), { players: 1, seed: 5 })
  const box = { shape: 'box', size3D: { x: 1, y: 1, z: 1 } } as const
  addBody3D(simulation, 'crate', { type: 'rigidbody', shapes: [box, box] }, origin)
  step(simulation, [])
  expect(bodyVelocity3D(simulation, 'crate').x).toBeGreaterThan(0)
  const collider = plan.actions.get('collider')!
  const set = (enabled: boolean) => collider.run(simulation, { body: 'crate', shape: 'all', enabled }, { own: {} })
  const enabled = () => {
    const live = liveWorld(simulation)
    const body = live.world.getRigidBody(live.bodies.get('crate')!)
    return [body.collider(0).isEnabled(), body.collider(1).isEnabled()]
  }
  set(false)
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  set(true)
  expect(enabled()).toEqual([true, true])
  restoreState(saved, simulation)
  expect(enabled()).toEqual([false, false])
})
