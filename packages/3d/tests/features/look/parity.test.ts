import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { contentValue, writeContent, type QualityLevel } from '@automataframework/core'
import { lookPresets3D, look3D, atmospherePresets3D, atmosphere3D, qualityPresets3D } from '../../../src/scene.ts'
import { adaptLook3D } from '../../../src/look/adapter.ts'
import { adapter3D } from '../../../src/vintage/settings/adapter.ts'
import { air3D, emission3D } from '../../../src/vintage/light/atmosphere.ts'
import { lighting3D } from '../../../src/vintage/light/sun.ts'
import { screenData3D } from '../../../src/vintage/screen/screen.ts'
import { filmData3D, filmFromLook } from '../../../src/modern/post/grade.ts'
import { dynamicResolution3D } from '../../../src/modern/tiers/scale.ts'
const modernTiers3D = JSON.parse(readFileSync(new URL('./tiers.snap', import.meta.url), 'utf8'))
import { lights3D } from '../../../src/modern/lights/lights.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { modernNodes } from '../../../src/render-graph/modern/nodes.ts'

// Captured from the pre-file film, air, sun and screen packers at f06b45ca.
const uniforms = JSON.parse(readFileSync(new URL('./uniforms.snap', import.meta.url), 'utf8'))
const eye = { x: 1, y: 2, z: 3 }
test('all eleven atmospheres reproduce the original frame uniforms', () => {
  expect(Object.keys(atmospherePresets3D).toSorted()).toEqual(Object.keys(uniforms).toSorted())
  for (const [id, air] of Object.entries(atmospherePresets3D)) {
    const text = readFileSync('packages/3d/src/atmospheres/' + id + '.json', 'utf8')
    expect(writeContent(atmosphere3D, air)).toBe(text)
    const preset = id.startsWith('vintage-') ? 'vintage' : 'modern'
    const frame = adaptLook3D({ ...lookPresets3D[preset], atmosphere: id }, 'high', false)
    if (preset === 'modern') {
      const film = filmFromLook(frame)
      expect(Array.from(filmData3D(film)), id).toEqual(uniforms[id])
      expect(film.lighting!.lux).toBe(air.meter)
    } else {
      const adapter = adapter3D({})
      adapter.configure(frame)
      const { settings } = adapter
      expect(
        {
          air: air3D(settings.atmosphere, eye),
          sun: Array.from(lighting3D(settings, eye).slice(384, 408)),
          screen: Array.from(screenData3D(settings, 2, [1, 2])(640, 360, false)),
          glow: emission3D(2, settings.atmosphere),
          daylight: settings.atmosphere.daylight,
          reflection: settings.atmosphere.emissiveReflection ?? 1,
        },
        id,
      ).toEqual(uniforms[id])
      expect(settings.atmosphere.grade).toEqual({})
      expect(settings.lightKey).toBe(id.slice(8))
    }
  }
})
test('A-23 gets the old pipeline numbers at every level of every look file', () => {
  for (const [id, look] of Object.entries(lookPresets3D)) {
    const text = readFileSync('packages/3d/src/look-presets/' + id + '.json', 'utf8')
    expect(writeContent(look3D, contentValue(look3D, JSON.parse(text)))).toBe(text)
    for (const level of Object.keys(qualityPresets3D) as QualityLevel[]) {
      const old = modernTiers3D[level]
      const { passes } = adaptLook3D(look, level, false)
      expect<unknown>(passes, id + '/' + level).toEqual({
        shadowCascades: old.cascades,
        shadowReach: level === 'low' ? 16 : 8,
        localShadows: old.localShadows,
        shadowSize: old.shadowSize,
        shadowTaps: old.pcf,
        lights: old.lights,
        clusteredLights: old.clustered,
        skyCubeSize: old.cubeSize,
        lightFieldCoefficients: old.coefficients,
        ambientOcclusion: old.gtao,
        specularOcclusion: old.specularOcclusion,
        bloom: id === 'vintage' ? 1 : old.bloom,
        antiAliasing: old.taa ? 'temporal' : 'fast',
        hdr: old.hdr,
        refraction: old.refraction,
        caustics: old.caustics,
        waves: old.waves,
        exposure: old.exposure === 'histogram' ? 'bloom-histogram' : old.exposure,
        resolutionScale: 'dynamic',
        minimumScale: old.minimumScale,
      })
      verifyGraph(passes, level, id === 'vintage' ? 1 : old.bloom)
      expect(passes).not.toHaveProperty('pixelRatio')
    }
  }
})

const steps = (name: string, count: number) => Array.from({ length: count }, (_, index) => name + '-' + (index + 1))

// Collect the actual target allocations and pass order without opening a GPU.
function verifyGraph(passes: typeof qualityPresets3D.low, level: QualityLevel, bloom: number) {
  const old = modernTiers3D[level]
  const targets = new Map<string, { format: string; size?: { width: number; height: number }; scale?: number }>()
  const owner = {
    gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
    buffer: () => ({ destroy() {} }),
    targets: {
      add: targets.set.bind(targets),
      get: () => ({ description: { width: 320, height: 180 } }),
    },
  } as unknown as RenderOwner
  const lights = new Float32Array(lights3D(qualityPresets3D[level], {}).data.length)
  const nodes = modernNodes(owner, passes, {
    lights,
    film: new Float32Array(64),
    surfaces: [],
    shadowViews: Array.from({ length: old.cascades + old.localShadows * 6 }, () => new Float32Array(16)),
  })
  const local = Math.ceil(old.localShadows / 4)
  expect(nodes.map((node) => node.name)).toEqual([
    ...(old.clustered ? ['light-clusters'] : []),
    ...steps('shadow-cascade', old.cascades),
    ...steps('shadow-local', local),
    'forward',
    ...(old.gtao === 'off' ? [] : ['ambient-occlusion', 'blur-x', 'blur-y']),
    ...(old.refraction ? ['colour-copy', 'clear-and-water'] : []),
    ...(old.taa ? ['temporal-aa'] : []),
    ...(old.exposure === 'reduction' ? ['exposure'] : []),
    ...steps('bloom-down', bloom),
    ...steps('bloom-up', bloom).toReversed(),
    old.hdr ? 'composite' : 'present',
  ])
  expect(lights.slice(7, 15)).toEqual(lights3D(qualityPresets3D[level], {}).data.slice(7, 15))
  expect(targets.get('shadows')?.size).toEqual({
    width: old.shadowSize,
    height: old.shadowSize * (old.cascades + local),
  })
  expect(targets.get('colour')?.format).toBe(old.colour)
  expect(targets.get('grid')?.size?.height).toBe(old.clustered ? 32 * Math.ceil(old.lights / 32) : undefined)
  expect(targets.get('occlusion')?.scale).toBe(old.gtao === 'off' ? undefined : old.gtao === 'half' ? 0.5 : 1)
  expect(targets.has('meter')).toBe(old.exposure !== 'areas')
  for (let index = 1; index <= bloom; index++) {
    expect(targets.get('bloom-down-' + index)?.scale).toBe(2 ** -index)
    expect(targets.get('bloom-up-' + index)?.scale).toBe(2 ** -index)
  }
}

test('the active pass controls the dynamic floor, jitter and metering', () => {
  const look = structuredClone(lookPresets3D.modern)
  Object.assign(look.passes.high, { minimumScale: 0.98, antiAliasing: 'fast', exposure: 'off' })
  const frame = dynamicResolution3D('high', { passes: look.passes, log: () => {} })
  expect(Array.from({ length: 4 }, () => frame(40)).at(-1)?.scale).toBe(0.98)
  const film = filmFromLook(adaptLook3D(look, 'high', false))
  expect(film.jitter).toBe(false)
  expect(film.manualEV100).toBeDefined()
})

import { shadowAtlas } from '../../../src/render-graph/modern/lighting.ts'
test('Ultra keeps every shadow tile at full resolution on an 8192 pixel device', () => {
  expect(shadowAtlas(2048, 5, 8192)).toEqual({ columns: 2, size: { width: 4096, height: 6144 } })
})

import { skyCubes3D } from '../../../src/modern/sky/cube.ts'
import { cameraFrame3D } from '../../../src/modern/post/frame.ts'
import { irradianceVolume3D } from '../../../src/modern/baked-light/field.ts'
import type { LightField3D } from '../../../src/light/field.ts'
import { lookNotes3D, passNotes3D } from '../../../src/look/notes.ts'
test('individual pass cells control cascade, light, probe and target sizes', () => {
  const high = qualityPresets3D.high
  const lighting = (change: Partial<typeof high>) => lights3D({ ...high, ...change }, {})
  expect(lighting({ shadowReach: 12 }).update(eye)).not.toEqual(lighting({}).update(eye))
  expect(lighting({ shadowTaps: 9 }).data[14]).toBe(3)
  expect(lighting({ lights: 16 }).data.length).toBe(lighting({}).data.length - 48 * 8)
  for (const skyCubeSize of [64, 128] as const) {
    const light = lighting({ skyCubeSize })
    expect(skyCubes3D({})(light.caps.cubeSize, light.sun).faces[0]!.width).toBe(skyCubeSize)
  }
  const field = { coefficients: new Float32Array(54).fill(1) } as LightField3D
  for (const count of [4, 9] as const) {
    const passes = { ...high, lightFieldCoefficients: count }
    expect(irradianceVolume3D(field, passes.lightFieldCoefficients).coefficients).toHaveLength(6 * count)
  }
  const inspect = (change: Partial<typeof high>) => {
    const passes = { ...high, ...change }
    const targets = new Map<string, { size?: { width: number; height: number } }>()
    const owner = {
      gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
      buffer: () => ({ destroy() {} }),
      targets: { add: targets.set.bind(targets), get: () => ({ description: { width: 320, height: 180 } }) },
    } as unknown as RenderOwner
    const nodes = modernNodes(owner, passes, {
      lights: lighting(change).data,
      film: new Float32Array(64),
      surfaces: [],
      shadowViews: Array.from({ length: passes.shadowCascades + passes.localShadows * 6 }, () => new Float32Array(16)),
    })
    return { names: nodes.map((node) => node.name), shadow: targets.get('shadows')!.size }
  }
  expect(inspect({ shadowCascades: 2 }).names.filter((name) => name.startsWith('shadow-cascade'))).toHaveLength(2)
  const local = inspect({ localShadows: 5 })
  expect(local.names.filter((name) => name.startsWith('shadow-local'))).toHaveLength(2)
  expect(local.shadow?.height).toBe(5 * 2048)
  expect(inspect({ shadowSize: 1024 }).shadow).toEqual({ width: 1024, height: 4096 })
  expect(inspect({ clusteredLights: false }).names).not.toContain('light-clusters')
  expect(inspect({ refraction: false }).names).not.toContain('clear-and-water')
})
test('jitter alone changes the projection and minimumScale alone limits slow frames', () => {
  const matrix = new Float32Array(16)
  matrix[15] = 1
  for (const jitter of [true, false]) {
    const film = filmFromLook(adaptLook3D({ ...lookPresets3D.modern, jitter }, 'high', false))
    const { projection } = cameraFrame3D({ film }, qualityPresets3D.high, 320, 180)(matrix, eye)
    expect(projection[13] !== 0).toBe(jitter)
  }
  const passes = structuredClone(qualityPresets3D)
  passes.high.minimumScale = 0.82
  const frame = dynamicResolution3D('high', { passes, log() {} })
  expect(Array.from({ length: 16 }, () => frame(45)).at(-1)?.scale).toBe(0.82)
})
const preset = (name: string) => JSON.parse(readFileSync('packages/3d/src/look-presets/' + name + '.json', 'utf8'))
test('a fixed grid leaves both scale settings unread once', () => {
  for (const look of [lookPresets3D.modern, lookPresets3D.vintage]) {
    for (const resolutionScale of ['dynamic', 0.75] as const) {
      const { unread } = passNotes3D({ ...look, gridLines: 90 }, { ...look.passes.low, resolutionScale })
      expect(unread.filter((key) => key.endsWith('Scale')).toSorted()).toEqual(['minimumScale', 'resolutionScale'])
    }
  }
})
test('only authored cells generate notes for missing pictures and unread settings', () => {
  for (const id of ['modern', 'vintage']) expect(lookNotes3D(preset(id))).toEqual([])
  expect(lookNotes3D({ ...preset('modern'), edges: true })).toEqual(['edges is unread.'])
  expect(lookNotes3D({ ...preset('vintage'), passes: { low: { ambientOcclusion: 'half' } } })).toEqual([
    'passes.low.ambientOcclusion: omitted ambient-occlusion (missing input "normal").',
    'passes.low.ambientOcclusion is unread.',
  ])
})
