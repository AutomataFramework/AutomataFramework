import { filmData3D } from '../src/features/tone-map/grade.ts'
import { expect, test } from 'bun:test'
import { modernTiers3D, renderGraph3D, moods3D, filters3D, ev1003D } from '../src/index.ts'
import { areaExposure3D } from '../src/features/exposure/meter.ts'
import { bloomSizes3D } from '../src/features/bloom/chain.ts'
import { cameraFrame3D } from '../src/features/temporal-aa/frame.ts'
import { poseHistory3D } from '../src/features/motion-vectors/history.ts'
import { pond3D } from '../src/features/water-low/pond.ts'
import { halton3D } from '../src/features/temporal-aa/resolve.ts'
const eye = { x: 0, y: 2, z: 0 }
test('RST-48 exact Phase 1 totals include only the reserved hooks and no prepass', () => {
  for (const [tier, full, smaller, compute, cascades, atlases] of [
    ['low', 3, 0, 0, 1, 0],
    ['medium', 6, 7, 1, 2, 0],
    ['high', 8, 10, 1, 3, 1],
  ] as const) {
    const graph = renderGraph3D(tier)
    expect([
      graph.full.length,
      graph.smaller.length,
      graph.compute.length,
      graph.cascades,
      modernTiers3D[tier].atlases,
    ]).toEqual([full, smaller, compute, cascades, atlases])
    expect([...graph.full, ...graph.smaller, ...graph.compute]).not.toContain('depth-prepass')
  }
})
test('RST-54 atmosphere, water, exposure, bloom, motion and occlusion per tier', () => {
  const tiers = Object.values(modernTiers3D)
  expect(tiers.map((t) => [t.waves, t.refraction, t.caustics, t.exposure, t.bloom, t.gtao])).toEqual([
    [2, false, false, 'areas', 0, 'off'],
    [4, true, false, 'reduction', 3, 'off'],
    [6, true, true, 'bloom-histogram', 4, 'half'],
    [8, true, true, 'histogram', 6, 'full'],
  ])
  for (const [index, t] of tiers.entries()) {
    expect([t.heightFog, t.toneMapping, t.surfaceToneMap, t.motion, t.taa, t.fxaa]).toEqual([
      true,
      ['ACES', 'AgX'],
      !index,
      !!index,
      !!index,
      !index,
    ])
    expect(bloomSizes3D(8, 4, t.bloom)).toHaveLength(t.bloom)
  }
  expect(bloomSizes3D(17, 9, 6)).toEqual([
    [8, 4],
    [4, 2],
    [2, 1],
    [1, 1],
    [1, 1],
    [1, 1],
  ])
})
test('EV100 doubles the exposure for half the incident light and blends at the area boundary', () => {
  expect(ev1003D(100000) - ev1003D(50000)).toBeCloseTo(1)
  const areas = [{ centre: eye, radius: 2, lux: 50000 }]
  expect(areaExposure3D(eye, 100000, areas)).toBeCloseTo(2)
  expect(areaExposure3D({ ...eye, x: 1 }, 100000, areas)).toBeCloseTo(4 / 3)
  expect(areaExposure3D({ ...eye, x: 2 }, 100000, areas)).toBe(1)
})
test('grade overrides, brilliance bounds, CAS strength and opt-in lens effects', () => {
  expect(Object.keys(filters3D)).toEqual(['natural', 'vivid', 'warm', 'cool', 'dramatic', 'noir'])
  expect(Array.from(filmData3D().slice(12, 16))).toEqual([1, 1, 0, 0])
  const film = {
    filter: 'vivid',
    toneMap: 'AgX',
    grade: { brilliance: 2, exposure: -1, gamma: 2, sharpness: 3, grain: 0.5, vignette: 0.25 },
  } as const
  const data = filmData3D(film)
  expect([data[0], data[1], data[12], data[14], data[15], data[16], data[18]]).toEqual([0.5, 1, 0.5, 0.25, 0.5, 1, 1])
  expect(filmData3D({ grade: { brilliance: -2 } })[1]).toBe(-1)
  expect(filmData3D({ filter: 'noir' })[10]).toBe(-1)
  expect(filmData3D({ ...film, lessMotion: true })[15]).toBe(0)
  expect(Object.keys(moods3D)).toEqual(['day', 'dusk', 'night', 'rain', 'fog'])
  expect(filmData3D(moods3D.fog)[23]).toBeGreaterThan(filmData3D(moods3D.rain)[23]!)
  expect(filmData3D(moods3D.dusk)[1]).toBeGreaterThan(0)
  expect(filmData3D(moods3D.night)[0]).toBeLessThan(filmData3D(moods3D.day)[0]!)
})
test('RST-60 Less motion keeps jitter and history, reset by a new target size', () => {
  const matrix = new Float32Array(16)
  matrix[15] = 1
  const settings = { film: { lessMotion: true, grade: { grain: 1 } } }
  const frame = cameraFrame3D(settings, true, 100, 200)
  const first = frame(matrix, eye),
    second = frame(matrix, eye)
  expect([first.data[15], first.data[25], second.data[25]]).toEqual([0, 0, 1])
  expect(first.projection[13]).toBeCloseTo(-1 / 600, 6)
  expect(second.projection[12]).toBeCloseTo(-0.005, 6)
  expect(halton3D(3, 3)).toBeCloseTo(1 / 9)
  expect(cameraFrame3D(settings, true, 50, 100)(matrix, eye).data[25]).toBe(0)
  expect(cameraFrame3D(settings, false, 100, 200)(matrix, eye).projection).toEqual(matrix)
  expect(matrix[12]).toBe(0)
})
const pose = (id: number, x: number) => {
  const data = new Float32Array(1664)
  data[35] = id
  data[80] = x
  data[860] = x + 1
  return data
}
test('prior joint and model transforms follow the owner across reordered draws', () => {
  const history = poseHistory3D()
  const start = history()
  start(pose(1, 2))
  start(pose(2, 3))
  const next = history()
  const moved = pose(2, 7)
  next(moved)
  expect([moved[880], moved[1660]]).toEqual([3, 4])
})
test('Low water spans the authored bounds with shore UVs', () => {
  const grid = pond3D({ bounds: [1, 2, 3, 4], height: 0.5 })
  expect(Array.from(grid.slice(0, 3))).toEqual([1, 0.5, 2])
  expect(Array.from(grid.slice(-17, -14))).toEqual([3, 0.5, 4])
  expect(Array.from(grid.slice(-8, -6))).toEqual([1, 1])
})
