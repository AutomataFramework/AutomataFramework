import { expect, test } from 'bun:test'
import { splatScales3D } from '../../../tests/lib/splat-regions.ts'
import { figures3D } from '../src/features/skinned-splats/splats.ts'

test('RST-105 only baked splats use the regional footprint in Modern', () => {
  const scales = splatScales3D(
    figures3D({ splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 } }),
  )
  expect(scales.live).toBeCloseTo(1.16)
  expect(scales.liveTagged).toBe(scales.live)
  expect(scales.baked).toBe(scales.live)
  expect(scales.bakedTagged).toBe(-1)
})
