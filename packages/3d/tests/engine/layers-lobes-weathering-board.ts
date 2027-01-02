import { assetDigest, createSimulationHost } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { definitionOf, plainLook } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { lantern } from '../../src/light/lamps.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { lobeNames, type Material } from '../../src/materials/material.ts'
import { materialLibrary } from '../../src/material-draw/library.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import type { Batch } from '../../src/geometry/batches.ts'
import { draws, setFigureOverlay } from '../../src/figure-draw/overlays/overlays.ts'
import { cloudSurface } from '../../src/figure-draw/parts/surface.ts'
import { calibrationSphere } from '../fixtures/calibration/sphere.ts'

export const width = 384,
  height = 192
const origin = { x: 0, y: 0, z: 0 }
const camera = { position3D: { ...origin, z: 3.8 }, target3D: origin }
const matrix = projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
const stone: Material = {
  ...stockMaterial('stone'),
  linearColour: [0.43, 0.24, 0.13],
  maps: {},
  roughness: 0.42,
  metallic: 0.12,
}
const lobes = { coat: 0.85, sheen: 0.8, iridescence: 0.52, anisotropy: 0.78, subsurface: 0.68, transmission: 0.37 }
const lamp = lantern({ x: 0, y: 1.2, z: 1.9 }, 'none', 7200, 6, [0.5, 0.78, 1])
const sphere = calibrationSphere(origin, 0.86, 'stone', 1)

function figure(pass: 'mesh' | 'splat', material: string, overlay?: { roughness?: number; metallic?: number }): Batch {
  const values: number[] = []
  const splat = pass === 'splat'
  for (let i = 0; i < sphere.sky.length; i += splat ? 6 : 1) {
    const position = sphere.positions.subarray(3 * i, 3 * i + 3)
    const normal = sphere.normals.subarray(3 * i, 3 * i + 3)
    if (!splat) values.push(...position, ...normal, 0, 0, 0.43, 0.24, 0.13)
    else {
      const tangent = sphere.tangents.subarray(3 * i, 3 * i + 3)
      const x = normal[0]!,
        y = normal[1]!,
        z = normal[2]!
      const a = tangent[0]!,
        b = tangent[2]!
      values.push(
        ...position,
        x * 0.01,
        y * 0.01,
        z * 0.01,
        a * 0.085,
        0,
        b * 0.085,
        y * b * 0.085,
        (z * a - x * b) * 0.085,
        -y * a * 0.085,
        0.69,
        0.53,
        0.4,
        1,
      )
    }
  }
  const geometry = { program: { pass }, vertices: Float32Array.from(values) }
  if (splat) cloudSurface.set(geometry, {})
  if (overlay) {
    const host = createSimulationHost()
    draws(host).set('sample', { parts: [geometry], order: [0], layerMask: 1 })
    setFigureOverlay(host, 'sample', 0, {
      id: 'finish',
      picture: { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) },
      regions: { 0: overlay },
    })
  }
  const batch: Batch = { geometry, material, uniforms: new Float32Array(batchFloats) }
  place3D(
    batch,
    { position3D: { ...origin, x: splat ? 0.98 : -0.98 } },
    matrix,
    { sunDirection3D: { ...origin, z: 1 }, ambient: 1 },
    splat ? 2 : 1,
  )
  return batch
}

export function sample(name: string, bytes: Uint8Array, reference?: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  let mesh = 0,
    splat = 0
  if (reference)
    for (let index = 0; index < bytes.length; index += 4) {
      if (bytes.subarray(index, index + 3).every((v, i) => v === reference[index + i])) continue
      if ((index / 4) % width < width / 2) mesh++
      else splat++
    }
  return { name, mesh, splat, png: canvas.toDataURL().split(',')[1]!, presented: assetDigest(bytes) }
}

export async function render(
  owner: RenderOwner,
  lighting: 'physical' | 'retro' | 'plain',
  file: Material,
  enabled: boolean,
  figures: boolean,
  light = lamp,
  directOnly = false,
) {
  const graph = graphView(owner, [], () => 0)
  const preset = lighting === 'physical' ? modern : vintage
  const look =
    lighting === 'plain'
      ? plainLook()
      : createLook(preset, {
          time: () => 0,
          lamps: [light],
          materials: { stone: { directOnly } },
          sun: { direction3D: { x: 0.48, y: 0.64, z: 0.6 }, colour: [1, 0.85, 0.65], strength: 0.7 },
        })
  const materials = {
    [file.id]: file,
    rust: { ...stone, linearColour: [0.82, 0.07, 0.02] as const },
    moss: { ...stone, linearColour: [0.07, 0.57, 0.1] as const },
    ice: { ...stone, linearColour: [0.1, 0.3, 0.84] as const },
  }
  const mesh = calibrationSphere(origin, 0.92, 'stone', 1)
  mesh.condition = 'pristine'
  mesh.sky = mesh.sky.map((_, i) => Math.round(150 + mesh.normals[3 * i + 1]! * 95))
  mesh.cornerOcclusion = mesh.sky.map((_, i) => Math.round(140 + mesh.normals[3 * i]! * 100))
  mesh.paintedLight = Uint8Array.from(mesh.positions, (value) => Math.round(128 + value * 120))
  const pictures = {
    bands: {
      width: 2,
      height: 2,
      bytes: Uint8Array.of(0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0, 255),
    },
  }
  const built = { meshes: figures ? [] : [mesh], surfaces: { materials, pictures } }
  const library = new Map([[file.id, { material: file }]])
  materialLibrary.set(owner.programs, library)
  const state = await definitionOf(look)!.load(owner, graph.controls, built)
  const selection = selectLook3D([look], new Map([[look, state]]), look.name, undefined, owner.gpu)
  const high = {
    ...preset.passes.low,
    materialLobes: enabled,
    resolutionScale: 1,
    antiAliasing: 'off' as const,
    bloom: 0,
  }
  selection.setLook3D({ lighting, gridLines: 0, filters: [], passes: { ...preset.passes, high } })
  selection.frame('high', false)
  graph.sync(selection, 'high')
  graph.controls.resize(width, height)
  const pair = (finish?: { roughness?: number; metallic?: number }) => [
    figure('mesh', file.id, finish),
    figure('splat', file.id, finish),
  ]
  const batches = figures ? pair() : []
  async function draw(material: Material, figuresToDraw = batches) {
    library.set(file.id, { material })
    const solid = { background: [0, 0, 0, 1], draws: figuresToDraw, program: { pass: 'mesh' as const } }
    graph.draw({ solid, projection: matrix, faded: [] }, camera, { postSolid() {}, beforePresent() {} })
    return new Uint8Array(await graph.readScreen())
  }
  try {
    const bytes = await draw(file)
    const results = []
    if (figures && enabled && file.coat && light === lamp) {
      for (const key of lobeNames) {
        // oxlint-disable-next-line no-await-in-loop -- each read must finish before changing the material
        results.push(sample('without-' + key, await draw({ ...file, [key]: 0 }), bytes))
      }
      for (const [name, finish] of Object.entries({ roughness: { roughness: 0.9 }, metallic: { metallic: 0.84 } })) {
        // oxlint-disable-next-line no-await-in-loop -- isolate each overlay finish on both figure types
        results.push(sample(name, await draw(file, pair(finish)), bytes))
      }
    }
    return {
      bytes,
      results,
      omitted: graph
        .trace()
        .filter((row) => row.skipped)
        .map((row) => row.node),
    }
  } finally {
    graph.controls.close()
    materialLibrary.delete(owner.programs)
  }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const file = { ...stone, ...lobes }
    const draw = (material: Material, on = true, light = lamp) => render(owner, 'physical', material, on, true, light)
    const off = await draw(file, false)
    const omitted = await draw(stone)
    const full = await draw(file)
    const away = await draw(file, true, { ...lamp, axis3D: { ...origin, z: 1 }, cone: { inner: 0.7, outer: 0.5 } })
    const toward = await draw(file, true, { ...lamp, axis3D: { ...origin, z: -1 }, cone: { inner: 0.9, outer: 0.7 } })
    const results = [
      sample('off', off.bytes),
      sample('omitted', omitted.bytes),
      sample('lobes', full.bytes, off.bytes),
      ...full.results,
      sample('away', away.bytes, full.bytes),
      sample('spot', toward.bytes, away.bytes),
    ]
    const layers: Material['layers'] = [
      { id: 'rust', material: 'rust', mask: 'vertex' },
      { id: 'moss', material: 'moss', mask: 'height' },
      { id: 'ice', material: 'ice', mask: 'slope' },
    ]
    const mapped: Material['layers'] = [...layers.slice(0, 2), { id: 'ice', material: 'ice', mask: { map: 'bands' } }]
    const variants: Record<string, Material> = {
      vertex: { ...stone, layers: layers.slice(0, 1) },
      height: { ...stone, layers: layers.slice(1, 2) },
      slope: { ...stone, layers: layers.slice(2) },
      layers: { ...stone, layers },
      map: { ...stone, layers: mapped },
      wear: { ...stone, weather: { wear: 1 } },
      dirt: { ...stone, weather: { dirt: 1 } },
      growth: { ...stone, weather: { growth: 1 } },
      combined: { ...file, layers: mapped, weather: { wear: 0.7, dirt: 0.6, growth: 0.5 } },
    }
    const surface = (material: Material) => render(owner, 'physical', material, true, false)
    const bare = await surface(stone)
    results.push(sample('bare', bare.bytes))
    for (const [name, material] of Object.entries(variants)) {
      // oxlint-disable-next-line no-await-in-loop -- the graph owns the current render targets
      const frame = await surface(material)
      results.push(sample(name, frame.bytes, bare.bytes))
    }
    const repeat = await surface(variants.combined!)
    results.push(sample('repeat', repeat.bytes))
    const direct = await render(owner, 'physical', file, true, false, lamp, true)
    const directBase = await render(owner, 'physical', file, false, false, lamp, true)
    const plain = await render(owner, 'plain', file, true, false)
    const { retro, vintageBase, weathered, withoutMap } = await withOwner(api, async (other) => ({
      retro: await render(other, 'retro', file, true, false),
      vintageBase: await render(other, 'retro', stone, false, false),
      weathered: await render(other, 'retro', variants.combined!, true, false),
      withoutMap: await render(other, 'retro', { ...variants.combined!, layers: mapped.slice(0, 2) }, true, false),
    }))
    results.push(
      sample('vintage', retro.bytes),
      sample('vintage-base', vintageBase.bytes),
      sample('retro-weather', weathered.bytes, vintageBase.bytes),
    )
    await owner.destroy()
    return {
      api: owner.gpu.api,
      width,
      height,
      results,
      omitted: retro.omitted,
      plain: plain.omitted,
      direct: assetDigest(direct.bytes),
      directBase: assetDigest(directBase.bytes),
      withoutMap: assetDigest(withoutMap.bytes),
      released: owner.bytes(),
    }
  })
