import { withSurface } from '../../packages/3d/src/shaders/figure-surface/overlays.ts'
import { surfaceWeather } from '../../packages/3d/src/look/weather/uniforms.ts'
import { lightLength, pointLimit } from '../../packages/3d/src/shaders/modern/frame/layout.ts'
import {
  groundShadowShader2D,
  radialShadowShader2D,
  lightReceiverShader2D,
  lightShader2D,
} from '../../packages/2d/src/shaders.ts'
import { colourMatrix } from '../../packages/core/src/render/shaders/colour-matrix.ts'
import { paletteGrid } from '../../packages/core/src/render/filters/palette-table.ts'
import { paletteSnap } from '../../packages/core/src/render/filters/palette.ts'
import { vintageSprite } from '../../packages/3d/src/shaders/vintage/figures/sprite.ts'
import { modernSprite } from '../../packages/3d/src/shaders/modern/figures/sprite.ts'
import { plainSprite } from '../../packages/3d/src/shaders/plain/sprite.ts'
import { crtScreen, lcdScreen } from '../../packages/core/src/render/shaders/display.ts'
import {
  depthReader,
  grade,
  openRenderOwner,
  pipelineEntry,
  targetWriter,
  type DrawState,
  type RenderOwner,
  type GeometryKind,
  type ShaderSource,
  type TextureFormat,
} from '../../packages/core/src/render.ts'
import { automataLook } from '../../packages/3d/src/shaders/plain/automata.ts'
import { quadCard, quadOwners, quadState } from '../../packages/core/src/render/shaders/quad-card.ts'
import { plainCard } from '../../packages/3d/src/shaders/plain/card.ts'
import { plainLook } from '../../packages/3d/src/shaders/plain/look.ts'
import { plainMesh } from '../../packages/3d/src/shaders/plain/mesh.ts'
import { plainScene } from '../../packages/3d/src/shaders/plain/scene.ts'
import { plainSplat } from '../../packages/3d/src/shaders/plain/splat.ts'
import { pixelUpscale } from '../../packages/3d/src/shaders/vintage/pixel/upscale.ts'
import { vintageScreen } from '../../packages/3d/src/shaders/vintage/screen/screen.ts'
import { vintageRain } from '../../packages/3d/src/shaders/vintage/scene/rain.ts'
import { vintageMesh } from '../../packages/3d/src/shaders/vintage/figures/figure.ts'
import { vintageSplat } from '../../packages/3d/src/shaders/vintage/figures/splat.ts'
import { vintageScene, vintageDecal } from '../../packages/3d/src/shaders/vintage/scene/scene.ts'

import { modernScene, modernPond } from '../../packages/3d/src/shaders/modern/forward/scene.ts'
import { modernMesh } from '../../packages/3d/src/shaders/modern/figures/figure.ts'
import { modernSplat } from '../../packages/3d/src/shaders/modern/figures/splat.ts'
import { cardComposite } from '../../packages/3d/src/shaders/modern/screen/cards.ts'
import { lateState } from '../../packages/3d/src/render-graph/late.ts'
import { modernCopy, modernPresent, modernTemporal } from '../../packages/3d/src/shaders/modern/screen/resolve.ts'
import { screenFinish, retroFinish } from '../../packages/3d/src/shaders/screen/outline.ts'
import { modernOcclusion, modernBlur } from '../../packages/3d/src/shaders/modern/occlusion/horizons.ts'
import { modernWater } from '../../packages/3d/src/shaders/modern/water/surface.ts'
import {
  modernBloomDown,
  modernBloomUp,
  modernComposite,
  modernExposure,
} from '../../packages/3d/src/shaders/modern/meter/bloom.ts'
import { litSurface } from '../../packages/3d/src/shaders/material/surface.ts'
import { lightClusters } from '../../packages/3d/src/shaders/modern/compute/clusters.ts'
import { countLight, resolveLight } from '../../packages/3d/src/shaders/modern/compute/histogram.ts'

type Module = {
  source: ShaderSource
  sample?: string[]
  targets: readonly TextureFormat[] | ((features: readonly string[]) => readonly TextureFormat[])
  variants?: (features: readonly string[]) => readonly Record<string, number>[]
  geometry(features: readonly string[]): GeometryKind
  state?: DrawState
}
const surface: readonly TextureFormat[] = ['rgba8unorm', 'rgba8unorm', 'depth24plus']
const forward = (geometry: GeometryKind): Omit<Module, 'source'> => ({
  geometry: () => geometry,
  targets: (features) =>
    features.includes('HDR') && !features.includes('DEPTH_ONLY')
      ? [
          'rgba16float',
          'rg16float',
          features.includes('CONTACT') ? 'rgba16float' : 'rgba8unorm',
          'rgba8unorm',
          'depth24plus',
        ]
      : surface,
  variants: (features) =>
    features.includes('HDR') && !features.includes('DEPTH_ONLY')
      ? [{ lights: 16 }, { lights: 64 }, { lights: 256 }]
      : [{ lights: 4 }],
})
const step: Omit<Module, 'source'> = {
  targets: ['rgba8unorm'],
  geometry: () => 'screen',
  state: { depth: { test: false, write: false } },
}
/** Every TSL module that is a whole program, by the name of its export. The check fails when one is not here. */
export const modules: Record<string, Module> = {
  litSurface: { source: litSurface, targets: ['rgba8unorm', 'depth24plus'], geometry: () => 'mesh' },
  depthReader: { source: depthReader, ...step },
  grade: { source: grade, ...step },
  colourMatrix: { source: colourMatrix, ...step },
  paletteGrid: { source: paletteGrid, ...step },
  paletteSnap: { source: paletteSnap, ...step },
  crtScreen: { source: crtScreen, ...step },
  lcdScreen: { source: lcdScreen, ...step },
  targetWriter: { source: targetWriter, targets: surface, geometry: () => 'screen' },
  automataLook: { source: automataLook, ...step },
  plainLook: { source: plainLook, ...step },
  quadCard: { source: quadCard, targets: [], geometry: () => 'sprite2D', state: quadState },
  quadOwners: { source: quadOwners, targets: ['rgba8unorm'], geometry: () => 'sprite2D', state: quadState },
  plainSprite: { source: plainSprite, targets: surface, geometry: () => 'sprite2D' },
  vintageSprite: { source: vintageSprite, targets: surface, geometry: () => 'sprite2D' },
  modernSprite: { source: modernSprite, ...forward('sprite2D') },
  plainCard: { source: plainCard, targets: surface, geometry: () => 'card' },
  plainScene: { source: plainScene, targets: surface, geometry: () => 'mesh' },
  plainMesh: {
    source: plainMesh,
    targets: surface,
    geometry: (features) => (features.includes('SKINNED') ? 'skinned' : 'mesh'),
  },
  plainSplat: {
    source: plainSplat,
    targets: surface,
    geometry: (features) => (features.includes('SKINNED') ? 'skinnedSplat' : 'splat'),
  },
  vintageScene: { source: vintageScene, targets: surface, geometry: () => 'mesh' },
  vintageDecal: { source: vintageDecal, targets: surface, geometry: () => 'mesh', state: { blend: 'over' } },
  vintageMesh: { source: vintageMesh, targets: surface, geometry: () => 'skinned' },
  vintageSplat: { source: vintageSplat, targets: surface, geometry: () => 'skinnedSplat' },
  vintageRain: { source: vintageRain, targets: surface, geometry: () => 'splat', state: { blend: 'over' } },
  pixelUpscale: { source: pixelUpscale, ...step },
  vintageScreen: { source: vintageScreen, ...step },
  modernScene: { source: modernScene, ...forward('mesh') },
  modernPond: { source: modernPond, ...forward('mesh') },
  modernMesh: { source: modernMesh, ...forward('skinned') },
  modernSplat: { source: modernSplat, ...forward('skinnedSplat') },
  modernCopy: { source: modernCopy, ...step },
  modernTemporal: { source: modernTemporal, ...step },
  modernPresent: { source: modernPresent, ...step },
  retroFinish: { source: retroFinish, ...step },
  screenFinish: { source: screenFinish, ...step },
  modernOcclusion: {
    source: modernOcclusion,
    ...step,
    variants: (features) => (features.includes('CONTACT') ? [4, 8, 16].map((steps) => ({ steps })) : [{}]),
  },
  modernBlur: { source: modernBlur, ...step },
  modernWater: {
    source: modernWater,
    ...step,
    variants: () => [
      { waves: 4, lights: 16 },
      { waves: 6, lights: 64 },
      { waves: 8, lights: 256 },
    ],
  },
  modernBloomDown: { source: modernBloomDown, ...step },
  modernBloomUp: { source: modernBloomUp, ...step },
  modernExposure: { source: modernExposure, ...step },
  modernComposite: { source: modernComposite, ...step },
  cardComposite: { source: cardComposite, ...step, state: quadState },
  groundShadowShader2D: {
    source: groundShadowShader2D,
    targets: ['rgba8unorm', 'depth24plus'],
    geometry: () => 'sprite2D',
  },
  radialShadowShader2D: { source: radialShadowShader2D, targets: ['depth24plus'], geometry: () => 'sprite2D' },
  lightReceiverShader2D: {
    source: lightReceiverShader2D,
    targets: ['rgba8unorm'],
    geometry: () => 'sprite2D',
    state: quadState,
  },
  lightShader2D: { source: lightShader2D, ...step, variants: () => [8, 16, 24, 32].map((lights) => ({ lights })) },
}

/** Every set of features, from none to all. */
const choices = (features: readonly string[]) =>
  Array.from({ length: 2 ** features.length }, (_, mask) =>
    features.filter((_feature, bit) => (mask >> bit) & 1),
  ).filter((set) => {
    if (
      set.some((name) => ['PAINTED_LIGHT', 'VERTEX_LAMPS', 'CLOUD_SHADOW'].includes(name)) &&
      set.some((name) => name === 'DEPTH_ONLY' || name === 'UNLIT')
    )
      return false
    if (set.includes('CARD') && !set.includes('LATE')) return false
    if (
      set.includes('RADIAL') &&
      (!set.includes('ORTHOGRAPHIC') || set.includes('DEPTH_ONLY') || set.includes('UNLIT'))
    )
      return false
    if (set.includes('LATE') && set.some((name) => ['INSTANCES', 'DEPTH_ONLY', 'CONTACT'].includes(name))) return false
    if (features.includes('METER') && !set.includes('HDR') && set.length) return false
    if (set.includes('SORTED') && !set.includes('ROWS')) return false
    if (set.includes('ROWS') && set.some((key) => ['DEPTH_ONLY', 'RAW'].includes(key))) return false
    if (set.includes('CONTACT') && features.includes('HDR') && !set.includes('HDR')) return false
    if (
      set.includes('CONTACT') &&
      features.includes('OCCLUSION') &&
      !features.includes('HDR') &&
      !set.includes('OCCLUSION')
    )
      return false
    if (set.includes('LINE_DISTANCE') && (set.includes('NORMALS') || set.includes('CONTACT'))) return false
    if (set.includes('CONTACT_ONLY') && !set.includes('CONTACT')) return false
    if (set.includes('CONTACT') && set.includes('DEPTH_ONLY')) return false
    if (set.includes('RAW') && (set.includes('FADED') || set.includes('UNLIT'))) return false
    if (set.includes('DEPTH_ONLY') && set.includes('UNLIT')) return false
    if (set.includes('INSTANCES') && set.some((name) => ['SKINNED', 'CLOTH', 'FADED'].includes(name))) return false
    return true
  })

async function digest(text: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function buildCompute(owner: RenderOwner) {
  const records = owner.buffer('lights', 'storage', new Float32Array(lightLength(pointLimit) * 4), 4)
  const grid = owner.buffer('grid', 'storage', new Uint32Array(4096 * 8))
  const bins = owner.buffer('histogram', 'storage', new Uint32Array(65))
  const scene = owner.texture('scene', { width: 8, height: 8, format: 'rgba8unorm', use: ['read'], filter: 'linear' })
  const steps = [
    ...[16, 64, 256].map((limit) => lightClusters(records.attribute, grid.attribute, limit)),
    ...[16, 64, 256].map((limit) => lightClusters(records.attribute, grid.attribute, limit, true)),
    countLight(scene.texture, bins.attribute, 4, 4),
    resolveLight(bins.attribute),
  ]
  const { _nodes } = owner.renderer as unknown as {
    _nodes: { getForCompute(step: (typeof steps)[number]): { computeShader: string } }
  }
  await owner.renderer.compileComputeAsync(steps)
  return Promise.all(
    steps.map(async (kernel) => {
      const { computeShader } = _nodes.getForCompute(kernel)
      if (!computeShader) throw Error('No compute shader for ' + kernel.name)
      return 'webgpu | ' + kernel.name + ' | ' + (await digest(computeShader))
    }),
  )
}

/** Builds every module with every choice, and gives one line for each program with the hashes of its two texts. */
export async function buildModules(api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  try {
    surfaceWeather(owner)()
    const { programs, gpu } = owner
    if (gpu.api !== api) throw Error(`The check asked for ${api} and got ${gpu.api}.`)
    // Surface programs are composed per draw. Capture four painted layers and one tear in each look.
    const builds = Object.values(modules)
    for (const base of Object.values(modules)) {
      const { source } = base
      if (![plainMesh, plainSplat, vintageMesh, vintageSplat, modernMesh, modernSplat].includes(source)) continue
      const splat = source.name.endsWith(' splat')
      builds.push({
        ...base,
        source: withSurface(source, { splat, atlas: true, paint: [0, 1, 2, 3], wear: [2], covered: false }),
        sample: source.features.includes('SKINNED') ? ['SKINNED'] : ['ORTHOGRAPHIC'],
      })
    }
    programs.add(builds.map(({ source }) => source))
    const lines: string[] = []
    for (const { source, targets, geometry, state, variants, sample } of builds)
      for (const features of sample ? [sample] : choices(source.features))
        for (const parameters of variants?.(features) ?? [{}]) {
          const entry = pipelineEntry(source, {
            choice: { features, parameters },
            ...(state && { state }),
            targets: typeof targets === 'function' ? targets(features) : targets,
            geometry: features.includes('INSTANCES') ? 'instances' : geometry(features),
            ...(features.includes('LATE') && {
              targets: [features.includes('HDR') ? 'rgba16float' : 'rgba8unorm', 'depth24plus'] as const,
              state: lateState,
            }),
            ...(features.includes('RAW') &&
              source !== litSurface && {
                targets: ['rgba8unorm'] as const,
                state: { blend: 'premultiplied' as const, depth: { test: false, write: false } },
              }),
          })
          // oxlint-disable-next-line no-await-in-loop -- the manager builds one entry at a time
          await programs.build(entry)
          const { vertex, fragment } = programs.text(entry.id)!
          // oxlint-disable-next-line no-await-in-loop
          lines.push(`${api} | ${entry.id} | ${await digest(vertex)} ${await digest(fragment)}`)
        }
    if (api === 'webgpu') lines.push(...(await buildCompute(owner)))
    return { names: Object.keys(modules), lines, gpu: gpu.name }
  } finally {
    await owner.destroy()
  }
}
