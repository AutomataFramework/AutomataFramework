import { expect, test } from 'bun:test'
import { geometryFor } from '../../../src/figure-draw/render/geometry.ts'
test('WebGL inspection preserves each skinned strip, reuses its upload and releases it on close', () => {
  const vertices = Float32Array.from({ length: 32 }, (_, i) => i)
  const skin = Float32Array.from({ length: 16 }, (_, i) => i + 1)
  const geometry = geometryFor({ vertices, skin }, true, true)
  const centre = geometry.getAttribute('centre')
  expect([...centre.array]).toEqual([0, 1, 2, 16, 17, 18])
  expect([...geometry.getAttribute('weights').array]).toEqual([5, 6, 7, 8, 13, 14, 15, 16])
  expect(geometry.getAttribute('centre')).toBe(centre)
  let released = 0
  geometry.addEventListener('dispose', () => released++)
  geometry.dispose()
  expect(released).toBe(1)
})
