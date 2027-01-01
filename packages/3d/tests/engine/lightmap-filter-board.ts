import { texture } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { bicubicLightmap } from '../../src/look-engine/baked-light/filter.ts'
import { surfaceCache } from '../../src/render-graph/surfaces/surfaces.ts'
import { sampleLightmap } from '../../src/shaders/surface/lightmap.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, lightmap, modern, vintage } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { shop3D } from '../vintage/hall.ts'
import { picture, width, height } from './courtyard.ts'

async function linearSamples(owner: RenderOwner) {
  const atlas = owner.texture('sharp RGBM edge', {
    width: 8,
    height: 2,
    mipLevels: 2,
    format: 'rgba8unorm',
    use: ['read'],
    filter: 'linear',
  })
  try {
    const pixels = new Uint8Array(8 * 2 * 4)
    for (let i = 0; i < 16; i++) pixels.set([255, 128, 64, i % 8 < 4 ? 1 : 255], i * 4)
    atlas.write(pixels)
    const points = Array.from({ length: 65 }, (_, index) => [index / 64, 0.5])
    return await evaluate(owner, 'linear RGBM edge', points, 3, (given) => {
      const light = sampleLightmap(texture(atlas.texture), given(0).xy, ['BICUBIC_LIGHTMAP'])
      return [light.r, light.g, light.b]
    })
  } finally {
    atlas.destroy()
  }
}

function wall() {
  const mesh = shop3D(false, false)[0]!
  const bytes = new Uint8Array(16 * 9 * 4)
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 16; x++) {
      const warm = (x - 12) ** 2 + (y - 6) ** 2 <= 2
      bytes.set(warm ? [255, 147, 60, 31] : [255, 244, 225, x < 8 ? 4 : 20], (y * 16 + x) * 4)
    }
  mesh.lightmapRegion = 'wall'
  mesh.condition = 'pristine'
  for (let i = 0; i < mesh.sky.length; i++) {
    const u = mesh.uv[2 * i]! / 3
    const v = mesh.uv[2 * i + 1]! / 2.8
    mesh.positions.set([16 * u - 8, 9 * v - 4.5, 0], 3 * i)
    mesh.lightmapUV.set([(16 * u) / 2048, (9 * v) / 2048], 2 * i)
  }
  return { mesh, bakedMeshes: new Map([[mesh, lightmap(16, 9, bytes)]]) }
}

const constant = lightmap(1, 1, new Uint8Array([255, 128, 64, 16]))

async function constantSamples(owner: RenderOwner) {
  const cache = surfaceCache(owner, false)
  try {
    const atlas = cache.lightmap(constant)
    const passes = { ...vintage.passes.medium, lightmapFilter: 'bicubic' as const }
    const features = bicubicLightmap(constant, passes) ? ['BICUBIC_LIGHTMAP'] : []
    return await evaluate(
      owner,
      'constant RGBM',
      [
        [0, 0],
        [0.5, 0.5],
        [1, 1],
      ],
      6,
      (given) => {
        const image = texture(atlas.texture)
        const linear = sampleLightmap(image, given(0).xy, [])
        const cubic = sampleLightmap(image, given(0).xy, features)
        return [linear.r, linear.g, linear.b, cubic.r, cubic.g, cubic.b]
      },
    )
  } finally {
    cache.destroy()
  }
}

async function renderWall(owner: RenderOwner, mode: 'edge' | 'constant' | 'physical only') {
  const { mesh, bakedMeshes } = wall()
  if (mode === 'constant') bakedMeshes.set(mesh, constant)
  const scene = { meshes: [mesh] }
  const sun = { direction3D: { x: 0, y: 1, z: 0 }, strength: 0, lux: 95000, colour: [1, 1, 1] as const }
  const options = { sun, time: () => 0 }
  const graph = graphView(owner, [], () => 0)
  const grid = createLook(vintage, mode === 'physical only' ? options : { ...options, bakedMeshes })
  const studio = createLook(modern, { ...options, bakedMeshes })
  const state = await definitionOf(grid)!.load(owner, graph.controls, scene)
  await definitionOf(studio)!.load(owner, graph.controls, scene)
  const selection = selectLook3D(
    [grid, studio],
    new Map([
      [grid, state],
      [studio, state],
    ]),
    'vintage',
    undefined,
    owner.gpu,
  )
  const shot = {
    position3D: { x: 0, y: 0, z: 5 },
    target3D: { x: 0, y: 0, z: 0 },
    projection: { type: 'orthographic' as const, height: 9 },
  }
  const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
  const solid = { background: [1, 0, 1, 1], draws: [], program: { pass: 'mesh' as const } }
  const frames = []
  graph.sync(selection, 'medium')
  try {
    graph.controls.resize(width, height)
    for (const lighting of ['physical', 'retro', 'painted'] as const) {
      const preset = lighting === 'physical' ? modern : vintage
      for (const filter of ['default', 'bilinear', 'bicubic'] as const) {
        const medium = {
          ...vintage.passes.medium,
          lightmapFilter: preset.passes.medium.lightmapFilter,
          sunShadow: 'off' as const,
          bloom: 0,
          resolutionScale: 1,
          ...(filter !== 'default' && { lightmapFilter: filter }),
        }
        selection.setLook3D({
          ...preset,
          lighting,
          painted: { base: [0.8, 0.8, 0.8] },
          gridLines: 0,
          passes: { ...preset.passes, medium },
        })
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- read each image before replacing the filter.
        const bytes = await graph.readScreen()
        const edge = Array.from({ length: 160 }, (_, x) => bytes[((height / 2) * width + x + 240) * 4]!)
        let invalid = 0
        for (let index = 0; index < bytes.length; index += 4)
          for (let channel = 0; channel < 3; channel++) {
            const value = bytes[index + channel]!
            if (value === 0 || value === 255) invalid++
          }
        frames.push({ lighting, filter, png: picture(bytes).png, edge, invalid })
      }
    }
    return frames
  } finally {
    graph.controls.close()
  }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => ({
    api: owner.gpu.api,
    samples: await linearSamples(owner),
    single: await constantSamples(owner),
    frames: await renderWall(owner, 'edge'),
    constant: await renderWall(owner, 'constant'),
    physicalOnly: await renderWall(owner, 'physical only'),
  }))
