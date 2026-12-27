import { expect, test } from 'bun:test'
import { reference } from '../lib/fixture.ts'
import { projection, transform, multiply, cell } from '../../src/scene.ts'
import { manifest } from '../lib/blockout/game.ts'
test('3D-8 the nearer orange box wins in either order', async () => {
  const forward = await reference()
  const backward = await reference(true)
  expect(new Set(forward.owner)).toEqual(new Set([0, 1, 2, 3, 4, 5]))
  expect(forward.owner[90 * 320 + 160]).toBe(3)
  expect(backward.owner[90 * 320 + 160]).toBe(3)
  expect(forward.owner).toEqual(backward.owner)
})
test('3D-11 both lenses store the same depth', () => {
  const shot = { position3D: { x: 0, y: 0, z: 10 }, target3D: { x: 0, y: 0, z: 0 }, near: 1, far: 100 }
  for (const signed of [true, false]) {
    const matrix = projection(shot, manifest.size, { left: 0, top: 0, right: 320, bottom: 180 }, signed)
    const { z, w } = transform(matrix, shot.target3D)
    expect(signed ? (z / w + 1) / 2 : z / w).toBeCloseTo(100 / 99 - 100 / 990, 6)
  }
})
test('grid picks the closest row count, taking the larger cell on a tie', () => {
  expect([160, 352, 528, 1170].map(cell)).toEqual([1, 2, 2, 4])
})

test('matrix multiplication may write into either input', () => {
  const left = Float32Array.from({ length: 16 }, (_, index) => index + 1)
  const right = Float32Array.from({ length: 16 }, (_, index) => 16 - index)
  const expected = multiply(left, right)
  const first = left.slice()
  const second = right.slice()
  expect(multiply(first, right, first)).toBe(first)
  expect(first).toEqual(expected)
  expect(multiply(left, second, second)).toBe(second)
  expect(second).toEqual(expected)
})
