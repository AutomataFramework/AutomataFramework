import { decalFeatures, decalShader, decalState } from '../../packages/3d/src/shaders/decals/project.ts'
import { chromaticAberration, lensFlare, strongDeband } from '../../packages/3d/src/shaders/screen/lens.ts'
import { visibilityKernel, header, stride, words } from '../../packages/3d/src/visibility/cull/kernel.ts'
import { depthFloor, ground } from '../../packages/3d/src/particles/compute/collide.ts'
import { heightPicture } from '../../packages/3d/src/built-scene/height.ts'
import { trail } from '../../packages/3d/src/particles/compute/trail.ts'
import { spawn } from '../../packages/3d/src/particles/compute/spawn.ts'
import { move, particleBuffers } from '../../packages/3d/src/particles/compute/move.ts'
import {
  displayMask,
  displaySample,
  maskState,
  mirrorShader,
  sampleState,
} from '../../packages/3d/src/reflections/planar/shader.ts'
import { depthReduction, visibilityStep } from '../../packages/3d/src/reflections/pyramid/depth.ts'
import { screenReflections, reflectionBlend } from '../../packages/3d/src/reflections/screen/trace.ts'
import { programFog } from '../../packages/3d/src/fog/node.ts'
import { fogGrid } from '../../packages/3d/src/fog/grid/grid.ts'
import { shadowSource } from '../../packages/3d/src/shadows/soft/filter.ts'
import { capsuleOcclusion } from '../../packages/3d/src/shadows/capsule/visibility.ts'
import * as family from '../../packages/3d/src/shaders/forward/programs.ts'
import { withSurface } from '../../packages/3d/src/shaders/figure-surface/overlays.ts'
import { atmospherePresets } from '../../packages/3d/src/look/appearance-settings.ts'
import { precipitation } from '../../packages/3d/src/shaders/surface/snow/particles.ts'
import { surfaceWeather } from '../../packages/3d/src/weather/uniforms.ts'
import { lightLength, pointLimit } from '../../packages/3d/src/shaders/physical/frame/layout.ts'
import {
  groundShadowShader2D,
  radialShadowShader2D,
  lightReceiverShader2D,
  lightShader2D,
} from '../../packages/2d/src/shaders.ts'
import { colourMatrix } from '../../packages/core/src/render/shaders/colour-matrix.ts'
import { paletteGrid } from '../../packages/core/src/render/filters/palette-table.ts'
import { paletteSnap } from '../../packages/core/src/render/filters/palette.ts'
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
import { pixelUpscale } from '../../packages/3d/src/shaders/grid/upscale.ts'
import { defaultRetroScreen } from '../../packages/3d/src/shaders/screen/screen.ts'

import { cardComposite } from '../../packages/3d/src/shaders/film/screen/cards.ts'
import { lateState } from '../../packages/3d/src/render-graph/late.ts'
import { lightShafts } from '../../packages/3d/src/shafts/march.ts'
import { motionGather } from '../../packages/3d/src/lens/motion/blur.ts'
import { filmCopy, filmPresent, filmTemporal } from '../../packages/3d/src/shaders/film/screen/resolve.ts'
import { screenFinish, retroFinish } from '../../packages/3d/src/shaders/screen/outline.ts'
import { physicalOcclusion, physicalBlur } from '../../packages/3d/src/shaders/occlusion/horizons.ts'
import { physicalWater } from '../../packages/3d/src/shaders/water/surface.ts'
import {
  filmBloomDown,
  filmBloomUp,
  filmComposite,
  filmExposure,
} from '../../packages/3d/src/shaders/film/meter/bloom.ts'
import { litSurface } from '../../packages/3d/src/shaders/material/surface.ts'
import { lightClusters } from '../../packages/3d/src/shaders/physical/compute/clusters.ts'
import { countLight, resolveLight } from '../../packages/3d/src/shaders/film/meter/histogram.ts'

type Module = {
  source: ShaderSource
  mode?: 'RETRO' | 'PHYSICAL'
  flags?: readonly string[]
  sample?: string[]
  targets: readonly TextureFormat[] | ((features: readonly string[]) => readonly TextureFormat[])
  variants?: (features: readonly string[]) => readonly Record<string, number>[]
  geometry(features: readonly string[]): GeometryKind
  state?: DrawState
}
const surface: readonly TextureFormat[] = ['rgba8unorm', 'rgba8unorm', 'depth24plus']
function forward(kind: Parameters<typeof family.flags>[0], mode: 'RETRO' | 'PHYSICAL', geometry: GeometryKind): Module {
  const flags = family.flags(kind, mode)
  if (!flags) throw Error(kind + ' has no ' + mode + ' builder')
  const base = { source: family[kind], mode, flags, geometry: () => geometry }
  if (mode === 'RETRO') return { ...base, targets: surface }
  return {
    ...base,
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
  }
}
function decals(project: boolean, hdr: boolean): Module {
  const colour = hdr ? 'rgba16float' : 'rgba8unorm'
  return {
    source: decalShader,
    geometry: () => 'mesh',
    sample: decalFeatures(project, hdr),
    state: decalState(project),
    targets: project ? [colour] : [colour, 'depth24plus'],
  }
}
const step: Omit<Module, 'source'> = {
  targets: ['rgba8unorm'],
  geometry: () => 'screen',
  state: { depth: { test: false, write: false } },
}
/** Keep mode variants in the recorded compiler order, keyed by export and optional mode. */
export const modules: Record<string, Module> = {
  litSurface: { source: litSurface, targets: ['rgba8unorm', 'depth24plus'], geometry: () => 'mesh' },
  depthReader: { source: depthReader, ...step },
  chromaticAberration: { source: chromaticAberration, ...step },
  lensFlare: { source: lensFlare, ...step },
  strongDeband: { source: strongDeband, ...step },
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
  'sprite RETRO': forward('sprite', 'RETRO', 'sprite2D'),
  'sprite PHYSICAL': forward('sprite', 'PHYSICAL', 'sprite2D'),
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
  'scene RETRO': forward('scene', 'RETRO', 'mesh'),
  'decal RETRO': { ...forward('decal', 'RETRO', 'mesh'), state: { blend: 'over' } },
  'mesh RETRO': forward('mesh', 'RETRO', 'skinned'),
  'splat RETRO': forward('splat', 'RETRO', 'skinnedSplat'),
  'rain RETRO': { ...forward('rain', 'RETRO', 'splat'), flags: [], state: { blend: 'over' } },
  pixelUpscale: { source: pixelUpscale, ...step },
  defaultRetroScreen: { source: defaultRetroScreen, ...step },
  'scene PHYSICAL': forward('scene', 'PHYSICAL', 'mesh'),
  'pond PHYSICAL': forward('pond', 'PHYSICAL', 'mesh'),
  'mesh PHYSICAL': forward('mesh', 'PHYSICAL', 'skinned'),
  'splat PHYSICAL': forward('splat', 'PHYSICAL', 'skinnedSplat'),
  lightShafts: { source: lightShafts, ...step, variants: () => [16, 32].map((steps) => ({ steps })) },
  motionGather: { source: motionGather, ...step },
  filmCopy: { source: filmCopy, ...step },
  filmTemporal: { source: filmTemporal, ...step },
  filmPresent: { source: filmPresent, ...step },
  retroFinish: { source: retroFinish, ...step },
  screenFinish: { source: screenFinish, ...step, flags: screenFinish.features.filter((name) => name !== 'CAPSULES') },
  physicalOcclusion: {
    source: physicalOcclusion,
    flags: physicalOcclusion.features.filter((flag) => flag !== 'REFLECTIVE'),
    ...step,
    variants: (features) => (features.includes('CONTACT') ? [4, 8, 16].map((steps) => ({ steps })) : [{}]),
  },
  physicalBlur: { source: physicalBlur, ...step },
  physicalWater: {
    source: physicalWater,
    flags: ['ORTHOGRAPHIC', 'CAUSTICS', 'DISPLAY'],
    ...step,
    variants: () => [
      { waves: 4, lights: 16 },
      { waves: 6, lights: 64 },
      { waves: 8, lights: 256 },
    ],
  },
  filmBloomDown: { source: filmBloomDown, ...step },
  filmBloomUp: { source: filmBloomUp, ...step },
  filmExposure: { source: filmExposure, ...step },
  filmComposite: { source: filmComposite, ...step },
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
  decalShader: decals(false, false),
  'decalShader PROJECT': decals(true, false),
  'decalShader HDR': decals(false, true),
  'decalShader PROJECT HDR': decals(true, true),
}

/** Every set of features, from none to all. */
const choices = (features: readonly string[]) =>
  Array.from({ length: 2 ** features.length }, (_, mask) =>
    features.filter((_feature, bit) => (mask >> bit) & 1),
  ).filter((set) => {
    if (
      set.some((name) => ['PAINTED', 'PAINTED_LIGHT', 'VERTEX_LAMPS', 'CLOUD_SHADOW'].includes(name)) &&
      set.some((name) => name === 'DEPTH_ONLY' || name === 'UNLIT')
    )
      return false
    if (set.includes('VERTEX_LAMPS') && !features.includes('PAINTED_LIGHT') && !set.includes('PAINTED')) return false
    if (set.includes('PAINTED') && set.includes('PHYSICAL')) return false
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
  const particles = particleBuffers(owner, 64)
  const pyramid = owner.texture('depth-half', { width: 4, height: 4, format: 'rgba16float', use: ['read', 'storage'] })
  const depth = owner.texture('depth', { width: 8, height: 8, format: 'depth24plus', use: ['read', 'target'] })
  const ribbon = particleBuffers(owner, 64, 6)
  const strip = trail(owner, ribbon, { points: 6, width: 0.09 })
  const gpu = { count: 64, bounce: 0.6, collide: 'none' as const }
  const field: import('@automataframework/core').Emitter['gpu'] = {
    ...gpu,
    pulls: [{ position3D: [0, 1.55, 0], strength: 9, radius: 4 }],
  }
  const floor = ground(owner, heightPicture([{ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]) }]))
  const steps = [
    ...[16, 64, 256].map((limit) => lightClusters(records.attribute, grid.attribute, limit)),
    ...[16, 64, 256].map((limit) => lightClusters(records.attribute, grid.attribute, limit, true)),
    countLight(scene.texture, bins.attribute, 4, 4),
    resolveLight(bins.attribute),
    spawn(particles).step,
    move(particles).step,
    move(particles, { gravity: 0, gpu: field }).step,
    move(particles, { gravity: 0, gpu: { ...gpu, collide: 'depth' } }, depthFloor(depth.texture)).step,
    move(particles, { gravity: 0, gpu: { ...gpu, collide: 'height' } }, floor).step,
    move(ribbon, undefined, undefined, particles).step,
    strip.step,
    visibilityStep(depth, pyramid, true),
    visibilityKernel(
      owner.buffer('bounds', 'storage', new Float32Array(header + stride), 4).attribute,
      owner.buffer('arguments', 'storage', new Uint32Array(words)).attribute,
      [
        pyramid.texture,
        ...[2, 1].map(
          (size) =>
            owner.texture('depth level', { width: size, height: size, format: 'rgba16float', use: ['read', 'storage'] })
              .texture,
        ),
      ],
    ),
    visibilityStep(
      pyramid,
      owner.texture('depth-quarter', { width: 2, height: 2, format: 'rgba16float', use: ['read', 'storage'] }),
      false,
    ),
  ]
  const { _nodes } = owner.renderer as unknown as {
    _nodes: { getForCompute(step: (typeof steps)[number]): { computeShader: string } }
  }
  await owner.renderer.compileComputeAsync(steps)
  const result = await Promise.all(
    steps.map(async (kernel) => {
      const { computeShader } = _nodes.getForCompute(kernel)
      if (!computeShader) throw Error('No compute shader for ' + kernel.name)
      return 'webgpu | ' + kernel.name + ' | ' + (await digest(computeShader))
    }),
  )
  strip.destroy()
  ribbon.destroy()
  floor.destroy()
  particles.destroy()
  return result
}

/** Builds every module with every choice, and gives one line for each program with the hashes of its two texts. */
export async function buildModules(api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  try {
    const weather = surfaceWeather(owner)
    weather()
    const { programs, gpu } = owner
    if (gpu.api !== api) throw Error(`The check asked for ${api} and got ${gpu.api}.`)
    // Surface programs are composed per draw. Capture four painted layers and one tear in each look.
    const builds = Object.values(modules)
    const overlays = new Map<ShaderSource, ShaderSource>()
    for (const base of Object.values(modules)) {
      const { source } = base
      if (![plainMesh, plainSplat, family.mesh, family.splat].includes(source)) continue
      const splat = source.name.endsWith(' splat')
      const overlay =
        overlays.get(source) ??
        withSurface(source, { splat, atlas: true, paint: [0, 1, 2, 3], wear: [2], covered: false })
      overlays.set(source, overlay)
      builds.push({
        ...base,
        source: overlay,
        sample: source.features.includes('SKINNED') ? ['SKINNED'] : ['ORTHOGRAPHIC'],
      })
    }
    // Exercise both post destinations without changing the frozen default variants.
    for (const base of Object.values(modules)) {
      if (!base.mode) continue
      const retro = base.mode === 'RETRO'
      const painted = retro && base.flags?.includes('PAINTED')
      for (const mode of painted ? [[], ['PAINTED']] : [[]]) {
        if (
          base.source === family.scene ||
          (base.mode === 'PHYSICAL' && [family.mesh, family.splat, family.sprite].includes(base.source))
        ) {
          for (const probe of [['PROBE'], ['PROBE', 'MANUAL_PROBE'], ['PANORAMA']])
            builds.push({ ...base, sample: [...mode, 'IBL', ...probe] })
        }
        if (base.source === family.scene) {
          const flags = retro ? [...mode, 'BAKED_LIGHTMAP'] : []
          builds.push(
            { ...base, sample: [...mode, 'BAKED_SKY'] },
            { ...base, sample: [...flags, 'BAKED_SKY', 'BICUBIC_LIGHTMAP'] },
          )
          if (retro) builds.push({ ...base, sample: flags })
          builds.push({ ...base, sample: [...flags, 'BICUBIC_LIGHTMAP'] })
          if (!retro) builds.push({ ...base, sample: ['HDR', 'BICUBIC_LIGHTMAP'] })
        }
        const grid = [...mode, 'VERTEX_SNAP', 'AFFINE_WARP']
        builds.push({ ...base, sample: grid })
        if (base.source === family.mesh) {
          builds.push({ ...base, sample: [...mode, 'DETAIL_MASK'] })
          for (const flags of [['GROW'], [], ['FRESNEL']]) {
            const sample = [...mode, 'UNLIT', 'PASS_COLOUR', ...flags]
            const pass: Module = {
              ...base,
              sample,
              state: { blend: flags.includes('GROW') ? 'none' : 'add', depth: { test: true, write: false } },
            }
            builds.push(pass)
            if (!retro) builds.push({ ...pass, sample: [...sample, 'HDR'] })
          }
          const wind = [...mode, 'INSTANCES', 'WIND']
          builds.push({ ...base, sample: wind })
          if (retro)
            builds.push({
              ...base,
              sample: [...wind, 'FILM_LINEAR', 'FILM_VELOCITY'],
              targets: ['rgba16float', 'rg16float', 'rgba8unorm', 'depth24plus'],
            })
          else builds.push({ ...base, sample: [...wind, 'HDR'] })
          builds.push({ ...base, sample: [...mode, 'WIND', 'LATE', 'CARD'] })
        }
        if (base.mode === 'PHYSICAL') {
          if (base.source === family.scene) builds.push({ ...base, sample: ['BLEND_FADES'] })
          if (base.source !== family.pond) builds.push({ ...base, sample: [...grid, 'DITHER_FADES', 'HDR'] })
        }
        const light = [...mode, 'FILM_LINEAR']
        if (retro) builds.push({ ...base, sample: light, targets: ['rgba16float', 'rgba8unorm', 'depth24plus'] })
        if (base.source === family.rain || base.source === family.decal) continue
        if (retro) {
          builds.push({
            ...base,
            sample: [...grid, 'FILM_LINEAR', 'FILM_VELOCITY'],
            targets: ['rgba16float', 'rg16float', 'rgba8unorm', 'depth24plus'],
          })
          builds.push({
            ...base,
            sample: [...light, 'FILM_VELOCITY', 'FILM_NORMAL', 'SUN_SHARE'],
            targets: ['rgba16float', 'rg16float', 'rgba16float', 'rgba8unorm', 'depth24plus'],
          })
        } else
          builds.push({
            ...base,
            sample: ['SCREEN_NORMAL'],
            targets: ['rgba8unorm', 'rgba8unorm', 'rgba8unorm', 'depth24plus'],
          })
      }
    }
    const grid = api === 'webgpu' ? fogGrid(owner, 'medium', false) : undefined
    const height = programFog()
    const volume = grid && programFog(grid.integrated)
    const distance = programFog(undefined, true)
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene) continue
      if (base.mode === 'PHYSICAL') {
        builds.push({ ...base, source: distance.shader(base.source), sample: [] })
        continue
      }
      for (const mode of [[], ['PAINTED']]) {
        const sky = mode.includes('PAINTED') ? mode : ['SCATTERING_SKY']
        if (!mode.includes('PAINTED')) builds.push({ ...base, sample: sky })
        for (const fog of volume ? [height, volume] : [height]) {
          const source = fog.shader(base.source)
          builds.push({ ...base, source, sample: mode })
          builds.push({
            ...base,
            source,
            sample: [...sky, 'CLOUD_SHADOW', 'FILM_LINEAR', 'FILM_VELOCITY', 'FILM_NORMAL', 'SUN_SHARE'],
            targets: ['rgba16float', 'rg16float', 'rgba16float', 'rgba8unorm', 'depth24plus'],
          })
        }
      }
    }
    for (const base of Object.values(modules)) {
      if (base.mode && base.source !== family.rain) {
        builds.push({ ...base, source: shadowSource(base.source, ['NO_SHADOWS']), sample: ['NO_SHADOWS'] })
        if (base.mode === 'PHYSICAL') {
          for (const sun of ['SUN_MAP', 'SUN_OFF']) builds.push({ ...base, sample: [sun] })
        } else {
          if (base.flags?.includes('DEPTH_ONLY')) builds.push({ ...base, sample: ['DEPTH_ONLY', 'SHADOW_ATLAS'] })
          const modes: string[][] = [[]]
          if (base.flags?.includes('PAINTED')) modes.push(['PAINTED'])
          if (base.flags?.includes('VERTEX_LAMPS')) modes.push(['PAINTED', 'VERTEX_LAMPS'])
          for (const mode of modes) {
            builds.push({ ...base, sample: [...mode, 'SHADOW_ATLAS'] })
            builds.push({ ...base, sample: [...mode, 'SHADOW_ATLAS', 'SUN_MAP'] })
            builds.push({ ...base, sample: [...mode, 'SHADOW_ATLAS', 'SUN_OFF'] })
          }
        }
      }
      if (base.source === physicalWater) {
        for (const sun of [[], ['NO_SHADOWS'], ['SUN_MAP']])
          for (const post of [[], ['DISPLAY']]) {
            if (sun.length) builds.push({ ...base, sample: [...sun, ...post] })
            builds.push({ ...base, sample: [...sun, ...post, 'CAUSTICS', 'RETRO_WATER'] })
          }
      }
    }
    for (const [source, mode, geometry] of [
      [family.pond, 'RETRO', 'mesh'],
      [family.decal, 'PHYSICAL', 'mesh'],
      [family.rain, 'PHYSICAL', 'splat'],
      [family.rain, 'RETRO', 'splat'],
    ] as const) {
      const geometryFlags = ['VERTEX_SNAP', 'AFFINE_WARP']
      if (mode === 'RETRO')
        builds.push({ source, mode, geometry: () => geometry, targets: surface, sample: [...geometryFlags, 'PAINTED'] })
      if (source !== family.rain || mode === 'PHYSICAL')
        builds.push({ source, mode, geometry: () => geometry, targets: surface, sample: geometryFlags })
    }
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene) continue
      const modes = base.mode === 'RETRO' ? [[], ['PAINTED']] : [[], ['HDR', 'OCCLUSION']]
      for (const mode of modes)
        for (const flags of [[], ['QUADRATIC_PROBES']])
          builds.push({ ...base, sample: [...mode, 'GLOBAL_PROBES', ...flags] })
      for (const mode of modes)
        for (const flags of [[], ['BENT_OCCLUSION']])
          builds.push({ ...base, sample: [...mode, 'SPECULAR_AA', ...flags] })
    }
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene && base.source !== physicalWater) continue
      const modes = base.mode === 'RETRO' ? [['SHADOW_ATLAS'], ['SHADOW_ATLAS', 'PAINTED']] : [[]]
      for (const mode of modes)
        for (const projection of [[], ['SUN_MAP'], ['ORTHOGRAPHIC']]) {
          const sample = [...mode, ...projection, 'SOFT_SUN']
          builds.push({ ...base, source: shadowSource(base.source, sample), sample })
        }
    }
    for (const sample of [['CONTACT_ONLY'], ['NORMALS'], ['ORTHOGRAPHIC', 'CONTACT_ONLY'], ['LINE_DISTANCE']])
      builds.push({ ...step, source: capsuleOcclusion, sample })
    builds.push({ ...modules.physicalOcclusion!, source: capsuleOcclusion, sample: ['NORMALS', 'CONTACT'] })
    builds.push({ ...step, source: screenFinish, sample: ['OCCLUSION', 'CAPSULES'] })
    for (const flags of choices(['ORTHOGRAPHIC', 'CONTACT']))
      builds.push({ ...modules.physicalOcclusion!, sample: ['NORMALS', 'REFLECTIVE', ...flags] })
    for (const source of [screenReflections, reflectionBlend, depthReduction(true), depthReduction(false)])
      builds.push({ ...step, source, targets: ['rgba16float'] })
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene) continue
      const samples =
        base.mode === 'RETRO'
          ? [['FILM_NORMAL'], ['FILM_NORMAL', 'PAINTED'], ['FILM_NORMAL', 'SUN_SHARE']]
          : [['SCREEN_NORMAL'], ['HDR', 'CONTACT']]
      for (const flags of samples) builds.push({ ...base, sample: [...flags, 'REFLECTIVE'] })
      const options = ['PARALLAX', 'DETAIL_MAP', 'TRIPLANAR', 'BROKEN_TILING']
      for (const mode of base.mode === 'RETRO' ? [[], ['PAINTED']] : [[]])
        for (const flags of [...options.map((feature) => [feature]), options])
          builds.push({ ...base, sample: [...mode, ...flags] })
    }
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene) continue
      const samples =
        base.mode === 'PHYSICAL'
          ? [['AREA_LIGHTS'], ['SPOT_CONES'], ['SPOT_CONES', 'LAMP_PICTURES']]
          : [['LAMP_PICTURES'], ['LAMP_PICTURES', 'PAINTED', 'VERTEX_LAMPS']]
      for (const sample of samples) builds.push({ ...base, sample })
      if (base.mode === 'PHYSICAL')
        builds.push({
          ...base,
          sample: ['SPOT_CONES', 'LAMP_PICTURES', 'DIRECT_LAMPS'],
          variants: () => [{ lights: 32 }],
        })
    }
    for (const state of [maskState, displayMask, sampleState, displaySample])
      builds.push({
        source: mirrorShader,
        geometry: () => 'mesh',
        state,
        sample: state === displaySample ? ['PICTURE', 'DISPLAY'] : state === sampleState ? ['PICTURE'] : [],
        targets: ['rgba8unorm', 'depth24plus-stencil8'],
      })
    if (api === 'webgpu') {
      for (const base of Object.values(modules)) {
        if (![family.scene, family.mesh, family.splat, family.sprite].includes(base.source)) continue
        const modes = base.mode === 'RETRO' ? [[], ['PAINTED']] : [[], ['HDR', 'CONTACT']]
        for (const mode of modes)
          builds.push({
            ...base,
            sample: [...mode, 'SCREEN_ALBEDO'],
            targets: mode.includes('HDR')
              ? ['rgba16float', 'rg16float', 'rgba16float', 'rg16float', 'rgba8unorm', 'depth24plus']
              : ['rgba8unorm', 'rg16float', 'rgba8unorm', 'depth24plus'],
          })
      }
    }
    for (const base of Object.values(modules)) {
      const { source, mode } = base
      if (source === family.scene) {
        const mask = mode === 'RETRO' ? 'VERTEX_MASK' : 'LAYER_MAP_2'
        for (const flags of [['SURFACE_LAYERS'], ['WEATHERING'], ['SURFACE_LAYERS', mask, 'WEATHERING']])
          builds.push({ ...base, sample: flags })
        if (mode === 'RETRO') builds.push({ ...base, sample: ['PAINTED', 'SURFACE_LAYERS', 'WEATHERING'] })
        else
          builds.push({
            ...base,
            sample: ['SURFACE_LAYERS', 'LAYER_MAP_0', 'LAYER_MAP_1', 'LAYER_MAP_2', 'WEATHERING', 'MATERIAL_LOBES'],
          })
      }
      if (mode !== 'PHYSICAL' || ![family.mesh, family.splat, family.scene].includes(source)) continue
      builds.push({ ...base, sample: ['MATERIAL_LOBES'] }, { ...base, sample: ['MATERIAL_LOBES', 'HDR', 'CONTACT'] })
      if (source === family.splat) builds.push({ ...base, sample: ['MATERIAL_LOBES', 'ROWS', 'SORTED'] })
      const overlay = overlays.get(source)
      if (overlay) builds.push({ ...base, source: overlay, sample: ['MATERIAL_LOBES'] })
    }
    for (const base of Object.values(modules)) {
      if (base.source !== family.scene) continue
      const modes = base.mode === 'RETRO' ? [[], ['PAINTED']] : [[], ['HDR']]
      for (const mode of modes)
        for (const flags of [[], ['ORTHOGRAPHIC'], ['IBL', 'PROBE', 'REFLECTIVE']])
          builds.push({ ...base, sample: [...mode, 'LOCAL_PROBES', ...flags] })
    }
    programs.add(builds.map(({ source }) => source))
    const lines: string[] = []
    for (const { source, targets, geometry, state, variants, sample, mode, flags } of builds)
      for (const features of sample ? [sample] : choices(flags ?? source.features))
        for (const parameters of variants?.(features) ?? [{}]) {
          const entry = pipelineEntry(source, {
            choice: { features: mode ? [mode, ...features] : features, parameters },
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
    grid?.destroy()
    if (api === 'webgpu') lines.push(...(await buildCompute(owner)))
    const names = new Set(Object.keys(modules).map((key) => key.split(' ')[0]!))
    // The weather board records the sheet hashes alongside the sheltered scene variants.
    weather(atmospherePresets.rain)
    programs.add([precipitation])
    for (const features of [[], ['RAIN'], ['SPINDRIFT']]) {
      // oxlint-disable-next-line no-await-in-loop -- the manager builds one entry at a time
      await programs.build(
        pipelineEntry(precipitation, {
          choice: { features },
          geometry: 'splat',
          targets: ['rgba8unorm', 'depth24plus'],
          state: lateState,
        }),
      )
    }
    names.add('precipitation')
    return { names: [...names], lines, gpu: gpu.name }
  } finally {
    await owner.destroy()
  }
}
