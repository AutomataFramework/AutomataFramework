import { retroLightRows } from '../../../src/shaders/retro/light/layout.ts'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { contentValue, writeContent, type QualityLevel } from '@automataframework/core'
import { lookPresets, look as lookKind, atmospherePresets, atmosphere, qualityPresets } from '../../../src/scene.ts'
import { adaptLook3D } from '../../../src/look/adapter.ts'
import * as stages from '../../../src/look-engine/retro/nodes.ts'
import { lookState } from '../../../src/look-engine/state/state.ts'
import { lookNodes } from '../../../src/look-engine/graph/graph.ts'
import { air3D, emission3D } from '../../../src/retro/light/atmosphere.ts'
import { lighting3D } from '../../../src/retro/light/sun.ts'
import { screenOffset } from '../../../src/shaders/screen/layout.ts'
import { screenData3D } from '../../../src/render-graph/passes/screen-data.ts'
import { filmData3D, filmFromLook } from '../../../src/look-engine/surface/grade.ts'
import { dynamicResolution } from '../../../src/look-engine/quality/scale.ts'
const modernTiers = JSON.parse(readFileSync(new URL('./tiers.snap', import.meta.url), 'utf8'))
import { lights3D } from '../../../src/physical/lights/lights.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { filmStages } from '../../../src/render-graph/stages/nodes.ts'

test('screen exposure dims linearly and lifts midtones above the reference exposure', () => {
  const settings = { atmosphere: atmospherePresets.day!, bloom: false, grade: { exposure: -1, gamma: 2 } }
  const screen = (exposure?: number) => screenData3D(settings, 0, [320, 180, 0, 0], false, exposure)
  const reference = screen(1)
  expect(reference).toEqual(screen())
  const linear = screenOffset.film
  const inverseGamma = linear + 12
  expect(reference[linear]).toBe(0.5)
  expect(reference[inverseGamma]).toBe(0.5)
  const dark = screen(0.5)
  expect(dark[linear]).toBe(0.25)
  expect(dark[inverseGamma]).toBe(reference[inverseGamma])
  const bright = screen(1.6)
  expect(bright[linear]).toBe(reference[linear])
  expect(bright[inverseGamma]).toBe(0.5 / 1.6)
})

// Captured from the pre-file film, air, sun and screen packers at f06b45ca.
const uniforms = JSON.parse(readFileSync(new URL('./uniforms.snap', import.meta.url), 'utf8'))
const eye = { x: 1, y: 2, z: 3 }
test('all eleven atmospheres reproduce the original frame uniforms', () => {
  expect(Object.keys(atmospherePresets).toSorted()).toEqual(Object.keys(uniforms).toSorted())
  for (const [id, air] of Object.entries(atmospherePresets)) {
    const text = readFileSync('packages/3d/src/atmospheres/' + id + '.json', 'utf8')
    expect(writeContent(atmosphere, air)).toBe(text)
    const preset = id.startsWith('vintage-') ? 'vintage' : 'modern'
    const frame = adaptLook3D({ ...lookPresets[preset], atmosphere: id }, 'high', false)
    if (preset === 'modern') {
      const film = filmFromLook(frame)
      expect(Array.from(filmData3D(film)), id).toEqual(uniforms[id])
      expect(film.lighting!.lux).toBe(air.meter)
    } else {
      const adapter = lookState({ stages, retro: {}, build: lookNodes })
      adapter.configure(frame)
      const { settings } = adapter
      expect(
        {
          air: air3D(settings.atmosphere, eye),
          sunRow: retroLightRows.sunProjection.index,
          sun: Array.from(lighting3D(settings, eye).slice(retroLightRows.sunProjection.x, retroLightRows.contacts.x)),
          screen: Array.from(screenData3D(settings, 2, [640, 360, 1, 2])),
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
test('a flat reflector changes neither the water waves nor the second camera budget', () => {
  for (const preset of Object.values(lookPresets)) {
    const look = structuredClone(preset)
    Object.assign(look.passes.high, { reflections: 'planar', views: 2 })
    expect(adaptLook3D(look, 'high', false).passes).toEqual({ ...preset.passes.high, reflections: 'planar', views: 2 })
  }
})

test('A-23 gets the old pipeline numbers at every level of every look file', () => {
  for (const [id, look] of Object.entries(lookPresets)) {
    const text = readFileSync('packages/3d/src/look-presets/' + id + '.json', 'utf8')
    expect(writeContent(lookKind, contentValue(lookKind, JSON.parse(text)))).toBe(text)
    for (const level of Object.keys(qualityPresets) as QualityLevel[]) {
      const old = modernTiers[level]
      const { passes } = adaptLook3D(look, level, false)
      expect<unknown>(passes, id + '/' + level).toEqual({
        post: id === 'vintage' ? 'screen' : 'film',
        fogModel: id === 'vintage' ? 'distance' : 'height',
        sunShadow: id === 'vintage' ? 'map' : 'cascades',
        staticSunShadow: false,
        softShadows: false,
        capsuleShadows: 0,
        lightShafts: 'off',
        materialPasses: 0,
        materialLobes: false,
        decals: 0,
        views: 0,
        sky: 'gradient',
        fogVolumes: 0,
        lightmapFilter: 'bilinear',
        volumetricFog: 'off',
        clouds: 'off',
        globalLight: 'baked',
        reflections: 'off',
        depthOfField: 'off',
        detailLevels: false,
        gpuCulling: false,
        lightCookies: false,
        areaLights: 0,
        motionBlur: 'off',
        upscale: 'off',
        gpuParticles: 0,
        grassBlades: 0,
        specularAntiAliasing: false,
        paletteTable: 0,
        translucentSplats: { low: 0, medium: 16384, high: 65536, ultra: 131072 }[level],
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
        outlineSeams: false,
        contactShadows: level === 'high' ? 8 : level === 'ultra' ? 16 : 0,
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
        lineScale: 1,
        ...(id === 'vintage' && {
          localShadows: 0,
          contactShadows: 0,
          specularOcclusion: false,
          clusteredLights: false,
          antiAliasing: 'off',
          hdr: false,
          refraction: false,
          caustics: false,
          waves: 0,
          exposure: 'off',
        }),
      })
      if (id === 'vintage') verifyGraph({ ...qualityPresets[level], bloom: passes.bloom }, level, 1)
      verifyGraph(passes, level, id === 'vintage' ? 1 : old.bloom, id === 'vintage')
      expect(passes).not.toHaveProperty('pixelRatio')
    }
  }
})

const steps = (name: string, count: number) => Array.from({ length: count }, (_, index) => name + '-' + (index + 1))

// Collect the actual target allocations and pass order without opening a GPU.
function verifyGraph(passes: typeof qualityPresets.low, level: QualityLevel, bloom: number, retro = false) {
  const old = retro
    ? {
        ...modernTiers[level],
        localShadows: 0,
        clustered: false,
        refraction: false,
        taa: false,
        exposure: 'off',
        hdr: false,
        colour: 'rgba8unorm',
      }
    : modernTiers[level]
  const targets = new Map<string, { format: string; size?: { width: number; height: number }; scale?: number }>()
  const owner = {
    gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
    programs: {},
    buffer: () => ({ destroy() {} }),
    targets: {
      add: targets.set.bind(targets),
      get: () => ({ description: { width: 320, height: 180 } }),
    },
  } as unknown as RenderOwner
  const lights = new Float32Array(lights3D(qualityPresets[level], {}).data.length)
  const nodes = filmStages(owner, passes, {
    lights,
    film: new Float32Array(64),
    surfaces: [],
    shadowViews: Array.from({ length: old.cascades + old.localShadows * 6 }, () => new Float32Array(16)),
  })
  const local = Math.ceil(old.localShadows / 4)
  expect(nodes.map((node) => node.name)).toEqual([
    ...(old.clustered ? ['light-clusters'] : []),
    ...(retro ? ['shadow'] : steps('shadow-cascade', old.cascades)),
    ...steps('shadow-local', local),
    'forward',
    ...(old.gtao === 'off' ? [] : ['ambient-occlusion', 'blur-x', 'blur-y']),
    ...(old.refraction || old.gtao !== 'off' ? ['colour-copy'] : []),
    ...(old.refraction ? ['clear-and-water'] : []),
    ...(old.taa ? ['temporal-aa'] : []),
    ...(old.exposure === 'reduction' ? ['exposure'] : []),
    ...steps('bloom-down', bloom),
    ...steps('bloom-up', bloom).toReversed(),
    old.hdr ? 'composite' : 'present',
  ])
  const expected = lights3D(qualityPresets[level], {}).data.slice(7, 15)
  if (retro) expected.set([8, 0, 0, 0, 1, 1024, 3], 1)
  expect(lights.slice(7, 15)).toEqual(expected)
  expect(targets.get('shadows')?.size).toEqual({
    width: retro ? 1024 : old.shadowSize,
    height: retro ? 1024 : old.shadowSize * (old.cascades + local),
  })
  expect(targets.get('colour')?.format).toBe(old.colour)
  expect(targets.get('grid')?.size?.height).toBe(old.clustered ? 32 * Math.ceil(old.lights / 32) : undefined)
  expect(targets.get('occlusion')?.scale).toBe(old.gtao === 'off' ? undefined : old.gtao === 'half' ? 0.5 : 1)
  expect(targets.has('meter')).toBe(old.exposure !== 'areas' && old.exposure !== 'off')
  for (let index = 1; index <= bloom; index++) {
    expect(targets.get('bloom-down-' + index)?.scale).toBe(2 ** -index)
    expect(targets.get('bloom-up-' + index)?.scale).toBe(2 ** -index)
  }
}

test('the active pass controls the dynamic floor, jitter and metering', () => {
  const look = structuredClone(lookPresets.modern)
  Object.assign(look.passes.high, { minimumScale: 0.98, antiAliasing: 'fast', exposure: 'off' })
  const frame = dynamicResolution('high', { passes: look.passes, log: () => {} })
  expect(Array.from({ length: 4 }, () => frame(40)).at(-1)?.scale).toBe(0.98)
  const film = filmFromLook(adaptLook3D(look, 'high', false))
  expect(film.jitter).toBe(false)
  expect(film.manualEV100).toBeDefined()
})

import { shadowAtlas } from '../../../src/render-graph/stages/lighting/lighting.ts'
test('Ultra keeps every shadow tile at full resolution on an 8192 pixel device', () => {
  expect(shadowAtlas(2048, 5, 8192)).toEqual({ columns: 2, size: { width: 4096, height: 6144 } })
})

import { skyCubes3D } from '../../../src/sky/gradient/cube.ts'
import { cameraFrame3D } from '../../../src/look-engine/surface/frame.ts'
import { irradianceVolume } from '../../../src/look-engine/baked-light/field.ts'
import type { LightField } from '../../../src/light/field.ts'
import { lookNotes, passNotes3D } from '../../../src/look/notes.ts'
test('individual pass cells control cascade, light, probe and target sizes', () => {
  const high = qualityPresets.high
  const lighting = (change: Partial<typeof high>) => lights3D({ ...high, ...change }, {})
  expect(lighting({ shadowReach: 12 }).update(eye)).not.toEqual(lighting({}).update(eye))
  expect(lighting({ shadowTaps: 9 }).data[14]).toBe(3)
  expect(lighting({ lights: 16 }).data.length).toBe(lighting({}).data.length - 48 * 16)
  for (const skyCubeSize of [64, 128] as const) {
    const light = lighting({ skyCubeSize })
    expect(skyCubes3D({})(light.caps.cubeSize, light.sun).faces[0]!.width).toBe(skyCubeSize)
  }
  const field = { coefficients: new Float32Array(54).fill(1) } as LightField
  for (const count of [4, 9] as const) {
    const passes = { ...high, lightFieldCoefficients: count }
    expect(irradianceVolume(field, passes.lightFieldCoefficients).coefficients).toHaveLength(6 * count)
  }
  const inspect = (change: Partial<typeof high>) => {
    const passes = { ...high, ...change }
    const targets = new Map<string, { size?: { width: number; height: number } }>()
    const owner = {
      gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
      programs: {},
      buffer: () => ({ destroy() {} }),
      targets: { add: targets.set.bind(targets), get: () => ({ description: { width: 320, height: 180 } }) },
    } as unknown as RenderOwner
    const nodes = filmStages(owner, passes, {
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
    const film = filmFromLook(adaptLook3D({ ...lookPresets.modern, jitter }, 'high', false))
    const { projection } = cameraFrame3D({ film }, qualityPresets.high, 320, 180)(matrix, eye)
    expect(projection[13] !== 0).toBe(jitter)
  }
  const passes = structuredClone(qualityPresets)
  passes.high.minimumScale = 0.82
  const frame = dynamicResolution('high', { passes, log() {} })
  expect(Array.from({ length: 16 }, () => frame(45)).at(-1)?.scale).toBe(0.82)
})
const preset = (name: string) => JSON.parse(readFileSync('packages/3d/src/look-presets/' + name + '.json', 'utf8'))
test('a fixed grid leaves both scale settings unread once', () => {
  for (const look of [lookPresets.modern, lookPresets.vintage]) {
    for (const resolutionScale of ['dynamic', 0.75] as const) {
      const { unread } = passNotes3D({ ...look, gridLines: 90 }, { ...look.passes.low, resolutionScale })
      expect(unread.filter((key) => key.endsWith('Scale')).toSorted()).toEqual(['minimumScale', 'resolutionScale'])
    }
  }
})
test('only authored cells generate notes for missing pictures and unread settings', () => {
  for (const id of ['modern', 'vintage']) expect(lookNotes(preset(id))).toEqual([])
  expect(lookNotes({ ...preset('modern'), edges: true })).toEqual([])
  expect(lookNotes({ ...preset('vintage'), passes: { low: { ambientOcclusion: 'half' } } })).toEqual([])
})
