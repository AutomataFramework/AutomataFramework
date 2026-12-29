import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { groundGame } from '../../../../physics/tests/fixtures/capsule-ground/game.ts'
import { capsuleFeet } from '../../../../physics/src/index.ts'
import {
  createSimulationHost,
  step,
  newState,
  secondsFromTicks,
  stepSecondOrder,
  secondOrderState,
  ticksPerSecond,
} from '@automataframework/core'
import {
  cameras3D,
  shoulderShot,
  createShoulderCamera,
  forward,
  moveDirection,
  shorterTurn,
  updateShoulderCamera,
  yaw as yawAngle,
} from '../../../src/scene.ts'

function rig(settings = cameras3D()) {
  const camera = createShoulderCamera(settings)
  const look = { stick: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, mouse: { x: 0, y: 0 } }
  const target = {
    body: 'player',
    position3D: { x: 0, y: 0, z: 0 },
    velocity3D: { x: 0, y: 0, z: 0 },
    facing3D: forward(-170),
    grounded: true,
    landed: 0,
  }
  let tick = 0
  function run(count = 1, recenter = false) {
    for (let index = 0; index < count; index++)
      updateShoulderCamera(
        testSimulation(),
        camera,
        { look, target, recenter: recenter && index === 0 },
        null,
        ++tick,
        settings,
      )
  }
  return { camera, look, target, run }
}

test('CAM-14 to CAM-16 ramp, coast, dead zone, drag, mouse and pitch limits', () => {
  const { camera, look, run } = rig()
  look.stick.x = 0.15
  run(600)
  expect(camera.yaw).toBe(0)
  look.drag.x = 1
  run()
  expect(camera.yawTarget * 57.29577951308232).toBeCloseTo(40)
  expect(camera.yaw).toBe(0)
  look.drag.x = 0
  look.mouse.x = 1
  run()
  expect(camera.yawTarget * 57.29577951308232).toBeCloseTo(65)
  expect(camera.yaw).toBeGreaterThan(0)
  look.mouse.x = 0
  look.stick.x = 1
  run(50)
  const start = camera.yaw
  run(ticksPerSecond)
  expect(Math.abs(shorterTurn(start, camera.yaw))).toBeCloseTo(180)
  look.stick.x = 0
  run(8)
  expect(camera.look.stickSpeed).toBeGreaterThan(0)
  run()
  expect(camera.look.stickSpeed).toBe(0)
  look.mouse.y = 4
  run()
  look.mouse.y = 0
  run(50)
  expect(camera.pitch).toBe(-60)
  look.mouse.y = -6
  look.stick.x = 1
  run(50)
  for (let i = 0; i < 1220; i++) {
    run()
    expect(Math.abs(camera.yaw)).toBeLessThanOrEqual(180)
    expect(camera.pitch).toBe(70)
  }
})

test('CAM-17 recenter takes the shorter arc and finishes exactly on tick 18 unless interrupted', () => {
  for (const cancel of [false, true]) {
    const { camera, target, look, run } = rig()
    camera.yaw = 170
    camera.pitch = 40
    run(8, true)
    expect(camera.yaw).toBeGreaterThan(170)
    const before = camera.yaw
    if (cancel) look.mouse.y = 1
    run(9)
    expect(camera.yaw).not.toBe(yawAngle(target.facing3D))
    run()
    expect(camera.yaw).toBeCloseTo(cancel ? before : yawAngle(target.facing3D), 10)
    if (!cancel) expect(camera.pitch).toBe(-10)
  }
})

test('CAM-17 recenter stops stick coast immediately and a new push cancels it', () => {
  const { camera, look, run } = rig()
  look.stick.x = 1
  run(12)
  const yaw = camera.yaw
  look.stick.x = 0.15
  run(1, true)
  expect(camera.recenter?.fromYaw).toBe(yaw)
  expect(camera.look.stickSpeed).toBe(0)
  run(7)
  look.stick.x = -1
  run()
  expect(camera.recenter).toBeNull()
  expect(camera.look.stickSpeed).toBeLessThan(0)
})

test('CAM-18 to CAM-20 middle box, air band and bounded lead', () => {
  const { camera, target, run } = rig(cameras3D({ format: 3 }))
  run()
  for (const x of [0.3, -0.3, 0.3]) {
    target.position3D.x = x
    run()
    expect(camera.follow3D).toEqual({ x: 0, y: 0, z: 0 })
  }
  target.position3D.x = 1
  run()
  expect(camera.follow3D!.x).toBe(0.6)
  target.grounded = false
  target.position3D.y = 0.8
  run(30)
  expect(camera.follow3D!.y).toBe(0)
  target.position3D.y = -3
  run()
  expect(camera.follow3D!.y).toBeLessThan(0)
  target.velocity3D.z = -5
  run(ticksPerSecond)
  expect(camera.pivot3D.value3D.z).toBeCloseTo(-1, 1)
  target.velocity3D.z = -50
  run(120)
  expect(camera.pivot3D.value3D.z).toBeGreaterThanOrEqual(-1.2)
  target.velocity3D.z = 0
  run(120)
  expect(camera.pivot3D.value3D.z).toBeCloseTo(0, 4)
})

test('CAM-19 follow the step in the capsule ground fixture through the ground spring', () => {
  const own = createSimulationHost()
  try {
    const game = groundGame({ x: -1, y: 1.1, z: 6 })
    let state = newState(game, { players: 1, seed: 1 }, own)
    const { camera, target, run } = rig()
    target.position3D = capsuleFeet(own, state.game)
    run()
    let height = secondOrderState(target.position3D.y)
    const { anchor } = cameras3D()
    for (let tick = 0; tick < 150; tick++) {
      state = step(game, state, [{ down: ['right'], sticks: {} }])
      target.position3D = capsuleFeet(own, state.game)
      target.grounded = state.game.grounded
      run()
      height = stepSecondOrder(
        height,
        target.grounded ? target.position3D.y : height.previousTarget,
        anchor.response,
        secondsFromTicks(1),
      )
      expect(camera.follow3D!.y).toBe(height.value)
    }
    expect(state.game.ground).toBe('upper')
    expect(camera.follow3D!.y).toBeCloseTo(target.position3D.y, 2)
  } finally {
    own.destroy()
  }
})

test('CAM-23 up and right rotate with the camera', () => {
  for (let yaw = -180; yaw < 180; yaw += 45) {
    for (const [x, y, turn] of [
      [0, -1, 0],
      [1, 0, 90],
    ] as const) {
      const into = { x: 0, y: 1, z: 0 }
      expect(moveDirection({ x, y }, yaw, into)).toBe(into)
      const expected = forward(yaw + turn)
      expect(into.x).toBeCloseTo(expected.x, 12)
      expect(into.z).toBeCloseTo(expected.z, 12)
      expect(into.y).toBe(0)
    }
  }
})

test('the middle shoulder shot stays close in open space and clears raised floors even after a landing', () => {
  const { camera, target, look, run } = rig()
  expect(cameras3D().shoulder.tiers).toEqual({ near: 0.95, middle: 1.35, far: 1.85 })
  run(120)
  expect(camera.tier).toBe('middle')
  expect(camera.arm.value).toBe(1.35)
  expect(camera.pivot3D.value3D).toEqual({ x: 0.44, y: 1.55, z: 0 })
  expect(shoulderShot(camera).fieldOfView).toBe(52)
  target.position3D.y = 2
  look.stick.y = -1
  target.landed = 12
  for (let tick = 0; tick < 120; tick++) {
    run()
    expect(shoulderShot(camera).position3D.y).toBeGreaterThanOrEqual(2.25)
  }
  expect(camera.pitch).toBe(70)
  camera.arm.value = 6
  expect(shoulderShot(camera).position3D.y).toBe(2.25)
})
