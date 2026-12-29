import { expect, test } from 'bun:test'
import { projectView, secondOrderCeiling, secondsFromTicks, springToward } from '@automataframework/core'
import { movement2D } from '../../../src/2d.ts'
import { addFloatingCapsule3D, loadPhysics3D, movement3D } from '../../../src/index.ts'
import { movementKind2D } from '../../../src/world-2d/movement.ts'
import { movementKind3D } from '../../../src/world/movement.ts'
import { hoverSpeed } from '../../../src/capsule/hover.ts'
import { lands, supportState } from '../../../src/capsule/support.ts'
import { emptyWorld, point } from '../../lib/physics.ts'

test('format 1 keeps authored tuning, world gravity and the old jump, probe and landing rules', () => {
  const legacy = movement3D({ format: 1, movement: { stepDistance: 1.8, speed: 7 } })
  expect(legacy.format).toBe(2)
  expect(legacy.floating.probeRays).toBe(5)
  expect(legacy.movement).toMatchObject({
    dynamics: 'linear',
    speed: 7,
    fallGravity: null,
    jumpSpeed: 6.5,
    apexSpeed: 1,
    airSteer: 0.35,
    landAirTicks: 6,
    landCooldownTicks: 0,
    landStepUp: null,
    walkStepDistance: 1.8,
    jumpIgnoreSupportTicks: 0,
    supportGraceTicks: 0,
  })
  expect(movement3D(JSON.parse(JSON.stringify(legacy)))).toEqual(legacy)
  const side = movement2D({ format: 1, movement: { airSteer: 0.2 } })
  expect(side.movement).toMatchObject({
    dynamics: 'linear',
    jumpSpeed: 104,
    apexSpeed: 16,
    airSteer: 0.2,
    walkStepDistance: 22.4,
  })
  expect(side.movement.fallGravity).toBeUndefined()
  expect(movement2D({}).movement).toMatchObject({ dynamics: 'linear', jumpSpeed: 104, apexSpeed: 16, airSteer: 0.6 })
  expect(movement3D({}).movement).toMatchObject({
    dynamics: 'secondOrder',
    fallGravity: 28,
    jumpSpeed: 8.5,
    apexSpeed: 1.5,
  })
})

test('both movement kinds flag hover frequencies only above the damping ceiling', () => {
  const project = projectView(new Map(), { format: 1, nodes: [], edges: [], code: [] })
  const dampingRatio = 1.5
  const ceiling = secondOrderCeiling(dampingRatio, secondsFromTicks(1))
  for (const hoverFrequency of [ceiling - 1, ceiling, ceiling + 1]) {
    const settings = { floating: { hoverFrequency, dampingRatio } }
    const expected = hoverFrequency > ceiling ? [['floating', 'hoverFrequency']] : []
    for (const problems of [
      movementKind2D.check!(movement2D(settings), project),
      movementKind3D.check!(movement3D(settings), project),
    ])
      expect(problems.map((problem) => problem.path)).toEqual(expected)
  }
})

test('old capsule saves derive immediate support from stable grounding', () => {
  expect(supportState({ grounded: true, steadyFrames: 6 }, 45)).toMatchObject({
    supported: true,
    lastSupportTick: 45,
    ignoreSupportUntil: 0,
  })
  expect(supportState({ grounded: false, steadyFrames: 0 }, 45).supported).toBe(false)
})

test('spawn rejects fallGravity with zero world gravity before adding the body', async () => {
  const game = emptyWorld(await loadPhysics3D(), { gravity3D: point(0) })
  using own = game.own
  expect(() => addFloatingCapsule3D(own, 'hero', point(2))).toThrow(/gravity.*fallGravity/)
  expect(addFloatingCapsule3D(own, 'hero', point(2), {}, { fallGravity: null }).id).toBe('hero')
})

test('format-1 hover matches rest, edge and landing speeds and lets a rising jump through', () => {
  const rules = movement3D({ format: 1 }).floating
  const seconds = secondsFromTicks(1)
  for (const [error, along, edgeShare] of [
    [0, 0, 0],
    [-0.22, 0, 0.8],
    [0.2, -5, 0],
  ] as const) {
    const result = hoverSpeed(rules, { error, along, edgeShare, seconds })
    const expected = along
      ? springToward({ value: 0, velocity: along }, error, { speed: 3, bounce: 0 }, seconds).velocity
      : 0
    expect(result.held).toBe(true)
    expect(result.speed).toBeCloseTo(expected, 9)
  }
  expect(hoverSpeed(rules, { error: 0.1, along: 8, edgeShare: 0, seconds })).toEqual({
    held: false,
    settled: false,
    speed: 8,
  })
})

test('a stiff hover damps a fall without reversing it or exceeding its rise limit', () => {
  const rules = movement3D({ floating: { hoverFrequency: 30, dampingRatio: 2 } }).floating
  const sample = (error: number) =>
    hoverSpeed(rules, { error, along: -12, edgeShare: 0, seconds: secondsFromTicks(1) }).speed
  const long = hoverSpeed(rules, { error: 0, along: -12, edgeShare: 0, seconds: 0.1 })
  expect(long.speed).toBeCloseTo(-7.79860544, 7)
  expect(sample(0)).toBe(0)
  expect(sample(0.1)).toBeGreaterThan(0)
  expect(sample(100)).toBe(rules.maxUpSpeed)
})

test('landing on a higher ledge needs enough rise, drop, air time and cooldown', () => {
  const settings = movement3D({}).movement
  const landing = (tick: number, air: number, drop: number, rise: number) =>
    lands(settings, tick, 0, 34, air, drop, rise, 1)
  expect(landing(40, 4, 0.05, 0.5)).toBe(true)
  expect(landing(39, 4, 0.05, 0.5)).toBe(false)
  expect(landing(40, 3, 0.05, 0.5)).toBe(false)
  expect(landing(40, 4, 0.049, 0.5)).toBe(false)
  expect(landing(40, 4, 0.05, 0.49)).toBe(false)
})
