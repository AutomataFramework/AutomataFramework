import { expect, test } from 'bun:test'
import type { WorldQuery3D } from '@automataframework/core'
import { fromMap2D, toMap2D } from '../../../src/index.ts'

test('PHY-62 the flat coordinates round trip and ground sets the height', () => {
  const plane = { origin3D: { x: -20, y: 10, z: 9 }, scale: 2.7 }
  const place = { x: 1.15, y: 6, z: -4.8 }
  const point = toMap2D(plane, place)
  const ground: WorldQuery3D['ground'] = (start, reach) => {
    expect(start.y).toBe(plane.origin3D.y)
    expect(reach).toBe(15)
    return {
      position3D: { ...start, y: 2 },
      normal3D: { x: 0, y: 1, z: 0 },
      body: 'floor',
      ground: 'stone',
      distance: 8,
    }
  }
  const result = fromMap2D(plane, point, { ground }, 15)!
  expect(result.x).toBeCloseTo(place.x, 9)
  expect(result.z).toBeCloseTo(place.z, 9)
  expect(result.y).toBe(2)
  expect(fromMap2D(plane, point, { ground: () => null }, 1)).toBeNull()
})
