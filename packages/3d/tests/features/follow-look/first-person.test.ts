import { expect, test } from 'bun:test'
import { distance3D, secondsFromTicks, type WorldQuery3D } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import {
  cameras3D,
  createFirstPersonCamera,
  firstPersonShot,
  followTarget,
  forward,
  stepFirstPersonCamera,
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
