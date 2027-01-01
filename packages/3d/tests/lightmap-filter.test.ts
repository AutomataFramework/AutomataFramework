import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { passes } from '../src/appearance/passes.ts'
import { traceTable } from '../src/look/notes.ts'
import { lightmap, modern, vintage, vintageLowPixel, vintageHighPixel } from '../src/look.ts'
import { retroLightmaps } from '../src/look-engine/baked-light/filter.ts'
import { surfaceCache } from '../src/render-graph/surfaces/surfaces.ts'
import { scene } from '../src/shaders/forward/retro.ts'
import { shop3D } from './vintage/hall.ts'

for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
  test(tier + ' defaults to bilinear and admits only the supported lightmap filters', () => {
    for (const preset of [modern, vintage, vintageLowPixel, vintageHighPixel])
      expect(preset.passes[tier].lightmapFilter, preset.id).toBe('bilinear')
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).lightmapFilter).toBe('bilinear')
    expect(schema.parse({ lightmapFilter: 'bilinear' }).lightmapFilter).toBe('bilinear')
    expect(schema.safeParse({ lightmapFilter: 'bicubic' }).success).toBe(tier !== 'low')
    expect(schema.safeParse({ lightmapFilter: 'nearest' }).success).toBe(false)
  })

test('only lit surfaces read the lightmap filter', () => {
  expect(traceTable.lightmapFilter).toEqual({ plain: 'unread', retro: 'read', physical: 'read' })
})

for (const lightmapFilter of ['bilinear', 'bicubic'] as const)
  test(lightmapFilter + ' uses only explicit, unpainted grid lightmaps', () => {
    const mesh = shop3D(false, false)[0]!
    const atlas = lightmap(2, 1, new Uint8Array(8))
    const grid = { bakedMeshes: new Map([[mesh, atlas]]) }
    const settings = { ...vintage.passes.medium, lightmapFilter }
    expect(retroLightmaps({}, settings)(mesh)).toBeUndefined()
    const lookup = retroLightmaps(grid, settings)
    expect(lookup(mesh)?.atlas).toBe(atlas)
    expect(lookup(mesh)?.bicubic).toBe(lightmapFilter === 'bicubic')
    mesh.paintedLight = new Uint8Array(mesh.positions.length).fill(64)
    expect(lookup(mesh)).toBeUndefined()
  })

test('bicubic needs a second mip level on at least one axis', () => {
  const mesh = shop3D(false, false)[0]!
  for (const [width, height] of [
    [1, 1],
    [1, 2],
    [2, 1],
  ] as const) {
    const atlas = lightmap(width, height, new Uint8Array(width * height * 4).fill(64))
    const lookup = retroLightmaps({ lightmap: atlas }, { ...vintage.passes.medium, lightmapFilter: 'bicubic' })
    expect(lookup(mesh)?.bicubic).toBe(width > 1 || height > 1)
  }
})

test('a raw atlas clamps both axes even when the same image repeats on a material', () => {
  const owner = {
    gpu: { limits: { maxTextureSize: 16 } },
    texture(_name: string, options: object) {
      return { ...options, write() {}, destroy() {} }
    },
  } as unknown as RenderOwner
  const cache = surfaceCache(owner, false)
  const atlas = { width: 2, height: 2, bytes: new Uint8Array(16) }
  const baked = { atlas, coordinates: new Float32Array(6), bicubic: true }
  const vertices = new Float32Array(51)
  try {
    const { inputs } = cache.bind({ shader: scene, data: new Float32Array(256), vertices, image: atlas, baked })
    expect(inputs.picture).toMatchObject({ wrapS: 'repeat', wrapT: 'repeat' })
    expect(inputs.bakedAtlas).toBe(cache.lightmap(atlas))
    expect(inputs.bakedAtlas).toMatchObject({ wrapS: 'clamp', wrapT: 'clamp' })
  } finally {
    cache.destroy()
  }
})
