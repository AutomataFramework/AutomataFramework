import { swayState } from '../../../src/cameras/sway/state.ts'
import { expect, test } from 'bun:test'
import {
  cameraShake,
  createEngine,
  createFeel,
  createSimulation,
  dot,
  drawFrame,
  Events,
  openRenderer,
  rendererHost,
  setMotion,
  step as stepSimulation,
  decayVelocity,
  scale3D,
  secondsFromTicks,
  smoothStep,
  ticksFromSeconds,
  ticksPerSecond,
  subtract3D,
  normalize3D,
  length3D,
  cosine,
  sine,
} from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { world3D, wall } from '../../lib/world.ts'
import {
  cameras3D,
  createFirstPersonCamera,
  createFollowLookCamera,
  createOrbitCamera,
  createShoulderCamera,
  firstPersonShot,
  followLookShot,
  followTarget,
  forward,
  moveDirection,
  orbitShot,
  shoulderShot,
  shorterTurn,
  stepFirstPersonCamera,
  stepFollowLookCamera,
  stepOrbitCamera,
  stepShoulderCamera,
  switchFollowLookMode,
  updateOrbitCamera,
  updateShoulderCamera,
  upgradeFollowLookCamera,
} from '../../../src/scene.ts'
import { cameraAxes } from '../../../src/cameras/camera.ts'
import { drawnShotFor } from '../../../src/cameras/shake.ts'
import legacy from './legacy.json' with { type: 'json' }

const seconds = secondsFromTicks(1)
const simulation = testSimulation()
function controls() {
  return {
    target: followTarget({ x: 0, y: 0, z: 0 }, forward(0)),
    look: { stick: { x: 0, y: 0 }, mouse: { x: 0, y: 0 }, drag: { x: 0, y: 0 } },
    recenter: false,
  }
}

test('old orbit and shoulder saves keep the same eye and direction for a second', () => {
  for (const mode of ['orbit', 'shoulder'] as const) {
    const input = { ...controls(), target: legacy.target }
    const expected = mode === 'orbit' ? legacy.orbitShot : legacy.shoulderShot
    const direction = normalize3D(subtract3D(expected.target3D, expected.position3D))
    let camera = upgradeFollowLookCamera(legacy[mode])
    expect(camera.mode).toBe(mode)
    for (let tick = 0; tick <= ticksPerSecond; tick++) {
      if (tick) camera = stepFollowLookCamera(simulation, camera, input, null, tick)
      const shot = followLookShot(camera)
      expect(length3D(subtract3D(shot.position3D, expected.position3D))).toBeLessThan(0.000001)
      expect(length3D(subtract3D(normalize3D(subtract3D(shot.target3D, shot.position3D)), direction))).toBeLessThan(
        0.000001,
      )
    }
    expect(upgradeFollowLookCamera(JSON.parse(JSON.stringify(camera)))).toEqual(camera)
  }
})

test.each([
  [12.345, -25.123456],
  [180, 35.7],
])('a saved turn at yaw %s and pitch %s keeps recentring and coasting', (yaw, pitch) => {
  const settings = cameras3D()
  const speed = { x: 90, y: -60 }
  const center = { start: 1, yaw, pitch, end: yaw + 30 }
  const camera = upgradeFollowLookCamera({ ...legacy.orbit, yaw, pitch, speed, center })
  const input = { ...controls(), target: { ...legacy.target, facing3D: forward(yaw - 30) } }
  const next = stepFollowLookCamera(simulation, camera, input, null, 1, settings)
  expect(next.recenter).toEqual({ startTick: 1, fromYaw: yaw, fromPitch: pitch })
  const slowdown = settings.look.slowDown * seconds
  expect(next.look.stickSpeed).toBe(speed.x - slowdown)
  expect(next.look.verticalSpeed).toBe(speed.y + slowdown)
  const share = smoothStep(1 / ticksFromSeconds(settings.look.recenterSeconds))
  const direction = forward(yaw - 30 * share, pitch + (settings.orbit.pitch - pitch) * share)
  const eye = subtract3D(legacy.orbit.pivot3D, scale3D(direction, legacy.orbit.arm.value))
  const shot = followLookShot(next)
  expect(length3D(subtract3D(shot.position3D, eye))).toBeLessThan(0.000001)
  const facing = normalize3D(subtract3D(shot.target3D, shot.position3D))
  expect(length3D(subtract3D(facing, direction))).toBeLessThan(0.000001)
})

test('recenter finishes at the settled facing after a turn overshoots', () => {
  const input = controls()
  const duration = ticksFromSeconds(cameras3D().look.recenterSeconds)
  let camera = createShoulderCamera()
  for (let tick = 1; tick <= duration; tick++) {
    input.recenter = tick === 1
    input.target.facing3D = forward(90 + Math.max(0, 7 - tick))
    camera = stepShoulderCamera(simulation, camera, input, null, tick)
  }
  expect(camera.recenter).toBeNull()
  expect(camera.yaw).toBeCloseTo(90, 6)
})

test('first person follows a jump inside the air band immediately', () => {
  const input = controls()
  const ground = stepFirstPersonCamera(simulation, createFirstPersonCamera(), input, null, 1)
  input.target.grounded = false
  input.target.position3D.y = cameras3D().shoulder.airBand / 2
  const jump = stepFirstPersonCamera(simulation, ground, input, null, 2)
  expect(jump.anchor.value).toBe(input.target.position3D.y)
  expect(firstPersonShot(jump).position3D.y).toBeCloseTo(
    firstPersonShot(ground).position3D.y + input.target.position3D.y,
    6,
  )
})

test('step leaves nested state alone and the in-place forms return the updated object', () => {
  const input = controls()
  input.look.stick.x = 1
  input.target.landed = 15
  const query = world3D([wall('prop', 0.65, 'props'), wall('solid', 1)])
  for (const [create, step, update] of [
    [createOrbitCamera, stepOrbitCamera, updateOrbitCamera],
    [createShoulderCamera, stepShoulderCamera, updateShoulderCamera],
  ] as const) {
    const camera = create()
    const saved = structuredClone(camera)
    const next = step(simulation, camera, input, query, 1)
    expect(next).not.toBe(camera)
    expect(camera).toEqual(saved)
    expect(update(simulation, camera, input, query, 1)).toBe(camera)
    expect(camera).toEqual(next)
  }
})

test('pointer turns immediately and stops on release while stick still eases in', () => {
  const input = controls()
  input.look.mouse.x = 1
  input.look.drag.y = -0.5
  let camera = stepFollowLookCamera(simulation, createFollowLookCamera('firstPerson'), input, null, 1)
  expect(camera.yaw).toBe(25)
  expect(camera.pitch).toBe(20)
  expect(camera.yawState.velocity).toBe(0)
  expect(camera.pitchState.velocity).toBe(0)
  for (let tick = 2; tick <= 6; tick++) {
    camera = stepFollowLookCamera(simulation, camera, controls(), null, tick)
    expect(camera.yaw).toBe(25)
    expect(camera.pitch).toBe(20)
    expect(camera.bypassing).toBe(tick <= 5)
  }
  expect(camera.look.across).toBe(decayVelocity(25, 25, seconds))
  const stick = controls()
  stick.look.stick.x = 1
  camera = stepFollowLookCamera(simulation, camera, stick, null, 7)
  expect(camera.yaw).toBe(25)
  expect(camera.yawState.velocity).toBeGreaterThan(0)
  const switched = switchFollowLookMode(camera, 'shoulder')
  expect(switched.yawState).toEqual(camera.yawState)
  expect(switched.yawTarget).toBe(camera.yawTarget)
  expect(switched.arm.value).toBe(camera.arm.value)
})

test('wrapped degrees preserve movement through a full turn and accept a new heading', () => {
  const input = controls()
  input.look.mouse.x = 0.2
  let camera = createOrbitCamera()
  for (let tick = 1; tick <= 90; tick++) {
    const next = stepOrbitCamera(simulation, camera, input, null, tick)
    expect(next.yaw).toBe(shorterTurn(0, next.yawState.value * 57.29577951308232))
    expect(next.pitch).toBe(shorterTurn(0, next.pitchState.value * 57.29577951308232))
    expect(Math.abs(shorterTurn(camera.yaw, next.yaw))).toBeLessThan(6)
    expect(moveDirection({ x: 0, y: -1 }, next.yaw)).toEqual(forward(next.yaw))
    camera = next
  }
  expect(camera.yawState.value).toBeGreaterThan(6.283185307179586)
  camera.yaw = -83
  camera.pitch = -14
  camera = stepOrbitCamera(simulation, camera, controls(), null, 91)
  expect(camera).toMatchObject({ yaw: -83, pitch: -14, yawState: { velocity: 0 }, pitchState: { velocity: 0 } })
})

test('auto-level waits for idle and moves pitch at the configured rate', () => {
  const settings = cameras3D({ look: { autoLevelSpeed: 30, autoLevelDelay: 1 } })
  let camera = createShoulderCamera(settings.shoulder)
  camera.pitch = 20
  for (let tick = 1; tick <= ticksPerSecond; tick++) {
    camera = stepShoulderCamera(simulation, camera, controls(), null, tick, settings)
    expect(camera.pitchTarget * 57.29577951308232).toBeCloseTo(tick < ticksPerSecond ? 20 : 20 - 30 * seconds, 10)
  }
})

test('orbit hands off at 8.5 metres per second without drifting behind', () => {
  const input = controls()
  const settings = cameras3D({ softZone: { enabled: false } })
  input.look.mouse.x = 0.01
  let camera = createOrbitCamera(settings)
  for (let tick = 1; tick <= 120; tick++) {
    const speed = tick < 5 ? 7 : tick < 10 ? 8 : 8.5
    input.target.position3D.x += speed * seconds
    input.target.velocity3D.x = speed
    camera = stepOrbitCamera(simulation, camera, input, null, tick, settings)
    expect(camera.bypassing).toBe(tick < 10)
    expect(camera.pivot3D.value3D.x).toBeCloseTo(input.target.position3D.x, 10)
    if (tick >= 10) expect(camera.pivot3D.velocity3D.x).toBeCloseTo(8.5, 10)
  }
})

test('the soft zone starts and stops correction at separate frame offsets', () => {
  const settings = cameras3D({ orbit: { pitch: 0 } })
  const input = controls()
  const half = settings.orbit.fieldOfView / 2 / 57.29577951308232
  const width = (((2 * settings.orbit.distance * sine(half)) / cosine(half)) * 16) / 9
  let camera = stepOrbitCamera(simulation, createOrbitCamera(settings), input, null, 1, settings)
  let tick = 1
  for (const [offset, correcting] of [
    [0.05, false],
    [0.054, true],
    [0.04, true],
    [0.026, false],
    [0.2, true],
  ] as const) {
    const start = camera.pivot3D.value3D.x
    input.target.position3D.x = start + offset * width
    camera = stepOrbitCamera(simulation, camera, input, null, ++tick, settings)
    expect(camera.zone.correctingAcross).toBe(correcting)
    const shift = (camera.pivot3D.previousTarget3D.x - start) / width
    if (offset === 0.054) expect(shift).toBeCloseTo((0.014 * seconds) / (1.33 + seconds), 9)
    if (offset === 0.2) {
      expect(shift).toBeCloseTo(0.08, 9)
      expect((input.target.position3D.x - camera.pivot3D.value3D.x) / width).toBeCloseTo(0.12, 9)
    }
  }
})

test('a metre of new ground reanchors without overshoot and a high jump escapes the air band', () => {
  const input = controls()
  let camera = stepOrbitCamera(simulation, createOrbitCamera(), input, null, 1)
  input.target.grounded = false
  input.target.position3D.y = 1.1
  const ground = world3D([
    { body: 'ledge', layer: 'world', low3D: { x: -1, y: 0, z: -1 }, high3D: { x: 1, y: 1, z: 1 } },
  ])
  for (let tick = 2; tick <= 90; tick++) {
    const previous = camera.anchor.value
    camera = stepOrbitCamera(simulation, camera, input, ground, tick)
    expect(camera.anchorGround).toBe(1)
    expect(camera.anchor.value).toBeGreaterThanOrEqual(previous)
    expect(camera.anchor.value).toBeLessThanOrEqual(1)
  }
  expect(camera.anchor.value).toBeCloseTo(1, 6)
  input.target.position3D.y = 5
  camera = stepOrbitCamera(simulation, camera, input, null, 91)
  expect(camera.anchor.value).toBeCloseTo(3.8)
})

test('active look suppresses lead and reduced motion never changes the stored camera', () => {
  const input = controls()
  input.target.velocity3D.x = 10
  let camera = createShoulderCamera()
  for (let tick = 1; tick <= 150; tick++) camera = stepShoulderCamera(simulation, camera, input, null, tick)
  expect(camera.lead3D.value3D.x).toBeCloseTo(1.2, 5)
  input.look.drag.x = 0.01
  for (let tick = 151; tick <= 300; tick++) camera = stepShoulderCamera(simulation, camera, input, null, tick)
  expect(camera.lead3D.value3D.x).toBeCloseTo(0, 5)
  const saved = structuredClone(camera)
  for (const motion of [0, 1, 2] as const) {
    const shot = followLookShot(camera, undefined, motion)
    expect(shot.shakeShare).toBeUndefined()
    expect(shot.fieldOfView).toBeCloseTo(motion ? 52 : 67)
  }
  expect(camera).toEqual(saved)
})

test('first person uses one sprint response and caps the lens and landing dip', () => {
  const input = controls()
  input.target.velocity3D.x = 10
  let camera = createFollowLookCamera('firstPerson')
  for (let tick = 1; tick <= 120; tick++) camera = stepFollowLookCamera(simulation, camera, input, null, tick)
  expect(followLookShot(camera).fieldOfView).toBeCloseTo(76)
  input.target.landed = 25
  for (let tick = 121; tick <= 240; tick++) {
    camera = stepFollowLookCamera(simulation, camera, { ...input, widen: 20 }, null, tick)
    expect(camera.dip.value).toBeGreaterThanOrEqual(-0.1)
  }
  expect(followLookShot(camera).fieldOfView).toBe(80)
  expect(followLookShot(camera, undefined, 1).fieldOfView).toBe(68)
})

test('reduced motion halves follow camera shake and kick once and removes roll', async () => {
  const { plan, content } = await createEngine()
    .shared(swayState)
    .add(
      createFeel({
        format: 1,
        id: 'feel',
        kind: 'feel',
        entries: [{ id: 'hit', event: 'hit', camera: { trauma: 0.75, kickPercent: 50 } }],
      }),
    )
    .build()
  using world = createSimulation(plan, content, { players: 1, seed: 7 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  world.trigger(Events.hit, { direction3D: { x: 1, y: 0, z: 0 } })
  stepSimulation(world, [])
  drawFrame(world, renderer, 0, 0.5)
  expect(cameraShake(renderer)!.kick2D.x).toBeGreaterThan(0)

  for (const [camera, shotFor] of [
    [createFollowLookCamera('orbit'), followLookShot],
    [createOrbitCamera(), orbitShot],
    [createShoulderCamera(), shoulderShot],
    [createFirstPersonCamera(), firstPersonShot],
  ] as const) {
    function draw(motion: 0 | 1 | 2) {
      setMotion(motion, rendererHost(renderer))
      const shot = shotFor(camera, undefined, motion)
      const drawn = drawnShotFor(renderer, shot, [320, 180], { card: false, photo: false })
      if (motion === 2) expect(drawn).toEqual(shot)
      const { back, up } = cameraAxes(drawn)
      const { right } = cameraAxes({ position3D: drawn.position3D, target3D: drawn.target3D })
      const roll = dot(up, right)
      if (camera.mode === 'firstPerson') {
        return { across: Math.atan2(-back.x, back.z), vertical: Math.asin(-back.y), roll }
      }
      const offset = subtract3D(drawn.position3D, shot.position3D)
      return { across: dot(offset, right), vertical: dot(offset, cameraAxes(shot).up), roll }
    }
    const full = draw(0)
    const less = draw(1)
    expect(full.across).not.toBe(0)
    expect(full.vertical).not.toBe(0)
    expect(full.roll).not.toBe(0)
    expect(less.across).toBeCloseTo(full.across / 2, 9)
    expect(less.vertical).toBeCloseTo(full.vertical / 2, 9)
    expect(less.roll).toBeCloseTo(0, 12)
    draw(2)
  }
})
