import { expect, test } from 'bun:test'
import { normalizeQuaternion, slerpQuaternions, yawQuaternion } from '../../../src/index.ts'

test('opposite signs represent the same rotation even midway through a blend', () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 }
  expect(normalizeQuaternion({ ...identity, w: 0 })).toEqual(identity)
  for (const y of [1e-300, 1e300]) expect(normalizeQuaternion({ ...identity, y, w: 0 }).y).toBe(1)
  const halfTurn = { ...identity, y: 1, w: 0 }
  expect(slerpQuaternions(halfTurn, { ...halfTurn, y: -1 }, 0.5)).toEqual(halfTurn)
  const mid = slerpQuaternions(identity, halfTurn, 0.5)
  expect(mid.y).toBeCloseTo(Math.SQRT1_2, 14)
  expect(mid.w).toBeCloseTo(Math.SQRT1_2, 14)
  expect(slerpQuaternions(identity, yawQuaternion(Math.PI), 0.5)).toEqual(mid)
})

test('yaw blends take the short arc and stay normalized near coincident endpoints', () => {
  for (const angle of [0.001, Math.PI * 1.5]) {
    const start = yawQuaternion(0)
    const end = yawQuaternion(angle)
    const result = slerpQuaternions(start, end, 0.5)
    const expected = yawQuaternion(angle > Math.PI ? -Math.PI / 4 : angle / 2)
    expect(result.y).toBeCloseTo(expected.y, 14)
    expect(result.w).toBeCloseTo(expected.w, 14)
    expect(result.y * result.y + result.w * result.w).toBeCloseTo(1, 14)
    expect(slerpQuaternions(start, end, 0.5)).toEqual(result)
  }
})
