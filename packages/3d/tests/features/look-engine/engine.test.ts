import { readFileSync } from 'node:fs'
import { slab3D } from '../../vintage/hall.ts'
import { expect, test } from 'bun:test'
import type { RenderType } from '@automataframework/core'
import { lookPresets, qualityPresets } from '../../../src/scene.ts'
import { waterChoice } from '../../../src/render-graph/stages/water.ts'
import { skyCube } from '../../../src/render-graph/sky/cube.ts'
import { lookFeatures } from '../../../src/look-engine/features/features.ts'
import { fit } from '../../../src/look-engine/fit/fit.ts'
import {
  definitionOf,
  type LookDefinition,
  type LookState,
  type ViewControls,
} from '../../../src/look-definition/definition.ts'
import { loadLooks } from '../../../src/stage/look/load.ts'
import { selectLook3D } from '../../../src/stage/pipeline-select/select.ts'
import { createLook, vintage as vintagePreset, modern as modernPreset } from '../../../src/look.ts'

import { overrideStockMaps, stockMaterial } from '../../../src/look/stock.ts'

const gpu: RenderType<'gpu'> = {
  api: 'webgl2',
  name: 'WebGL2',
  features: new Set(),
  limits: { maxTextureSize: 8192, maxColourTargets: 4, storageBuffers: 0 },
}

test('feature resolution uses the frame lighting and the enabled pixel filter', () => {
  const passes = { ...qualityPresets.high, volumetricFog: 'froxel', clouds: 'volume' } as const
  const retro = lookFeatures(
    {
      ...lookPresets.vintage,
      textures: 'palette',
      ditherFades: true,
      filters: [
        { name: 'pixel', id: 'off', on: false, settings: { fit: 'whole' } },
        { name: 'pixel', id: 'on', on: true, settings: { fit: 'sharp', snap: true, warp: 0.4 } },
      ],
    },
    { ...passes, post: 'screen', fogModel: 'distance', sunShadow: 'map' },
    gpu,
  )
  expect(retro).toEqual({
    shading: 'retro',
    encode: 'display',
    sky: 'gradient',
    fog: 'distance',
    clouds: 'layer',
    sunShadow: 'map',
    localShadows: 4,
    contactShadows: 0,
    water: true,
    pixelGrid: 360,
    vertexSnap: 1,
    affineWarp: 0.4,
    palette: true,
    ditherFades: true,
    post: 'screen',
    bloom: 4,
    antiAliasing: 'off',
    ambientOcclusion: 'half',
    edges: false,
  })
  expect(lookFeatures(lookPresets.modern, passes)).toMatchObject({
    shading: 'physical',
    encode: 'linear',
    fog: 'froxel',
    clouds: 'volume',
    sunShadow: 'cascades',
    localShadows: 4,
    contactShadows: 8,
    water: true,
    post: 'film',
    antiAliasing: 'temporal',
  })
  expect(lookFeatures(lookPresets.modern, qualityPresets.low).fog).toBe('height')
})

test('physical shading uses linear encoding only for HDR targets', () => {
  const passes = qualityPresets.low
  expect(lookFeatures(lookPresets.modern, { ...passes, hdr: false }, gpu).encode).toBe('display')
  expect(lookFeatures(lookPresets.modern, { ...passes, hdr: true }, gpu).encode).toBe('linear')
})

test('an undefined texture override preserves stock maps in a shared scene', () => {
  const brick = stockMaterial('brick')
  const scene = { meshes: [], surfaces: { materials: { brick }, pictures: {} } }
  const shared = overrideStockMaps(scene, { meshes: [] }, { brick: undefined })
  expect(shared?.surfaces?.materials.brick?.maps).toEqual(brick.maps)
})

test('only physical lighting on WebGL2 adds the low cap after fitting later passes', () => {
  const keep = {
    views: 2,
    outlineSeams: true,
    lineScale: 2,
    lineDistance: { near: 1, far: 4, farScale: 0.5 },
    pixelRatio: 1.5,
    resolutionScale: 0.7,
    minimumScale: 0.4,
    bloomKeys: { brightness: [0.2, 0.7], warmth: [0.1, 0.4] },
  } as const
  const requested = Object.freeze({ ...qualityPresets.high, ...keep, clouds: 'volume' as const })
  const result = fit(gpu, requested, 'physical')
  expect(result.passes).toEqual({ ...qualityPresets.low, ...keep, clouds: 'layer' })
  expect(result.lowered[0]).toMatchObject({ pass: 'clouds', to: 'layer' })
  expect(result.lowered.slice(1).map(({ reason }) => reason)).toEqual(
    Array(result.lowered.length - 1).fill('A4 limits physical lighting on WebGL2 to the low preset.'),
  )
  expect(fit(gpu, requested, 'retro').passes).toEqual({ ...requested, clouds: 'layer', post: 'screen' })
  expect(fit({ ...gpu, api: 'webgpu' }, requested, 'physical')).toEqual({ passes: requested, lowered: [] })
})

test('two presets share one prepared scene and bind materials by current lighting', async () => {
  const owner = {} as RenderType<'owner'>
  const vintage = createLook(vintagePreset),
    modern = createLook(modernPreset)
  const looks = [vintage, modern]
  const states = new Map<LookDefinition, LookState>()
  const reads: string[] = []
  const scene = { meshes: [slab3D(-1, -1, -1, 2, 2, 2, 'brick', 1)] }
  await loadLooks(states, looks, owner, {} as ViewControls, undefined, scene, async (path) => {
    reads.push(path)
    return new Blob([new Uint8Array(readFileSync(new URL(path)))])
  })
  const selection = selectLook3D(looks, states, 'vintage')
  const state = selection.state()
  expect(state).toBeDefined()
  expect(new Set(reads).size).toBe(3)
  const wall = stockMaterial('brick')
  expect(vintage.material(wall, owner).choice.features).toEqual([])
  for (let index = 0; index < 100; index++) {
    const physical = index % 2 === 0
    selection.setLook3D(physical ? 'modern' : 'vintage')
    expect(selection.state()).toBe(state)
    expect(selection.selected()).toBe(physical ? modern : vintage)
    expect(state!.lighting).toBe(physical ? 'physical' : 'retro')
    expect(vintage.material(wall, owner).choice.features).toEqual(physical ? ['PHYSICAL'] : [])
    expect(reads).toHaveLength(3)
  }
})

test('the selected definition keeps a requested lighting it lists, including in second views', async () => {
  const vintage = createLook(vintagePreset),
    modern = createLook(modernPreset)
  const record = definitionOf(vintage)!
  expect(record.lightings).toEqual(['retro', 'physical', 'painted'])
  expect(definitionOf(modern)!.lightings).toEqual(record.lightings)
  const owner = {} as RenderType<'owner'>
  const state = await record.load(owner, {} as ViewControls, null)
  await definitionOf(modern)!.load(owner, {} as ViewControls, null)
  const selection = selectLook3D([vintage, modern], new Map([[vintage, state]]), 'vintage')
  selection.setLook3D({ lighting: 'physical' })
  expect(selection.selected()).toBe(vintage)
  expect(selection.lowered()).toEqual([])
  expect(selection.frameLook()?.look.lighting).toBe('physical')
  expect(selection.forView(undefined, 'low', []).frameLook().look.lighting).toBe('physical')
  selection.setLook3D({ lighting: 'painted' })
  expect(selection.selected()).toBe(vintage)
  expect(state.lighting).toBe('painted')
  expect(vintage.material(stockMaterial('brick'), owner).choice.features).toEqual(['PAINTED'])
  const named = selectLook3D(
    [vintage, modern],
    new Map([
      [vintage, state],
      [modern, state],
    ]),
    'vintage',
    { looks: new Map([['modern', modern.start]]), atmospheres: new Map() },
  )
  named.setLook3D('modern')
  expect(named.selected()).toBe(modern)
  named.setLook3D({ lighting: 'retro' })
  expect(named.selected()).toBe(modern)
  expect(state.lighting).toBe('retro')
  const capped = selectLook3D([vintage], new Map([[vintage, state]]), 'vintage', undefined, gpu)
  capped.setLook3D({ lighting: 'physical' })
  expect(capped.qualities()).toEqual(['low'])
  expect(capped.passes().lights).toBe(qualityPresets.low.lights)
  expect(capped.forView(undefined, 'high', []).passes().lights).toBe(qualityPresets.low.lights)
})

test('water decodes display colour only when the forward pass writes it', () => {
  const { low, medium } = qualityPresets
  expect(waterChoice({ ...medium, post: 'screen' }).features).toContain('DISPLAY')
  expect(waterChoice({ ...low, post: 'film' }).features).toContain('DISPLAY')
  expect(waterChoice({ ...medium, post: 'film' }).features).not.toContain('DISPLAY')
  expect(waterChoice({ ...low, post: 'film', ambientOcclusion: 'half' }).features).not.toContain('DISPLAY')
})

test('sky consumers share a graph texture until the last stage releases it', () => {
  let count = 0
  const owner = {
    targets: {},
    texture() {
      count++
      return {
        destroy() {
          count--
        },
      }
    },
  } as unknown as RenderType<'owner'>
  const sky = skyCube(owner, 64)
  const water = skyCube(owner, 64)
  const other = skyCube({ ...owner, targets: { ...owner.targets } }, 64)
  expect(water.sky).toBe(sky.sky)
  expect(other.sky).not.toBe(sky.sky)
  expect(count).toBe(2)
  sky.destroy()
  sky.destroy()
  expect(count).toBe(2)
  other.destroy()
  water.destroy()
  expect(count).toBe(0)
  const next = skyCube(owner, 64)
  expect(next.sky).not.toBe(sky.sky)
  next.destroy()
  expect(count).toBe(0)
})
