import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cameras3D,
  cameraSweep3D,
  createOrbitCamera3D,
  createShoulderCamera3D,
  fadeSweep3D,
  updateOrbitCamera3D,
  updateShoulderCamera3D,
} from '../../../src/scene.ts'
import { wall, world3D } from '../../lib/world.ts'

const settings = cameras3D({
  orbit: { pitch: 0 },
  shoulder: { restPitch: 0, restTier: 'far', tiers: { near: 1.5, middle: 3.5, far: 6 } },
})
const zero = { x: 0, y: 0, z: 0 }
const input = {
  look: { stick: zero, drag: zero, mouse: zero },
  target: {
    body: 'player',
    position3D: zero,
    velocity3D: zero,
    facing3D: { ...zero, z: -1 },
    landed: 0,
    grounded: true,
  },
  fadeable: ['partition', 'distant'],
  recenter: false,
}
const blockers = [
  wall('post', 0.8, 'props'),
  wall('partition', 1),
  wall('trunk', 1.3, 'props'),
  wall('railing', 1.5, 'props'),
  wall('actor', 0.5, 'actors'),
]

test('RST-34 fade owners cannot shorten a collision sweep or either camera arm', () => {
  const simulation = testSimulation()
  const from = { ...zero, y: settings.shoulder.headHeight }
  const to = { ...from, z: 5 }
  const world = world3D([...blockers, wall('solid', 4)])
  const collision = () => cameraSweep3D(world, from, to, 0.3, { skip: input.fadeable })
  const before = collision()
  assert.equal(before.hit?.body, 'solid')
  assert.deepEqual(cameraSweep3D(world, from, to, 0.3, { mask: ['world', 'props'], skip: input.fadeable }), before)
  const owners = fadeSweep3D(world, input, to, settings.shoulder)
  assert.deepEqual(owners.toSorted(), ['partition', 'post', 'railing', 'trunk'])
  assert.deepEqual(collision(), before)
  const shoulder = createShoulderCamera3D(settings)
  const orbit = createOrbitCamera3D(settings)
  const clear = world3D(blockers)
  updateShoulderCamera3D(simulation, shoulder, input, clear, 1, settings)
  updateOrbitCamera3D(simulation, orbit, input, clear, 1, settings)
  assert.equal(shoulder.length, 6)
  assert.equal(orbit.arm.value, 5)
  for (const camera of [shoulder, orbit]) assert.deepEqual(Object.keys(camera.fades), owners.toSorted())
})

test('only the segment from player focus to the settled camera fades', () => {
  const simulation = testSimulation()
  const shoulder = createShoulderCamera3D(settings)
  const orbit = createOrbitCamera3D(settings)
  const post = wall('thin', 0.6, 'props')
  post.low3D.x = -0.05
  post.high3D.x = 0.05
  const world = world3D([post, wall('solid', 2), wall('hidden', 3, 'props'), wall('distant', 4)])
  updateShoulderCamera3D(simulation, shoulder, input, world, 1, settings)
  updateOrbitCamera3D(simulation, orbit, input, world, 1, settings)
  for (const camera of [shoulder, orbit]) assert.deepEqual(camera.fades, { thin: 11 / 12 })
  assert.equal(shoulder.length, 1.4)
  assert.equal(orbit.arm.value, 1.4)
})
