import { test, expect } from 'bun:test'
import { metrics } from '../../build-3d/src/features/inspect-metrics/metrics.ts'
import { vintageLook3D, vintageDefaults3D } from '../src/index.ts'
import { emission3D, skies3D } from '../src/features/atmosphere/atmosphere.ts'
import { palette3D } from '../src/features/palette/palette.ts'
test('RST-22 all 64 palette entries agree with inspection and custom colours validate before drawing', () => {
  const table = palette3D('resurrect64')
  const pixels = Uint8Array.from(table, (v, i) => (i % 4 === 3 ? 255 : v))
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
  expect([...palette3D(['#abcDeF', '#000000'])]).toEqual([171, 205, 239, 1, 0, 0, 0, 1])
  const look = vintageLook3D()
  expect(look.name).toBe('vintage')
  expect(vintageDefaults3D).toMatchObject({ palette: 'off', edges: false, hybridScreen: false })
  for (const palette of [[], ['#123'], ['#12345678'], ['#12345Z'], ['112233'], Array(65).fill('#999999')]) {
    expect(() => look.update({ palette })).toThrow()
    expect(() => vintageLook3D({ palette })).toThrow()
  }
})
test('RST-25 amber dusk, navy night, slate rain and pale fog deepen aerial perspective', () => {
  const { day, dusk, night, rain, fog } = skies3D
  expect([day, dusk, night, rain, fog].map((s) => s.haze)).toEqual([0.006, 0.025, 0.04, 0.068, 0.21])
  const warmth = (sky: typeof day) => sky.horizon[0]! - sky.horizon[2]!
  const light = (sky: typeof day) => sky.horizon[1]!
  expect([night, rain, dusk, day, fog].toSorted((a, b) => light(a) - light(b))).toEqual([night, dusk, rain, fog, day])
  expect([day, dusk, night, rain, fog].toSorted((a, b) => warmth(a) - warmth(b))).toEqual([night, rain, day, fog, dusk])
})

test('RST-89 daylight softens luminous panels and leaves unlit metal alone', () => {
  expect(emission3D(1, 'day')).toBeGreaterThan(0)
  expect(emission3D(1, 'day')).toBeLessThan(emission3D(1, 'night'))
  expect(emission3D(0, 'night')).toBe(0)
})
