import { expect, test } from 'bun:test'
import {
  addCameraKick,
  addCameraTrauma,
  cameraShake,
  cameraShakeDefaults,
  cameraShakeLimits,
  cameraShakeState,
  cameraTrauma,
  createFeel,
  createSimulation,
  damageTrauma,
  deathTrauma,
  defineGame,
  drawFrame,
  engineFor,
  Events,
  feelShake,
  hashState,
  hostOf,
  landingTrauma,
  openRenderer,
  rendererHost,
  sampleCameraShake,
  serialize,
  setMotion,
  setShakeStrength,
  shakeNoise,
  shakeStrength,
  step,
  ticksPerSecond,
} from '../../../src/index.ts'

test('trauma adds after decay and holds the seed until the camera rests', () => {
  const start = Object.freeze(cameraShakeState())
  const first = addCameraTrauma(start, 0.75, 10, 31)
  expect(cameraTrauma(first, 10 + ticksPerSecond / 4)).toBe(0.25)
  const next = addCameraTrauma(first, 0.9, 10 + ticksPerSecond / 4, 23)
  expect(next.trauma).toBe(1)
  expect(next.seed).toBe(31)
  expect(addCameraTrauma(next, 0.1, next.tick + ticksPerSecond / 2, 23).seed).toBe(23)
  expect(first.trauma).toBe(0.75)
  expect(landingTrauma(4, 9)).toBe(0)
  expect(landingTrauma(14, 9)).toBeGreaterThan(0)
  expect(damageTrauma(0)).toBe(0)
  expect(damageTrauma(1)).toBe(deathTrauma)
  expect(deathTrauma).toBe(0.5)
})

test('kicks decay independently, combine as vectors and default to no displacement', () => {
  const still = cameraShakeState()
  expect(addCameraKick(still, 1, undefined, 0).kick2D).toEqual({ x: 0, y: 0 })
  const first = addCameraKick(still, 1, { x: 1, y: 0 }, 0)
  const half = cameraShakeDefaults.kickTicks / 2
  expect(sampleCameraShake(first, half).kick2D).toEqual({ x: 0.5, y: 0 })
  const next = addCameraKick(first, 0.5, { x: 0, y: -1 }, half)
  expect(next.kick2D).toEqual({ x: 0.5, y: -0.5 })
  const limited = addCameraKick(next, 1, { x: 1, y: -1 }, half)
  expect(limited.kick2D.x).toBeCloseTo(Math.SQRT1_2)
  expect(limited.kick2D.y).toBeCloseTo(-Math.SQRT1_2)
  expect(sampleCameraShake(limited, 3 * half).kick2D.x).toBe(0)
})

test('empty kicks leave the original decay deadline intact', () => {
  const first = addCameraKick(cameraShakeState(), 1, { x: 1, y: 0 }, 0)
  for (const [strength, direction] of [
    [0, { x: 1, y: 0 }],
    [-1, { x: 1, y: 0 }],
    [1, { x: 0, y: 0 }],
    [1, undefined],
  ] as const) {
    const next = addCameraKick(first, strength, direction, 5)
    expect(next).not.toBe(first)
    expect(next).toEqual(first)
    expect(sampleCameraShake(next, cameraShakeDefaults.kickTicks).kick2D).toEqual({ x: 0, y: 0 })
  }
})

test('noise is continuous, bounded and seeded across three independent channels', () => {
  expect(cameraShakeLimits.rotateRadians).toBe(0.0209)
  expect(cameraShakeDefaults).toEqual({ noiseSpeed: 18, decayPerSecond: 2, kickTicks: 9 })
  for (let index = -1000; index <= 1000; index++) {
    const position = index / 13
    const value = shakeNoise(31, position)
    expect(Math.abs(value)).toBeLessThanOrEqual(1)
    expect(value).toBe(shakeNoise(31, position))
  }
  expect(shakeNoise(31, 4 - 1e-7)).toBeCloseTo(shakeNoise(31, 4 + 1e-7), 5)
  const state = addCameraTrauma(cameraShakeState(), 0.5, 1, 31)
  const sample = sampleCameraShake(state, 1)
  expect(sample.amount).toBe(0.25)
  expect(sample.across).toBe(0.25 * shakeNoise(31, 0.3))
  expect(sample.up).toBe(0.25 * shakeNoise(31, 100.3))
  expect(sample.roll).toBe(0.25 * shakeNoise(31, 200.3))
  expect(new Set([sample.across, sample.up, sample.roll]).size).toBe(3)
})

test('reduced motion halves offset and kick, removes roll and leaves saves unchanged', async () => {
  const game = defineGame({
    modules: [
      createFeel({
        format: 1,
        id: 'feel',
        kind: 'feel',
        entries: [{ id: 'hit', event: 'hit', camera: { trauma: 0.75, kickPercent: 50 } }],
      }),
    ],
    systems: {
      onTick: [
        (simulation) => {
          if (simulation.state.tick === 0) simulation.trigger(Events.hit, { direction3D: { x: 0.5, y: 0, z: 0.5 } })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const host = rendererHost(renderer)
  step(simulation, [])
  const saved = serialize(simulation)
  const hash = hashState(simulation)
  drawFrame(simulation, renderer, 0, 0.5)
  const full = cameraShake(renderer)!
  const state = addCameraTrauma(cameraShakeState(), 0.75, 0, 7)
  expect(full).toEqual(sampleCameraShake(addCameraKick(state, 0.5, { x: 0.5, y: -0.5 }, 0), 1.5))
  expect(feelShake(renderer)).toEqual({ tick: 0, strength: cameraTrauma(state, 1.5), seed: 7 })
  const impulse = feelShake(renderer)
  drawFrame(simulation, renderer, 0, 0.75)
  expect(feelShake(renderer)).toBe(impulse)
  expect(impulse?.strength).toBe(cameraTrauma(state, 1.75))
  drawFrame(simulation, renderer, 0, 0.5)
  expect(full.roll).not.toBe(0)
  expect(shakeStrength(renderer)).toBe(1)
  setMotion(1, host)
  expect(cameraShake(renderer)).toEqual({
    across: full.across / 2,
    up: full.up / 2,
    roll: 0,
    amount: full.amount / 2,
    kick2D: { x: full.kick2D.x / 2, y: full.kick2D.y / 2 },
  })
  setShakeStrength(3, host)
  expect(shakeStrength(host)).toBe(2)
  expect(cameraShake(renderer)).toEqual({ ...full, roll: 0 })
  setMotion(2, host)
  expect(cameraShake(renderer)).toBeUndefined()
  setMotion(0, host)
  setShakeStrength(-1, host)
  expect(shakeStrength(renderer)).toBe(0)
  setShakeStrength(1.5, hostOf(simulation.state))
  expect(hashState(simulation)).toBe(hash)
  expect(serialize(simulation)).toEqual(saved)
  for (let tick = 0; tick < ticksPerSecond; tick++) step(simulation, [])
  drawFrame(simulation, renderer)
  expect(feelShake(renderer)).toBeUndefined()
  expect(cameraShake(renderer)).toBeUndefined()
  renderer.destroy()
})
