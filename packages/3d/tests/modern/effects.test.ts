import { qualityPresets3D } from '../../src/scene.ts'
import { films, suns, filmFor, grades } from './presets.ts'
import { filmData3D } from '../../src/modern/post/grade.ts'
import { expect, test } from 'bun:test'
import { lights3D } from '../../src/modern/lights/lights.ts'
import { basin3D, renderGraph3D, ev1003D } from '../../src/modern.ts'
import { areaExposure3D } from '../../src/modern/post/meter.ts'
import { bloomSizes3D } from '../../src/modern/post/chain.ts'
import { cameraFrame3D } from '../../src/modern/post/frame.ts'
import { poseHistory3D } from '../../src/modern/pbr/history.ts'
import { pond3D } from '../../src/modern/water-low/pond.ts'
import { halton3D } from '../../src/modern/post/resolve.ts'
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
      Math.ceil(qualityPresets3D[tier].localShadows / 4),
    ]).toEqual([full, smaller, compute, cascades, atlases])
    expect([...graph.full, ...graph.smaller, ...graph.compute]).not.toContain('depth-prepass')
  }
})
test('RST-54 atmosphere, water, exposure, bloom, motion and occlusion per tier', () => {
  const tiers = Object.values(qualityPresets3D)
  expect(tiers.map((t) => [t.waves, t.refraction, t.caustics, t.exposure, t.bloom, t.ambientOcclusion])).toEqual([
    [2, false, false, 'areas', 0, 'off'],
    [4, true, false, 'reduction', 3, 'off'],
    [6, true, true, 'bloom-histogram', 4, 'half'],
    [8, true, true, 'bloom-histogram', 6, 'full'],
  ])
  for (const t of tiers) {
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
  expect(Object.keys(grades)).toEqual(['natural', 'vivid', 'warm', 'cool', 'dramatic', 'noir'])
  expect(Array.from(filmData3D().slice(12, 16))).toEqual([1, 1, 0, 0])
  const film = {
    toneMap: 'AgX',
    grade: { ...grades.vivid, brilliance: 2, exposure: -1, gamma: 2, sharpness: 3, grain: 0.5, vignette: 0.25 },
  } as const
  const data = filmData3D(film)
  expect([data[0], data[1], data[12], data[14], data[15], data[16], data[18]]).toEqual([0.5, 1, 0.5, 0.25, 0.5, 1, 1])
  expect(filmData3D({ grade: { brilliance: -2 } })[1]).toBe(-1)
  expect(filmData3D({ grade: grades.noir! })[10]).toBe(-1)
  expect(filmData3D({ ...film, lessMotion: true })[15]).toBe(0)
  expect(Object.keys(films)).toEqual(['day', 'dusk', 'night', 'rain', 'fog'])
  expect(filmData3D(films.fog)[23]).toBeGreaterThan(filmData3D(films.rain)[23]!)
  expect(
    Object.entries(films)
      .filter(([, mood]) => mood.figureRim > 0)
      .map(([name]) => name),
  ).toEqual(['night'])
  expect(filmData3D(films.dusk)[1]).toBeGreaterThan(0)
  expect(filmData3D(films.night)[0]).toBeLessThan(filmData3D(films.day)[0]!)
})
test('RST-25 shared grading preserves the outdoor meter and neutral Night bounce', () => {
  const outside = filmFor('day-outdoors')
  expect(filmData3D(outside)[7]).toBeCloseTo(0.11)
  expect(filmData3D({ ...outside, grade: { temperature: 0 } })[7]).toBe(0)
  const night = filmData3D(films.night)
  expect(night[0]).toBeCloseTo(2 ** -1.9)
  expect(night[7]).toBe(0)
  expect(night[11]).toBeCloseTo(0.02)
  expect(Array.from(night.slice(58, 61))).toEqual(Array.from(new Float32Array([1, 0.25, 0.226])))
  expect(filmData3D(filmFor('night'))[60]).toBe(night[60])
})
test('only temporal anti-aliasing jitters the camera, independently of HDR', () => {
  const matrix = new Float32Array(16)
  matrix[15] = 1
  const fast = { ...qualityPresets3D.high, antiAliasing: 'fast' as const, hdr: true }
  const temporal = { ...qualityPresets3D.low, antiAliasing: 'temporal' as const, hdr: false }
  expect(cameraFrame3D({ film: { jitter: true } }, fast, 100, 200)(matrix, eye).projection).toEqual(matrix)
  expect(cameraFrame3D({}, temporal, 100, 200)(matrix, eye).projection).not.toEqual(matrix)
})

test('RST-60 Less motion stops jitter and keeps history until a resize', () => {
  const matrix = new Float32Array(16)
  matrix[15] = 1
  const settings = { film: { lessMotion: true, grade: { grain: 1 } } }
  const frame = cameraFrame3D(settings, qualityPresets3D.high, 100, 200)
  const first = frame(matrix, eye),
    second = frame(matrix, eye)
  expect([first.data[15], first.data[25], second.data[25]]).toEqual([0, 0, 1])
  expect(first.projection).toEqual(matrix)
  expect(second.projection).toEqual(matrix)
  settings.film.lessMotion = false
  const moving = cameraFrame3D(settings, qualityPresets3D.high, 100, 200)
  expect(moving(matrix, eye).projection[13]).toBeCloseTo(-1 / 600, 6)
  expect(moving(matrix, eye).projection[12]).toBeCloseTo(-0.005, 6)
  expect(halton3D(3, 3)).toBeCloseTo(1 / 9)
  expect(cameraFrame3D(settings, qualityPresets3D.high, 50, 100)(matrix, eye).data[25]).toBe(0)
  expect(cameraFrame3D(settings, qualityPresets3D.low, 100, 200)(matrix, eye).projection).toEqual(matrix)
  expect(matrix[12]).toBe(0)
})
const pose = (id: number, x: number) => {
  const data = new Float32Array(128)
  data[35] = id
  data[92] = x + 1
  const rows = new Float32Array(128 * 12)
  rows[127 * 12 + 3] = x
  return [data, rows] as const
}
test('prior joint and model transforms follow the owner across reordered draws', () => {
  const history = poseHistory3D()
  const start = history()
  start(...pose(1, 2))
  const initial = pose(2, 3)
  expect(start(...initial)).toBe(initial[1])
  initial[1].fill(0)
  const next = history()
  const moved = pose(2, 7)
  const prior = next(...moved)
  expect(next(...moved)).toBe(prior)
  expect([prior[127 * 12 + 3], moved[0][124]]).toEqual([3, 4])
})
test('a mood change moves the shadow cascades and dims the incident sun in place', () => {
  const sun = { ...suns.day }
  const lights = lights3D(qualityPresets3D['high'], { sun })
  const day = lights.update(eye)
  const noon = lights.data[4]!
  for (const mood of [suns.dusk, suns.night, suns.rain, suns.fog]) {
    Object.assign(sun, mood)
    expect(lights.update(eye)).not.toEqual(day)
    expect(lights.data[4]!).toBeLessThan(noon)
  }
})
test('the stone rim rises above the water on every side and slopes down to the floor', () => {
  const mesh = basin3D({ bounds: [1, 2, 3, 4], height: 0.2 }, 42)
  for (const [axis, low, high] of [
    [0, 1, 3],
    [2, 2, 4],
  ] as const) {
    const edge = mesh.positions.filter((_, index) => index % 3 === axis && mesh.positions[index - axis + 1]! > 0.2)
    expect(Math.min(...edge)).toBeLessThan(low)
    expect(Math.max(...edge)).toBeGreaterThan(high)
  }
  expect(mesh.positions.some((value, index) => index % 3 === 1 && value === 0)).toBe(true)
})
test('Low water spans the authored bounds with shore UVs', () => {
  const grid = pond3D({ bounds: [1, 2, 3, 4], height: 0.5 })
  expect(Array.from(grid.slice(0, 3))).toEqual([1, 0.5, 2])
  expect(Array.from(grid.slice(-17, -14))).toEqual([3, 0.5, 4])
  expect(Array.from(grid.slice(-8, -6))).toEqual([1, 1])
})

test('RST-115 only the two GTAO tiers attenuate specular light', () => {
  expect(Object.values(qualityPresets3D).map((tier) => tier.specularOcclusion)).toEqual([false, false, true, true])
})

test('Cascade overrides can lower the count but never exceed or rewrite the tier', () => {
  expect(lights3D(qualityPresets3D['low'], { shadowCascades: 4 }).splits).toHaveLength(1)
  expect(lights3D(qualityPresets3D['high'], { shadowCascades: 2 }).splits).toHaveLength(2)
  expect(lights3D(qualityPresets3D['high'], { shadowCascades: 'tier' }).splits).toHaveLength(3)
})
