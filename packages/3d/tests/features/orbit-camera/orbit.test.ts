import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { length3D, subtract3D } from '@automataframework/core'
import {
  cameras3D,
  createOrbitCamera3D,
  createShoulderCamera3D,
  forward3D,
  orbitCamera3D,
  orbitShot3D,
  updateOrbitCamera3D,
  updateShoulderCamera3D,
  yaw3D,
} from '../../../src/scene.ts'
import { wall, world3D } from '../../lib/world.ts'
import { room } from '../../fixtures/orbit-room/game.ts'

function rig(orbit = {}) {
  const settings = cameras3D({ orbit })
  const camera = createOrbitCamera3D(settings)
  const look = { stick: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, mouse: { x: 0, y: 0 } }
  const target = {
    body: 'player',
    position3D: { x: 0, y: 0, z: 0 },
    velocity3D: { x: 0, y: 0, z: 0 },
    facing3D: forward3D(-120),
    grounded: true,
    landed: 0,
  }
  const input = { look, target, recenter: false }
  let tick = 0
  function run(count = 1) {
    for (let index = 0; index < count; index++)
      updateOrbitCamera3D(testSimulation(), camera, input, null, ++tick, settings)
  }
  return { camera, input, look, settings, run }
}

test('CAM-66 default shot and overrides from camera data', () => {
  const shot = orbitShot3D(createOrbitCamera3D())
  const offset = subtract3D(shot.position3D, shot.target3D)
  expect(length3D(offset)).toBeCloseTo(5)
  expect(offset.x).toBe(0)
  expect(offset.y).toBeCloseTo(1.71)
  expect(offset.z).toBeCloseTo(4.698)
  expect(shot.fieldOfView).toBe(56)
  const { camera, settings, input, run } = rig({
    distance: 7,
    pitch: -30,
    yaw: 45,
    playerTurns: false,
    turnSpeed: 1,
    fieldOfView: 55,
  })
  run()
  input.target.position3D.x = 10
  run()
  expect(camera.pivot3D.x).toBeGreaterThan(0)
  expect(camera.pivot3D.x).toBeLessThan(10)
  expect(camera.pivot3D.y).toBe(1.55)
  expect(camera).toMatchObject({ pitch: -30, yaw: 45, arm: { value: 7 } })
  expect(orbitShot3D(camera, settings).fieldOfView).toBe(55)
  expect(settings.orbit.turnSpeed).toBeCloseTo(57.296)
})

test('CAM-67 stick rate, locks and pitch stops', () => {
  const { camera, look, run } = rig()
  look.stick.x = 1
  run(10)
  const start = camera.yaw
  run(60)
  expect(camera.yaw - start).toBeCloseTo(114.6, 1)
  look.mouse.y = 10
  run()
  expect(camera.pitch).toBe(-80)
  look.mouse.y = -10
  run()
  expect(camera.pitch).toBe(-5)
  for (const options of [{ playerTurns: false }, { lockYaw: true }, { lockPitch: true }]) {
    const locked = rig(options)
    for (const channel of Object.values(locked.look)) channel.x = channel.y = 1
    locked.run()
    expect(locked.camera.yaw === 0).toBe(!options.lockPitch)
    expect(locked.camera.pitch === -20).toBe(!options.lockYaw)
  }
})

test('CAM-68 orbit errors identify the field and fix in one sentence', () => {
  for (const [key, value] of [
    ['distance', 0],
    ['distance', -1],
    ['distance', NaN],
    ['distance', Infinity],
    ['pitch', 95],
    ['fieldOfView', 200],
    ['turnSpeed', -1],
    ['yaw', '1'],
    ['unknown', 1],
  ] as const)
    expect(() => orbitCamera3D({ [key]: value })).toThrow(
      new RegExp('^"orbit[.]' + key + '" (must be |is unknown and should be removed)[^.]*[.]$'),
    )
})

test('CAM-69 pull in immediately, skip the player and at most four fadeable bodies, recover smoothly', () => {
  const simulation = testSimulation()
  const pillar = room.find((body) => body.tags.includes('keep'))!
  const { camera, input, settings } = rig({ pitch: 0 })
  const fadeable = ['a', 'b', 'c', 'd', 'e']
  const boxes = [wall('player', 0), ...fadeable.map((id, index) => wall(id, 1 + index * 0.5)), wall(pillar.id, 4)]
  updateOrbitCamera3D(simulation, camera, { ...input, fadeable }, world3D(boxes), 1, settings)
  expect(orbitShot3D(camera).position3D.z).toBeCloseTo(2.4)
  updateOrbitCamera3D(simulation, camera, input, world3D([wall(pillar.id, 2)]), 2, settings)
  expect(orbitShot3D(camera).position3D.z).toBeCloseTo(1.4)
  for (let tick = 3; tick < 60; tick++) {
    const before = camera.arm.value
    updateOrbitCamera3D(simulation, camera, input, null, tick, settings)
    expect(camera.arm.value).toBeGreaterThanOrEqual(before)
    expect(camera.arm.value).toBeLessThanOrEqual(5)
    if (tick === 3) expect(camera.arm.value).toBeLessThan(5)
  }
  expect(camera.arm.value).toBeCloseTo(5)
})

test('CAM-71 same coast as shoulder, recenter in 18 ticks', () => {
  const { camera, input, look, run } = rig()
  const shoulder = createShoulderCamera3D()
  for (let tick = 1; tick <= 10; tick++) {
    look.stick.x = tick <= 5 ? 1 : 0
    run()
    updateShoulderCamera3D(testSimulation(), shoulder, input, null, tick)
    expect(camera.yaw).toBe(shoulder.yaw)
  }
  expect(camera.speed.x).toBe(0)
  input.recenter = true
  run()
  input.recenter = false
  run(16)
  const end = yaw3D(input.target.facing3D)
  expect(camera.yaw).not.toBeCloseTo(end)
  run()
  expect(camera.yaw).toBeCloseTo(end)
})

test('aim help slows a drag over a visible target and leaves the mouse alone', () => {
  const aimTargets = [{ id: 'center', position3D: { x: 0, y: 1.5, z: 0 }, radius: 1 }]
  for (const channel of ['drag', 'mouse'] as const) {
    const { camera, input, look } = rig()
    look[channel].x = 0.05
    updateOrbitCamera3D(testSimulation(), camera, { ...input, aimTargets }, null, 1)
    if (channel === 'mouse') expect(camera.yaw).toBeCloseTo(1.25)
    else {
      expect(camera.yaw).toBeGreaterThan(0)
      expect(camera.yaw).toBeLessThan(2)
    }
  }
})
