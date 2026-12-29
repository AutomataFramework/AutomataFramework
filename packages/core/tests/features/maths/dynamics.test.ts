import { expect, test } from 'bun:test'
import {
  decayVelocity,
  secondOrderAngleState,
  secondOrderCeiling,
  secondOrderSchema,
  secondOrderState,
  secondOrderState2D,
  secondOrderState3D,
  secondOrderStep,
  secondOrderValue,
  secondOrderVelocity,
  stepSecondOrder,
  stepSecondOrder2D,
  stepSecondOrder3D,
  stepSecondOrderAngle,
  ticksPerSecond,
  wrapAngle,
} from '../../../src/index.ts'

const settings = { frequency: 3, dampingRatio: 1 }
const seconds = 1 / ticksPerSecond

function stiffness(frequency: number) {
  const rate = 2 * Math.PI * frequency
  return 1 / (rate * rate)
}

test('response two cancels constant-speed lag and response zero retains the damping lag', () => {
  const speed = 7
  function lag(initialResponse: number) {
    let state = secondOrderState()
    for (let tick = 1; tick <= 5 * ticksPerSecond; tick++)
      state = stepSecondOrder(state, speed * tick * seconds, { ...settings, initialResponse }, seconds)
    return 5 * speed - state.value
  }
  expect(Math.abs(lag(2))).toBeLessThan(speed * 0.001)
  const expected = speed / (Math.PI * settings.frequency)
  expect(Math.abs(lag(1) - expected / 2)).toBeLessThan((expected / 2) * 0.01)
  expect(Math.abs(lag(0) - expected)).toBeLessThan(expected * 0.01)
})

test('the ceiling preserves stiffness and one percent more engages stabilization', () => {
  for (const dampingRatio of [0.3, 0.4589, 0.5, 0.55, 0.9, 1, 1.15]) {
    const frequency = secondOrderCeiling(dampingRatio, seconds)
    const above = frequency * 1.01
    expect(secondOrderStep({ frequency, dampingRatio }, seconds).stableK2).toBe(stiffness(frequency))
    expect(secondOrderStep({ frequency: above, dampingRatio }, seconds).stableK2).toBeGreaterThan(stiffness(above))
  }
  expect(secondOrderCeiling(-1, seconds)).toBe(secondOrderCeiling(0, seconds))
  expect(secondOrderCeiling(1, Infinity)).toBe(secondOrderCeiling(1, 0.25))
  for (const stopped of [0, -1, NaN]) expect(secondOrderCeiling(1, stopped)).toBe(Infinity)
})

test('overdamping and a jump without feed-forward approach the target without crossing it', () => {
  for (const [response, previousTarget] of [
    [{ ...settings, dampingRatio: 2 }, 0],
    [{ ...settings, initialResponse: 2 }, 1],
  ] as const) {
    let state = secondOrderState()
    state.previousTarget = previousTarget
    for (let tick = 0; tick < 480; tick++) {
      state = stepSecondOrder(state, 1, response, seconds)
      expect(state.value).toBeLessThanOrEqual(1)
    }
    expect(state.value).toBeCloseTo(1, 9)
  }
})

test('stabilization preserves slow settings and four substeps restore a fast response', () => {
  expect(secondOrderStep(settings, seconds).stableK2).toBe(stiffness(3))
  const fast = { frequency: 14, dampingRatio: 1.15, initialResponse: 0.2 }
  expect(secondOrderStep(fast, seconds).stableK2).toBeGreaterThan(stiffness(14))
  expect(secondOrderStep(fast, seconds / 4).stableK2).toBe(stiffness(14))
  expect(secondOrderStep(settings, 5)).toEqual(secondOrderStep(settings, 0.25))
  let fastState = secondOrderState()
  for (let tick = 1; tick <= 480; tick++) {
    fastState = stepSecondOrder(fastState, 1, fast, seconds)
    expect(Math.abs(fastState.value)).toBeLessThanOrEqual(1.3)
    if (tick === ticksPerSecond / 2) expect(fastState.value).toBeCloseTo(1, 9)
  }
  expect(fastState.value).toBeCloseTo(1, 9)
  for (const [response, interval] of [
    [fast, seconds / 4],
    [settings, 5],
  ] as const) {
    let state = secondOrderState()
    for (let tick = 0; tick < 480; tick++) {
      state = stepSecondOrder(state, 1, response, interval)
      expect(Math.abs(state.value)).toBeLessThan(2)
    }
    expect(state.value).toBeCloseTo(1, 9)
  }
})

test('invalid targets and stopped time preserve history while broken state recovers', () => {
  const state = Object.freeze({ value: 3, velocity: 4, previousTarget: 1 })
  for (const [target, time] of [
    [7, 0],
    [7, -1],
    [Infinity, seconds],
    [NaN, seconds],
  ] as const) {
    const next = stepSecondOrder(state, target, settings, time)
    expect(next).toEqual(state)
    expect(next).not.toBe(state)
  }
  expect(stepSecondOrder({ ...state, velocity: Infinity }, 7, settings, seconds)).toEqual(secondOrderState(7))
  expect(stepSecondOrder({ ...state, value: NaN }, 7, settings, seconds)).toEqual(secondOrderState(7))
  expect(stepSecondOrderAngle({ ...state, value: Infinity }, 7, settings, seconds)).toEqual(secondOrderAngleState(7))
  expect(decayVelocity(9, 4, 0.5)).toBe(3)
})

test('vector axes and the typed-array kernel match scalar samples bit for bit', () => {
  const response = { ...settings, initialResponse: 1.2 }
  const step = secondOrderStep(response, seconds)
  let plane = secondOrderState2D()
  let space = secondOrderState3D()
  const scalars = { x: secondOrderState(), y: secondOrderState(), z: secondOrderState() }
  const buffer = new Float64Array(3)
  for (let tick = 1; tick <= 100; tick++) {
    const target = { x: tick / 3, y: -tick, z: tick % 7 }
    plane = stepSecondOrder2D(plane, { x: target.x, y: target.y }, response, seconds)
    space = stepSecondOrder3D(space, target, response, seconds)
    const targetVelocity = (target.x - buffer[2]!) / step.seconds
    buffer[0] = secondOrderValue(buffer[0]!, buffer[1]!, step)
    buffer[1] = secondOrderVelocity(buffer[0], buffer[1]!, target.x, targetVelocity, step)
    buffer[2] = target.x
    for (const axis of ['x', 'y', 'z'] as const) {
      const next = stepSecondOrder(scalars[axis], target[axis], response, seconds)
      scalars[axis] = next
      expect(space.value3D[axis]).toBe(next.value)
      expect(space.velocity3D[axis]).toBe(next.velocity)
      expect(space.previousTarget3D[axis]).toBe(next.previousTarget)
      if (axis !== 'z') {
        expect(plane.value2D[axis]).toBe(next.value)
        expect(plane.velocity2D[axis]).toBe(next.velocity)
      }
    }
    expect(buffer[0]).toBe(scalars.x.value)
    expect(buffer[1]).toBe(scalars.x.velocity)
  }
  expect(stepSecondOrder3D(space, { x: 0, y: Infinity, z: 1 }, response, seconds)).toEqual(space)
})

test('skipped vector steps copy each field and invalid components recover independently', () => {
  const plane = secondOrderState2D()
  const space = secondOrderState3D()
  for (const [time, x] of [
    [0, 1],
    [seconds, NaN],
  ] as const) {
    const next2D = stepSecondOrder2D(plane, { x, y: 1 }, settings, time)
    const next3D = stepSecondOrder3D(space, { x, y: 1, z: 2 }, settings, time)
    expect(next2D).toEqual(plane)
    expect(next3D).toEqual(space)
    for (const key of ['value2D', 'velocity2D', 'previousTarget2D'] as const) expect(next2D[key]).not.toBe(plane[key])
    for (const key of ['value3D', 'velocity3D', 'previousTarget3D'] as const) expect(next3D[key]).not.toBe(space[key])
  }
  plane.velocity2D.x = Infinity
  space.value3D.z = NaN
  const next2D = stepSecondOrder2D(plane, { x: 3, y: 1 }, settings, seconds)
  const next3D = stepSecondOrder3D(space, { x: 0, y: 1, z: 2 }, settings, seconds)
  expect(next2D.value2D.x).toBe(3)
  expect(next2D.velocity2D.x).toBe(0)
  expect(next3D.value3D.z).toBe(2)
  expect(next3D.velocity3D.z).toBe(0)
  expect(next2D.velocity2D.y).toBe(stepSecondOrder(secondOrderState(), 1, settings, seconds).velocity)
  expect(next3D.velocity3D.y).toBe(next2D.velocity2D.y)
})

test('a crossing follows the nearest unwrapped target', () => {
  expect(wrapAngle(Math.PI)).toBe(-Math.PI)
  let angle = secondOrderAngleState(Math.PI - 0.1)
  for (let tick = 0; tick < 180; tick++) angle = stepSecondOrderAngle(angle, -Math.PI + 0.1, settings, seconds)
  expect(angle.value).toBeCloseTo(Math.PI + 0.1, 9)
  expect(angle.previousTarget).toBeCloseTo(Math.PI + 0.1, 9)
})

test('response fields accept endpoints, supply defaults and reject mistakes', () => {
  const schema = secondOrderSchema(settings)
  expect(schema.parse({})).toEqual({ ...settings, initialResponse: 0 })
  for (const value of [
    { frequency: 0.0001, dampingRatio: 0, initialResponse: -2 },
    { frequency: 60, dampingRatio: 4, initialResponse: 2 },
  ])
    expect(schema.parse(value)).toEqual(value)
  for (const value of [
    { frequency: 0 },
    { frequency: 61 },
    { dampingRatio: -1 },
    { dampingRatio: 5 },
    { initialResponse: -3 },
    { initialResponse: 3 },
    { unknown: 1 },
  ])
    expect(schema.safeParse(value).success).toBe(false)
})
