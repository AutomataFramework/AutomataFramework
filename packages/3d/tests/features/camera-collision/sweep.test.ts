import { expect, test } from 'bun:test'
import { cameraSweep3D } from '../../../src/scene.ts'
import { wall, world3D } from '../../lib/world.ts'

test('CAM-13 sweep respects the mask and every skipped body and leaves room for the ball', () => {
  const query = world3D([wall('back', 5), wall('actor', 1, 'actors'), wall('door', 2), wall('glass', 3)])
  const from3D = { x: 0, y: 0, z: 0 }
  const to3D = { ...from3D, z: 6 }
  const ask = { mask: ['world'], skip: ['door', 'glass'] }
  const result = cameraSweep3D(query, from3D, to3D, 0.3, ask)
  expect(result.hit?.body).toBe('back')
  expect(result.hit?.distance).toBeCloseTo(4.7)
  expect(result.distance).toBeCloseTo(4.4)
  expect(cameraSweep3D(query, from3D, to3D, 0.3, { mask: ['actors'] }).hit?.body).toBe('actor')
  expect(cameraSweep3D(null, from3D, to3D, 0.3, ask)).toEqual({ hit: null, distance: 6 })
})
