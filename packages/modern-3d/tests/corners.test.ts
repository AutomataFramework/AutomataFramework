import { expect, test } from 'bun:test'
import { shellCorners } from '../src/features/ambient-occlusion/corners.ts'

function quad(x: number, wall = false, length = 1) {
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [0, 1],
  ] as const
  return {
    lightmapRegion: 'room',
    uv: new Float32Array(corners.flat()),
    normals: new Float32Array(corners.flatMap(() => (wall ? [1, 0, 0] : [0, 1, 0]))),
    positions: new Float32Array(corners.flatMap(([u, v]) => (wall ? [x, u, v * length] : [x + u, 0, v]))),
  }
}
test('only a complete crease can close a shell shadow gap', () => {
  const floor = quad(0)
  const wall = quad(0, true)
  const next = quad(1)
  const crossing = quad(1, true)
  const data = new Float32Array(36)
  const pack = shellCorners([floor, wall, next, crossing])
  pack(floor, data)
  expect(data[28]).toBe(0)
  expect(data[32]).toBeGreaterThan(1)
  pack(next, data)
  expect(data[28]).toBeLessThan(0)
  pack(wall, data)
  expect(data[28]).toBe(0)
  const partial = shellCorners([floor, quad(0, true, 0.5)])
  partial(floor, data)
  expect(data[28]).toBeLessThan(0)
})
