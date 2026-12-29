import { expect, test } from 'bun:test'
import type { ClothCollider, SecondaryFigure } from '@automataframework/3d'
import { clamp, cosine, secondsFromTicks, sine, smoothStep } from '@automataframework/core'
import { provider } from '../src/provider.ts'
import { curves, response } from '../src/strands/curves.ts'
import type { Wind } from '../src/components/wind.ts'
import { figure, flag } from './panels.ts'

type Spring = SecondaryFigure['springs'][number]
const anchor: Spring = {
  kind: 'spring',
  region: 'hair',
  position: [0, 0, 0],
  pinned: true,
  parent: -1,
  joints: [0, 0, 0, 0],
  weights: [1, 0, 0, 0],
}
const tip: Spring = { ...anchor, position: [0, -0.4, 0], pinned: false, depth: 1 }
function draw(wind: Wind = () => 0, springs: Spring[] = [anchor, tip], colliders: ClothCollider[] = []) {
  const solver = provider(undefined, wind, () => {})
  const copy = { ...figure(flag), springs, colliders }
  const offsets = new Float32Array(springs.length * 3)
  const bones = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
  function step(tick: number, x = 0) {
    bones[3] = x
    const original = bones.slice()
    solver.step(copy, bones, tick, offsets)
    expect(bones).toEqual(original)
    expect(offsets.every(Number.isFinite)).toBe(true)
    return offsets[3]!
  }
  step(0)
  return { step, offsets, solver, copy, bones }
}

test('locked knots interpolate linearly in depth and cannot be retuned at runtime', () => {
  expect(Object.isFrozen(curves)).toBe(true)
  for (const curve of Object.values(curves)) {
    expect(Object.isFrozen(curve)).toBe(true)
    expect(curve.every(Object.isFrozen)).toBe(true)
  }
  expect(response(curves.hair, 0.5)).toMatchObject({ frequency: 6, dampingRatio: 0.765, cap: 0.027 })
  expect(response(curves.hem, 0.5).frequency).toBeCloseTo(6.9)
  expect(response(curves.soft, 1)).toEqual(curves.soft[0]!)
})

test('ungraded parentless springs stay fixed under acceleration and wind', () => {
  const root = { ...anchor, pinned: false }
  const { step, offsets } = draw(() => 6, [root, { ...root, cap: 0.05 }])
  for (let tick = 1; tick <= 60; tick++) {
    step(tick, 5 * secondsFromTicks(tick) ** 2)
    expect(offsets).toEqual(new Float32Array(6))
  }
})

test('ungraded links move like explicit one-third, two-thirds and full-depth links', () => {
  const first: Spring = { ...anchor, pinned: false, parent: 0, position: [0, -0.1, 0] }
  const second: Spring = { ...first, parent: 1, position: [0, -0.2, 0] }
  const third: Spring = { ...first, parent: 2, position: [0, -0.3, 0] }
  let speed = 6
  const wind = () => speed
  const legacy = draw(wind, [anchor, first, second, third])
  const graded = draw(wind, [anchor, { ...first, depth: 1 / 3 }, { ...second, depth: 2 / 3 }, { ...third, depth: 1 }])
  for (let tick = 1; tick <= 120; tick++) {
    if (tick === 61) speed = 60
    legacy.step(tick)
    graded.step(tick)
    expect(legacy.offsets).toEqual(graded.offsets)
  }
  for (const [index, cap] of [0, 0.018, 0.036, 0.055].entries()) {
    expect(Math.hypot(...legacy.offsets.slice(index * 3, index * 3 + 3))).toBeCloseTo(cap, 6)
  }
})

for (const speed of [1.4, 6])
  test('only air trails a steady figure at ' + speed + ' m/s', () => {
    const carried = draw(() => speed)
    const still = draw()
    const half = draw()
    for (let tick = 1; tick <= 180; tick++) {
      const x = speed * secondsFromTicks(tick)
      const lag = carried.step(tick, x)
      const trail = still.step(tick, x)
      if (tick % 2 === 0) expect(half.step(tick, x)).toBeCloseTo(trail, 5)
      if (tick > 90) {
        expect(lag).toBeCloseTo(0, 5)
        expect(trail).toBeCloseTo(-speed * 0.006, 5)
      }
    }
  })

test('a tip accelerating at ten metres per second squared trails by about 28 mm', () => {
  const { step } = draw((tick) => 10 * secondsFromTicks(tick - 0.5))
  for (let tick = 1; tick <= 90; tick++) {
    const time = secondsFromTicks(tick)
    const x = step(tick, 5 * time * time)
    if (tick > 60) expect(x).toBeCloseTo(-0.028, 3)
  }
})

test('a walking figure swings forward after stopping and settles within half a second', () => {
  const { step } = draw()
  for (let tick = 1; tick <= 90; tick++) step(tick, 1.4 * secondsFromTicks(tick))
  const swing = Array.from({ length: 30 }, (_, index) => step(91 + index, 2.1))
  expect(Math.max(...swing)).toBeGreaterThan(0.02)
  expect(Math.min(...swing.slice(9))).toBeLessThan(0)
  expect(Math.abs(swing.at(-1)!)).toBeLessThan(0.001)
})

test('a stopped gust overshoots once by about an eighth and settles within half a second', () => {
  const { step } = draw((tick) => (tick <= 90 ? 6 : 0))
  for (let tick = 1; tick <= 90; tick++) step(tick)
  const swing = Array.from({ length: 60 }, (_, i) => step(91 + i))
  expect(-Math.min(...swing) / 0.036).toBeCloseTo(0.13, 1)
  expect(Math.max(...swing.slice(18).map(Math.abs))).toBeLessThan(0.001)
  expect(Math.abs(swing[29]!)).toBeLessThan(0.0003)
})

test('soft roots slide across the rotated scalp while the two covered rows stay fixed', () => {
  const root: Spring = { ...tip, depth: 0, normal: [1, 0, 0] }
  const { step, bones, offsets } = draw(
    () => 8,
    [anchor, root, { ...root, cap: 0 }, { ...tip, parent: 2, depth: 1 / 3, cap: 0 }],
  )
  bones.set([0, -1, 0, 0, 1, 0, 0, 0])
  bones[7] = 0.12
  step(1, 0.05)
  expect(Math.abs(offsets[3]!)).toBeGreaterThan(0)
  expect(Math.abs(offsets[3]!)).toBeLessThanOrEqual(0.004)
  expect(offsets.slice(4)).toEqual(new Float32Array(8))
  for (let tick = 2; tick <= 20; tick++) {
    step(tick, 0.05)
    expect(offsets.slice(4)).toEqual(new Float32Array(8))
  }
})

test('a straight lock away from the yaw axis swings without opposing bends', () => {
  const line: Spring[] = [
    { ...anchor, position: [0.08, 0, 0] },
    { ...tip, depth: 1 / 3, parent: 0, position: [0.08, -0.1, 0] },
    { ...tip, depth: 2 / 3, parent: 1, position: [0.08, -0.2, 0] },
    { ...tip, parent: 2, position: [0.08, -0.3, 0] },
  ]
  const { step, offsets, bones } = draw(undefined, line)
  let swing = 0
  for (let tick = 1; tick <= 90; tick++) {
    const angle = (smoothStep(clamp(secondsFromTicks(tick))) * Math.PI) / 2
    const x = cosine(angle),
      z = sine(angle)
    bones.set([x, 0, z, 0, 0, 1, 0, 0, -z, 0, x, 0])
    step(tick)
    for (const axis of [0, 2]) {
      const upper = offsets[axis + 3]!
      const lower = offsets[axis + 6]!
      const end = offsets[axis + 9]!
      swing = Math.max(swing, Math.abs(end))
      const first = lower - 2 * upper
      const second = end - 2 * lower + upper
      if (first * second < 0) expect(Math.min(Math.abs(first), Math.abs(second))).toBeLessThan(0.0002)
      expect(Math.abs(upper - end / 3)).toBeLessThan(0.002)
      expect(Math.abs(lower - (2 * end) / 3)).toBeLessThan(0.002)
    }
  }
  expect(swing).toBeGreaterThan(0.003)
})

test('a rigid yaw about a straight vertical lock introduces no wave', () => {
  const line: Spring[] = [
    anchor,
    { ...tip, depth: 1 / 3, parent: 0, position: [0, -0.1, 0] },
    { ...tip, depth: 2 / 3, parent: 1, position: [0, -0.2, 0] },
    { ...tip, depth: 1, parent: 2, position: [0, -0.3, 0] },
  ]
  const { step, offsets, bones } = draw(undefined, line)
  for (let tick = 1; tick <= 45; tick++) {
    const angle = tick / 20
    bones.set([cosine(angle), 0, sine(angle), 0, 0, 1, 0, 0, -sine(angle), 0, cosine(angle), 0])
    step(tick)
    expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(1e-7)
  }
})

function gustReplay() {
  const { step, offsets } = draw(
    (tick) => (tick <= 60 ? 6 : { x: 0, y: 0, z: tick <= 120 ? -6 : 0 }),
    [anchor, { ...tip, parent: 0, depth: 1 / 3, position: [0, -0.05, 0] }, { ...tip, parent: 0 }],
  )
  const history = []
  for (let tick = 1; tick <= 180; tick++) {
    step(tick)
    history.push(offsets.slice())
    if (tick === 60) {
      expect(offsets[3]!).toBeCloseTo(0.004, 4)
      expect(offsets[6]!).toBeCloseTo(0.036, 3)
    }
    if (tick === 120) expect(offsets[8]!).toBeCloseTo(-0.036, 3)
    if (tick === 180) expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(0.00001)
    expect(Math.hypot(offsets[6]!, offsets[7]! - 0.4, offsets[8]!)).toBeCloseTo(0.4, 6)
  }
  return history
}

test('a short bang beside a long lock moves less, turns with vector wind and recovers', () => {
  expect(gustReplay()).toEqual(gustReplay())
})

test('scene, hat and collar contacts are active on bind, including a ball centre and a capsule axis', () => {
  const centre = { x: 0, y: -0.4, z: 0 }
  const { step, offsets, solver, copy } = draw(
    undefined,
    [anchor, tip],
    [{ shape: 'ball', radius: 0.01, offset3D: centre }],
  )
  expect(offsets[3]).toBeGreaterThanOrEqual(0.01)
  copy.colliders = [{ shape: 'capsule', offset3D: { ...centre, z: -1 }, tail3D: { ...centre, z: 1 }, radius: 0.02 }]
  solver.prepare([{ shape: 'plane', normal3D: { x: 0, y: 2, z: 0 }, offset3D: { ...centre, y: -0.39 } }], true)
  solver.release(copy)
  step(0)
  expect(Math.hypot(offsets[3]!, offsets[4]!)).toBeGreaterThanOrEqual(0.02)
  expect(offsets[4]).toBeGreaterThanOrEqual(0.01)
  solver.prepare([], true)
  solver.release(copy)
  expect(step(0)).toBeGreaterThanOrEqual(0.02)
})

test('repeated ticks hold, jumps and rewinds reset, and motion flags clear all history', () => {
  for (const tick of [2.5, -1, 11]) {
    const { step } = draw(() => 5)
    const value = step(2)
    expect(value).not.toBe(0)
    expect(step(2)).toBe(value)
    expect(step(tick)).toBe(0)
  }
  const { step, copy, solver } = draw(() => 5)
  step(8)
  expect(step(9, 1.51)).toBe(0)
  expect(step(10, 1.51)).toEqual(draw(() => 5).step(1))
  copy.lessMotion = true
  expect(step(10, 1.51)).toBe(0)
  copy.lessMotion = false
  solver.prepare([], false)
  expect(step(11, 2)).toBe(0)
  solver.prepare([], true)
  expect(step(12, 2)).toEqual(draw(() => 5).step(1))
})
