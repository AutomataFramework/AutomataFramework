import { corridorLightmap } from './corridor.ts'
import { calibrationBox } from '../fixtures/calibration/box.ts'
import { calibrationSphere } from '../fixtures/calibration/sphere.ts'
import { shadowAtlas } from '../../src/render-graph/modern/lighting/lighting.ts'
import { sceneCommands3D } from '../../src/modern/surface/scene.ts'
import { neutral3D } from '../../src/modern/baked-light/atlas.ts'
import { frameClock3D } from '../../src/modern/tiers/time.ts'
import { test, expect } from 'bun:test'
import {
  regionLightmaps,
  windowedIrradiance,
  modernMaterial,
  modernTier,
  modernTiers,
  renderGraph,
  dynamicResolution,
  gpuTiming,
} from '../../src/modern.ts'
test('RST-48 and RST-49 all Phase 1 passes, hooks and attachments', () => {
  const middle = ['colour-copy', 'clear-and-water', 'temporal-aa', 'composite']
  const bloom = ['bloom-down-1', 'bloom-down-2', 'bloom-down-3', 'bloom-up-3', 'bloom-up-2', 'bloom-up-1']
  const low = renderGraph('low'),
    medium = renderGraph('medium'),
    high = renderGraph('high')
  expect(low.full).toEqual(['forward', 'present', 'fade'])
  expect(medium.full).toEqual(['forward', ...middle, 'fade'])
  expect(high.full).toEqual(['forward', 'ambient-occlusion', ...middle, 'fade', 'photo'])
  expect(low.smaller).toEqual([])
  expect(medium.smaller).toEqual([...bloom, 'exposure'])
  expect(high.smaller).toEqual([
    ...bloom.slice(0, 3),
    'bloom-down-4',
    'bloom-up-4',
    ...bloom.slice(3),
    'blur-x',
    'blur-y',
  ])
  expect([low, medium, high].map((g) => g.compute)).toEqual([[], ['light-clusters'], ['light-clusters']])
  expect([low, medium, high].map((g) => g.cascades)).toEqual([1, 2, 3])
  for (const tier of ['low', 'medium'] as const) {
    const graph = renderGraph(tier, { photo: true, fade: true })
    expect(graph.full).not.toContain('fade')
    expect(graph.full).toContain('photo')
  }
  for (const graph of [low, medium, high]) {
    const passes = [...graph.full, ...graph.smaller, ...graph.compute]
    expect(passes.filter((pass) => pass === 'forward')).toHaveLength(1)
    for (const excluded of [
      'ssgi',
      'screen-space-sss',
      'probe-update',
      'depth-of-field',
      'motion-blur',
      'motion-tiles',
    ])
      expect(passes).not.toContain(excluded)
    expect(passes.includes('depth-reflection') && passes.includes('planar-reflection')).toBe(false)
  }
  expect(low.depthStoreOp).toBe('discard')
  expect(renderGraph('low', { readDepth: true }).depthStoreOp).toBe('store')
  for (const g of [medium, high]) {
    expect(g.loadOp).toBe('clear')
    expect(g.depthStoreOp).toBe('store')
    expect(g.formats).toEqual([
      'rgba16float',
      'rg16float',
      g.tier === 'medium' ? 'rgba8unorm' : 'rgba16float',
      'rgba8unorm',
    ])
  }
})
test('RST-53 slow frames, recovery and ordered fallback', () => {
  const steps: string[] = []
  const frame = dynamicResolution('high', { log: (s) => steps.push(s) })
  const run = (count: number, ms: number) => Array.from({ length: count }, () => frame(ms)).at(-1)!
  expect(run(8, 25).scale).toBeLessThan(1)
  expect(run(36, 10).scale).toBe(1)
  expect(run(80, 30)).toMatchObject({ scale: 0.67, vintage: true })
  expect(steps).toEqual(['scale', 'medium', 'low', 'vintage'])
  expect(gpuTiming().milliseconds(1, 20)).toBe(19)
})
test('RST-54 tier caps and sustained desktop headroom', () => {
  const rows = Object.values(modernTiers)
  expect(rows.map((t) => t.gpuMB)).toEqual([160, 320, 640, 1536])
  for (const row of rows)
    expect(Object.keys(row)).toEqual(
      'passes smaller compute triangles draws figures textureMB gpuMB heapMB gpuMilliseconds'.split(' '),
    )
  expect(([1, 2, 3] as const).map((level) => modernTier(level, false))).toEqual(['low', 'medium', 'medium'])
  for (const touch of [false, true]) {
    const frame = dynamicResolution('high', { webgpu: true, ultra: true, touch })
    for (let i = 0; i < 119; i++) expect(frame(10).tier).toBe('high')
    expect(frame(10).tier).toBe(touch ? 'high' : 'ultra')
  }
})

test('a slow pass affects the following frame, with CPU and optional GPU clocks', () => {
  for (const cpu of [true, false]) {
    let time = 0
    const scale = dynamicResolution('medium', { log: () => {} })
    const scales: number[] = []
    const timer = frameClock3D(cpu, { adaptive: true, now: () => time }, (ms) => scales.push(scale(ms).scale))
    for (const ms of [...Array<number>(8).fill(25), ...Array<number>(25).fill(9)]) {
      timer.begin()
      time += ms
      timer.end()
      timer.report?.(ms)
    }
    expect(scales[7]).toBeLessThan(1)
    expect(scales.at(-1)).toBe(1)
  }
})

for (const next of ['medium', 'ultra'] as const)
  test('CPU timing across High to ' + next + ' keeps page uptime out of the next frame', () => {
    let time = 81000
    const timing: number[] = []
    const ultra = next === 'ultra'
    const adjust = dynamicResolution('high', { webgpu: true, touch: false, ultra, log: () => {} })
    const duration = ultra ? 9 : 25
    for (let i = 1; i < (ultra ? 120 : 32); i++) expect(adjust(duration).tier).toBe('high')
    const options = { now: () => time, timing: (ms: number) => timing.push(ms), adaptive: true, ultra }
    let clock = frameClock3D(true, options, (ms) => {
      expect(adjust(ms).tier).toBe(next)
      clock = frameClock3D(true, options, () => {})
    })
    clock.begin()
    time += duration
    clock.end()
    const original = clock
    original.begin()
    time += 7
    clock.end()
    original.end()
    clock.begin()
    time += 11
    clock.end()
    expect(timing).toEqual([duration, 7, 11])
  })

test('corridor UVs stop at texel centres and shared slate only receives the assigned bake', () => {
  const centre = { x: 0, y: 0, z: 0 }
  const hall = calibrationSphere(centre, 2, 'slate', 1)
  const terrace = calibrationSphere(centre, 2, 'slate', 8)
  const field = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [centre],
    coefficients: new Float32Array(27).fill(1),
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
  }
  const filtered = windowedIrradiance(field)
  expect(filtered.coefficients[0]).toBe(1)
  expect(filtered.coefficients[12]).toBeGreaterThan(0)
  expect(filtered.coefficients[12]).toBeLessThan(filtered.coefficients[3]!)
  expect(field.coefficients[12]).toBe(1)
  const atlas = corridorLightmap(filtered, [hall], 0, 1)
  expect(Math.min(...hall.lightmapUV)).toBe(0.5 / atlas.width)
  expect(Math.max(...hall.lightmapUV)).toBe(1 - 0.5 / atlas.width)
  const settings = {
    bakedMeshes: new Map([[hall, atlas]]),
    splatLod: { nearPixels: 120, farPixels: 28 },
  }
  expect(modernMaterial(hall, settings).baked).toBe(atlas)
  expect(modernMaterial(terrace, settings).baked).toBeUndefined()
})

test('RST-87 small props sample the pivot and long props follow the light across the wall', () => {
  const centre = { x: 0, y: 0, z: 0 }
  const coefficients = new Float32Array(54)
  coefficients[0] = 1
  coefficients[27] = 3
  const lightField = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [
      { ...centre, x: -2 },
      { ...centre, x: 2 },
    ],
    coefficients,
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
  }
  const meshes = [1, 4].map((size) => calibrationBox(centre, size, 'stone', 1))
  expect(Math.min(...meshes[0]!.uv)).toBe(0)
  expect(Math.max(...meshes[0]!.uv)).toBe(1)
  const settings = { lightField, splatLod: { nearPixels: 120, farPixels: 28 } }
  const commands = sceneCommands3D(meshes, settings, neutral3D, true)
  expect(commands.map(({ data }) => data[39])).toEqual([1, 1])
  const reds = commands.map(({ vertices }) => vertices.filter((_, index) => index % 17 === 13))
  expect(Math.min(...reds[0]!)).toBeGreaterThan(0)
  expect(Math.min(...reds[0]!)).toEqual(Math.max(...reds[0]!))
  expect(Math.min(...reds[1]!)).toBeLessThan(reds[0]![0]!)
  expect(Math.max(...reds[1]!)).toBeGreaterThan(reds[0]![0]!)
})

test('a truncated lightmap header or oversized image chunk reports an invalid RGBM PNG', async () => {
  const png = new Uint8Array(45)
  const header = new DataView(png.buffer)
  header.setUint32(16, 1)
  header.setUint32(20, 1)
  png[25] = 6
  header.setUint32(33, 5)
  header.setUint32(37, 0x49444154)
  const rejectLength = async (length: number) => {
    const field = {
      hash: new Uint8Array(32),
      sunKeys: ['day'],
      positions3D: [],
      coefficients: new Float32Array(),
      sky: new Uint8Array(),
      bentNormals: new Int8Array(),
      lightmaps: { hall: png.slice(0, length) },
    }
    await expect(regionLightmaps(field, [])).rejects.toThrow('Invalid RGBM PNG')
  }
  await rejectLength(12)
  await rejectLength(png.length)
})

test('full-size cascades and local shadows fit the WebGPU 8192 limit', () => {
  expect(shadowAtlas(2048, 4, 8192)).toEqual({ columns: 1, size: { width: 2048, height: 8192 } })
  for (const layers of [5, 6])
    expect(shadowAtlas(2048, layers, 8192)).toEqual({ columns: 2, size: { width: 4096, height: 6144 } })
})

test('photo requests preserve the Modern pass lists and the high tier fade', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const high = tier === 'high' || tier === 'ultra'
    const ordinary = renderGraph(tier, { photo: false })
    const photo = renderGraph(tier, { photo: true })
    expect(ordinary.full.at(-1)).toBe('fade')
    expect(ordinary.full).not.toContain('photo')
    expect(photo).toEqual({ ...ordinary, full: [...ordinary.full.slice(0, -1), ...(high ? ['fade'] : []), 'photo'] })
    expect(renderGraph(tier)).toEqual(high ? photo : ordinary)
  }
})
