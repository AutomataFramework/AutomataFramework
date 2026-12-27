import { expect, test } from 'bun:test'
import { splatScales3D } from '../../../../tests/lib/splat-regions.ts'
import { figures3D } from '../../src/modern/figures/splats.ts'

test('RST-105 only baked splats use the regional footprint in Modern', () => {
  const scales = splatScales3D(
    figures3D({ splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 } }),
  )
  expect(scales.ordered).toBe(Math.fround(1.16))
  expect(scales.live).toBe(Math.fround(1.16 / Math.sqrt(0.75)))
  expect(scales.liveTagged).toBe(scales.live)
  expect(scales.baked).toBe(scales.live)
  expect(scales.bakedTagged).toBe(Math.fround(-1 / Math.sqrt(0.75)))
})

import { figures3D as vintageFigures } from '../../src/vintage/figures/splats.ts'
import { vintageDefaults } from '../../src/vintage/settings/settings.ts'
test('ditherFades selects faded blend and splatSky changes the sky term alone', () => {
  const projection = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const frame = { projection, solid: { background: [], draws: [], program: { pass: 'splat' as const } }, faded: [] }
  const batch = { geometry: { vertices: new Float32Array(16) }, uniforms: projection }
  for (const ditherFades of [true, false])
    expect(vintageFigures({ ...vintageDefaults, ditherFades })(batch, frame, 320, 180, 0.5).blend).toBe(!ditherFades)
  for (const splatSky of [0, 0.5])
    expect(figures3D({ splatLod: vintageDefaults.splatLod, splatSky })(batch, frame, 320, 180).data[47]).toBe(splatSky)
})
