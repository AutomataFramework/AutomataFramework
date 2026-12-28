import { test } from 'node:test'
import assert from 'node:assert/strict'
import { refineChords } from '../src/garment-refine/refine.ts'
import type { Obstacle } from '../src/garment-support/clearance.ts'

const obstacle = (inside: Obstacle['inside']): Obstacle => ({
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  joint: -1,
  inside,
  moved: [false],
  box: () => true,
})
function sheet() {
  return {
    positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
    indices: [0, 1, 2, 2, 1, 3],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    joints: Array<number>(16).fill(0),
    weights: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  }
}

test('a penetrating panel shares its new edge midpoint with a clear neighbour', () => {
  const mesh = sheet()
  const surface = obstacle(({ x, y }) => Math.abs(x - 1 / 3) < 0.01 && Math.abs(y - 1 / 3) < 0.01)
  const extra = refineChords(mesh, [surface], [0, 1, 2, 3], 1)
  assert.deepEqual(extra, [
    [0, 1],
    [1, 2],
    [2, 0],
  ])
  assert.equal(mesh.indices.length, 6 * 3)
  const common = 5
  assert.equal(mesh.indices.filter((i) => i === common).length, 5)
  assert.equal(mesh.positions.length, 7 * 3)
  assert.equal(mesh.normals.length, 7 * 3)
  assert.equal(mesh.joints.length, 7 * 4)
  assert.equal(mesh.weights.length, 7 * 4)
})

test('refinement skips a chord when every candidate midpoint is inside the body', () => {
  const mesh = sheet()
  const blocked = obstacle(({ x, y }) => Math.abs(x - 0.5) < 0.1 || Math.abs(y - 0.5) < 0.1)
  assert.deepEqual(refineChords(mesh, [blocked], [0, 1, 2, 3], 1), [])
  assert.deepEqual(mesh, sheet())
})
