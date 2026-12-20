import { expect, test } from 'bun:test'
import { add3D, dot3D, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { compose3D, transform3D, twoBone3D } from '../../../src/scene.ts'

const root = { x: 2, y: -1, z: 3 }
const joint = { x: 3, y: -1, z: 3 }
const tip = { x: 3, y: 0, z: 3 }
const pole = { x: 0, y: 1, z: 0 }
const zero = { x: 0, y: 0, z: 0 }

function solve(offset: Vector3D, end = tip, direction = pole) {
  const target = add3D(root, offset)
  const rotations = twoBone3D(root, joint, end, target, direction)
  expect(rotations).toStrictEqual(twoBone3D(root, joint, end, target, direction))
  const upper = transform3D(compose3D(zero, rotations.upper), subtract3D(joint, root))
  const lower = transform3D(compose3D(zero, rotations.lower), subtract3D(end, joint))
  expect(length3D(upper)).toBeCloseTo(1, 6)
  expect(length3D(lower)).toBeCloseTo(length3D(subtract3D(end, joint)), 6)
  return { rotations, upper, reach: add3D(upper, lower) }
}

test('PHY-81 and PHY-83 replay 200 fixed reaches and bend toward the pole', () => {
  for (let index = 1; index <= 200; index++) {
    const axis = normalize3D({ x: (index % 17) - 8, y: (index % 11) - 5, z: (index % 23) - 11.5 })
    const distance = index / 101
    const offset = { x: axis.x * distance, y: axis.y * distance, z: axis.z * distance }
    const { upper, reach } = solve(offset)
    expect(length3D(subtract3D(reach, offset))).toBeLessThan(1e-6)
    expect(dot3D(upper, pole) - dot3D(upper, axis) * dot3D(axis, pole)).toBeGreaterThan(0)
  }
})

test('PHY-82 straightens through a half turn and folds at the root', () => {
  for (const x of [-2, -4]) {
    const { upper, reach } = solve({ ...zero, x })
    expect(upper.x).toBeCloseTo(-1, 6)
    expect(reach.x).toBeCloseTo(-2, 6)
  }
  expect(length3D(solve(zero).reach)).toBeLessThan(1e-6)
  expect(length3D(solve({ ...zero, y: 1 }).reach)).toBeCloseTo(1, 6)
  const longer = { ...tip, y: 1 }
  expect(length3D(solve(zero, longer).reach)).toBeCloseTo(1, 6)
  expect(solve({ ...zero, z: 0.5 }, longer).reach.z).toBeCloseTo(1, 6)
})

test('reversing the pole reverses the bend for unequal bones', () => {
  const longer = { ...tip, y: 1 }
  for (const y of [-1, 1]) {
    const offset = { ...zero, z: 2 }
    const { upper, reach } = solve(offset, longer, { ...zero, y })
    expect(upper.y * y).toBeGreaterThan(0)
    expect(length3D(subtract3D(reach, offset))).toBeLessThan(1e-6)
  }
})

test('preserves the small sideways component near a half turn', () => {
  expect(solve({ x: -4, y: 1e-8, z: 0 }).upper.y).toBeCloseTo(2.5e-9, 12)
})

test('parallel, antiparallel and zero poles give finite unit rotations and reach the target', () => {
  const offset = { x: 0.5, y: -1, z: 0.5 }
  for (const direction of [offset, subtract3D(zero, offset), zero]) {
    const { rotations, reach } = solve(offset, tip, direction)
    for (const rotation of [rotations.upper, rotations.lower]) {
      expect(Object.values(rotation).every(Number.isFinite)).toBe(true)
      expect(dot3D(rotation, rotation) + rotation.w * rotation.w).toBeCloseTo(1, 12)
    }
    expect(length3D(subtract3D(reach, offset))).toBeLessThan(1e-6)
  }
})
