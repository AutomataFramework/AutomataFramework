import { expect, test } from 'bun:test'
import { applyPhotoFilter3D, exposureScale3D, photoFilter3D, photoFilters3D } from '../../../src/scene.ts'

test('CAM-86 six distinct filters operate on exposed colour and preserve exposed lighting', () => {
  expect(photoFilters3D).toEqual(['none', 'mono', 'sepia', 'warm', 'cool', 'vivid'])
  const tables = photoFilters3D.map(photoFilter3D)
  expect(new Set(tables.map((table) => JSON.stringify(table))).size).toBe(6)
  for (const table of tables) {
    expect(table).toHaveLength(3)
    for (const row of table) expect(row).toHaveLength(4)
  }
  const colour = [0.2, 0.5, 0.8, 0.3] as const
  expect(applyPhotoFilter3D(colour, 'none')).toEqual(colour)
  expect(applyPhotoFilter3D(colour, 'none', 1)).toEqual([0.4, 1, 1, 0.6])
  const [red, green, blue, lit] = applyPhotoFilter3D(colour, 'mono')
  expect([green, blue, lit]).toEqual([red, red, 0.3])
  expect(applyPhotoFilter3D(colour, 'vivid', 2)[3]).toBe(1)
})
test('CAM-86 exposure is exact at whole stops and accurate between them', () => {
  expect([-2, -1, 0, 1, 2].map(exposureScale3D)).toEqual([0.25, 0.5, 1, 2, 4])
  for (let step = -2000; step <= 2000; step++) {
    const stops = step / 1000
    expect(Math.abs(exposureScale3D(stops) - 2 ** stops)).toBeLessThan(1e-12)
  }
})
