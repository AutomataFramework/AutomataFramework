import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { atmospherePresets as air } from '../../src/scene.ts'
import { test, expect } from 'bun:test'
import { metrics } from '../../../world-builder/src/inspection/metrics.ts'
import { createLook, vintage } from '../../src/look.ts'
import { emission3D } from '../../src/retro/light/atmosphere.ts'
import { resurrect64 } from '../../../world-builder/src/index.ts'
test('RST-22 inspection still recognises all 64 art colours', () => {
  const pixels = Uint8Array.from(resurrect64.flatMap((hex) => Array.from(Buffer.from(hex.slice(1) + 'ff', 'hex'))))
  const ids = new Uint8Array(64)
  const result = metrics(
    { pixels, width: 64, height: 1 },
    {
      owners: ['sky'],
      ownerIds: ids,
      depth: ids,
      background: pixels,
      figure: 'figure',
      lights: 0,
      triangles: 0,
      drawCalls: 0,
    },
  )
  expect(result.paletteColours).toBe(64)
  expect(result.distinctColours).toBe(64)
  expect(createLook(vintage).name).toBe('vintage')
  expect(retroDefaults).not.toHaveProperty('palette')
})
test('RST-25 amber dusk, navy night, slate rain and pale fog deepen aerial perspective', () => {
  const [day, dusk, night, rain, fog] = [
    air['vintage-day']!,
    air['vintage-dusk']!,
    air['vintage-night']!,
    air['vintage-rain']!,
    air['vintage-fog']!,
  ] as const
  expect([day, dusk, night, rain, fog].map((s) => s.fog.density)).toEqual([0.006, 0.025, 0.04, 0.068, 0.21])
  const warmth = (sky: typeof day) => sky.sky.horizon[0]! - sky.sky.horizon[2]!
  const light = (sky: typeof day) => sky.sky.horizon[1]!
  expect([night, rain, dusk, day, fog].toSorted((a, b) => light(a) - light(b))).toEqual([night, dusk, rain, fog, day])
  expect([day, dusk, night, rain, fog].toSorted((a, b) => warmth(a) - warmth(b))).toEqual([night, rain, day, fog, dusk])
})

test('RST-89 daylight softens luminous panels and leaves unlit metal alone', () => {
  expect(emission3D(1, air['vintage-day']!)).toBeGreaterThan(0)
  expect(emission3D(1, air['vintage-day']!)).toBeLessThan(emission3D(1, air['vintage-night']!))
  expect(emission3D(0, air['vintage-night']!)).toBe(0)
})
