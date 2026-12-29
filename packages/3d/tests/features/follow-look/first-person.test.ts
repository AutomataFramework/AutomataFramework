import { expect, test } from 'bun:test'
import { distance3D, secondsFromTicks, takeFeedback, type WorldQuery3D } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import {
  cameras3D,
  createFirstPersonCamera,
  createFollowLookCamera,
  firstPersonShot,
  followTarget,
  forward,
  stepFirstPersonCamera,
  stepFollowLookCamera,
  switchFollowLookMode,
  upgradeFollowLookCamera,
} from '../../../src/scene.ts'

const simulation = testSimulation()
const feet = { x: 0, y: 0, z: 0 }
function controls() {
  return {
    target: followTarget(feet, forward(0)),
    look: { mouse: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, stick: { x: 0, y: 0 } },
    recenter: false,
  }
}

test('the eye uses the override, then the bind height, then 1.58 metres', () => {
  const input = controls()
  const eye = (firstPerson: object) => {
    const settings = cameras3D({ format: 4, firstPerson })
    const camera = stepFirstPersonCamera(simulation, createFirstPersonCamera(settings), input, null, 1, settings)
    return firstPersonShot(camera, settings)
  }
  expect(eye({}).position3D.y).toBeCloseTo(1.58)
  input.target.eyeHeight = 1.72
  input.target.subject = 12
  expect(eye({}).position3D.y).toBeCloseTo(1.72)
  const shot = eye({ headHeight: 1.9 })
  expect(shot.position3D.y).toBeCloseTo(1.9)
  expect(shot).toMatchObject({
    near: 0.05,
    shakeRoom: 0.16,
    shakeMode: 'rotate',
    playerFieldOfView: { base: 68, most: 80 },
    mask: { subject: 12, hair: true, headwear: true, within: 0.23 },
  })
  expect(eye({ hideHead: false }).mask).toBeUndefined()
})

test('pitch turns the eye over the chest and sweeps from the neck', () => {
  const settings = cameras3D({ format: 4, firstPerson: { pitchLow: -85 } })
  for (const pitch of [-80, -85]) {
    const initial = { ...createFirstPersonCamera(settings), pitch }
    const camera = stepFirstPersonCamera(simulation, initial, controls(), null, 1, settings)
    const eye = firstPersonShot(camera, settings)
    const pivot = camera.pivot3D.value3D
    expect(eye.mask!.pivot3D.y).toBeCloseTo(1.58)
    expect(pivot.y).toBeCloseTo(1.48)
    expect(eye.position3D.z).toBeCloseTo(pitch === -80 ? -0.19237 : -0.18659, 4)
    expect(eye.position3D.y - pivot.y).toBeCloseTo(0.1, 4)
    const world: WorldQuery3D = {
      sight: () => null,
      ground: () => null,
      areasAt: () => [],
      sweep(from, to, radius) {
        expect(from).toEqual(pivot)
        expect(distance3D(to, eye.position3D)).toBeCloseTo(0)
        expect(radius).toBe(0.16)
        return { body: 'wall', ground: 'stone', position3D: to, normal3D: forward(0), distance: radius }
      },
    }
    const blocked = stepFirstPersonCamera(simulation, initial, controls(), world, 1, settings)
    expect(firstPersonShot(blocked, settings).position3D).toEqual(pivot)
  }
})

test('pointer flicks turn immediately without roll, while strafe and stick turning tilt the horizon', () => {
  const input = controls()
  const start = createFirstPersonCamera()
  const turn = () => stepFirstPersonCamera(simulation, start, input, null, 1)
  input.look.mouse.x = 3
  const flick = turn()
  expect(flick.yaw).toBe(75)
  expect(firstPersonShot(flick).sway!.roll).toBe(0)
  input.look.mouse.x = 0
  input.look.stick.x = 1
  expect(firstPersonShot(turn()).sway!.roll).toBeGreaterThan(0)
  input.look.stick.x = 0
  input.target.velocity3D.x = 7.5
  const stride = turn()
  expect(firstPersonShot(stride).sway!.roll).toBeCloseTo(Math.PI / 100)
  expect(stride.stride).toBeCloseTo(7.5 * secondsFromTicks(1))
  input.target.grounded = false
  const air = stepFirstPersonCamera(simulation, stride, input, null, 2)
  expect(air.stride).toBe(stride.stride)
  expect(firstPersonShot(air).sway!.pace).toBe(0)
  input.target.grounded = true
  input.target.stridePhase = 7
  input.target.landed = 18
  const landing = stepFirstPersonCamera(simulation, air, input, null, 3)
  const saved = structuredClone(landing)
  const full = firstPersonShot(landing)
  expect(full.sway!.stridePhase).toBe(7)
  expect(landing.stride).toBe(stride.stride)
  expect(full.sway!.nod).toBeGreaterThan(0)
  expect(full.fieldOfView).toBeGreaterThan(68)
  for (const motion of [1, 2] as const) {
    const still = firstPersonShot(landing, undefined, motion)
    expect(still.sway).toBeUndefined()
    expect(still.fieldOfView).toBe(68)
    expect(still.position3D.y).toBeCloseTo(1.58)
    expect(still.position3D.y).toBeGreaterThan(full.position3D.y)
  }
  expect(landing).toEqual(saved)
})

test('a high collar limits vertical landing travel without reducing the nod', () => {
  const input = controls()
  input.target.eyeHeight = 1.5
  input.target.collarHeight = 1.428
  input.target.landed = 18
  const start = createFirstPersonCamera()
  const camera = stepFirstPersonCamera(simulation, start, input, null, 1)
  const shot = firstPersonShot(camera)
  expect(shot.sway!.nod).toBeCloseTo((2.5 * Math.PI) / 180, 9)
  expect(shot.position3D.y).toBeGreaterThanOrEqual(1.448)
  expect(shot.position3D.y - shot.sway!.bob.up).toBeGreaterThanOrEqual(1.448)
})

test('the first view faces east, south or southwest without announcing a compass turn', () => {
  const world = testSimulation()
  for (const [x, z, yaw] of [
    [1, 0, 90],
    [0, 1, -180],
    [-1, 1, -135],
  ] as const) {
    const input = controls()
    input.target.facing3D = { x, y: 0, z }
    const camera = stepFirstPersonCamera(world, createFirstPersonCamera(), input, null, 1)
    const shot = firstPersonShot(camera)
    const length = Math.hypot(x, z)
    expect(camera.yaw).toBeCloseTo(yaw)
    expect(shot.position3D.x).toBeCloseTo((0.08 * x) / length)
    expect(shot.position3D.z).toBeCloseTo((0.08 * z) / length)
    expect(shot.target3D.x).toBeCloseTo((1.08 * x) / length)
    expect(shot.target3D.z).toBeCloseTo((1.08 * z) / length)
    expect(shot.target3D.y).toBeCloseTo(1.58)
    expect(takeFeedback(world)).toEqual([])
  }
})

test('changing the subject heading only redirects the view on recenter', () => {
  const world = testSimulation()
  const input = controls()
  input.target.facing3D = forward(90)
  let camera = stepFirstPersonCamera(world, createFirstPersonCamera(), input, null, 1)
  input.target.facing3D = forward(0)
  camera = stepFirstPersonCamera(world, camera, input, null, 2)
  expect(camera.yaw).toBeCloseTo(90)
  for (let tick = 3; tick <= 60; tick++) {
    camera = stepFirstPersonCamera(world, camera, { ...input, recenter: tick === 3 }, null, tick)
  }
  expect(camera.yaw).toBeCloseTo(0)
  expect(takeFeedback(world)).toContainEqual({ type: 'hud', name: 'compass.turned' })
})

test('configured and assigned yaw take precedence over the first heading', () => {
  const input = controls()
  input.target.facing3D = forward(90)
  for (const yaw of [0, -35]) {
    const settings = cameras3D({ yaw })
    const camera = stepFirstPersonCamera(simulation, createFirstPersonCamera(settings), input, null, 1, settings)
    expect(camera.yaw).toBeCloseTo(yaw)
  }
  const camera = createFirstPersonCamera()
  camera.yaw = 41
  expect(stepFirstPersonCamera(simulation, camera, input, null, 1).yaw).toBeCloseTo(41)
})

test('switching from orbit or shoulder keeps the starting angle and any turn in progress', () => {
  for (const mode of ['orbit', 'shoulder'] as const) {
    const input = controls()
    input.target.facing3D = forward(-90)
    const start = createFollowLookCamera(mode)
    const first = switchFollowLookMode(start, 'firstPerson')
    expect(stepFirstPersonCamera(simulation, first, input, null, 1).yaw).toBe(start.yaw)
    input.look.mouse.x = 2
    const turning = stepFollowLookCamera(simulation, start, input, null, 1)
    input.look.mouse.x = 0
    const continued = stepFollowLookCamera(simulation, turning, input, null, 2)
    expect(continued.yaw).toBeGreaterThan(turning.yaw)
    const switched = switchFollowLookMode(turning, 'firstPerson')
    expect(stepFirstPersonCamera(simulation, switched, input, null, 2).yaw).toBeCloseTo(continued.yaw)
  }
})

test('vertical and zero directions leave the first view safely facing north', () => {
  for (const y of [1, 0]) {
    const input = controls()
    input.target.facing3D = { x: 0, y, z: 0 }
    const camera = stepFirstPersonCamera(simulation, createFirstPersonCamera(), input, null, 1)
    expect(camera.yaw).toBe(0)
    expect(firstPersonShot(camera).target3D.z).toBeCloseTo(-1.08)
  }
})

test('a saved first-person turn replays exactly after the subject changes heading', () => {
  const input = controls()
  input.target.facing3D = forward(-135)
  input.look.stick.x = 1
  const initial = stepFirstPersonCamera(simulation, createFirstPersonCamera(), input, null, 1)
  input.target.facing3D = forward(90)
  function replay(camera: typeof initial) {
    return Array.from({ length: 30 }, (_, index) => {
      camera = stepFirstPersonCamera(simulation, camera, input, null, index + 2)
      return firstPersonShot(camera)
    })
  }
  expect(replay(upgradeFollowLookCamera(JSON.parse(JSON.stringify(initial))))).toEqual(replay(initial))
})
