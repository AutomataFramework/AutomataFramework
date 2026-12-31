import { sheetBase } from '../../../shaders/shared/cloth.ts'
import { lightOffset } from '../../../shaders/physical/frame/layout.ts'
import { quadraticOffsets } from '../../../shaders/physical/figures/layout.ts'
import { figureOffset } from '../../../shaders/shared/layout.ts'
import { meshPool, stencilMesh } from '../../../figure-draw/render/geometry.ts'
import { Scene, type BufferGeometry } from 'three/webgpu'
import { float, int, screenCoordinate, storage, vec4 } from 'three/tsl'
import {
  setInputs,
  setOwner,
  type InputValue,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import { lightClusters } from '../../../shaders/physical/compute/clusters.ts'
import { physicalScene } from '../../../shaders/physical/forward/scene.ts'
import type { RenderNode, ScenePass } from '../../types.ts'

import type { PassSettings } from '../../../appearance/types.ts'
import { physicalMesh } from '../../../shaders/physical/figures/figure.ts'
import { physicalSplat } from '../../../shaders/physical/figures/splat.ts'
type LightingSettings = PassSettings & { extra: boolean }

function lightBlock(settings: PassSettings, lights: Float32Array) {
  const { shadowCascades, shadowReach, shadowSize, skyCubeSize, shadowTaps } = settings
  lights.fill(0, lightOffset.cascadeRadius, lightOffset.cascadeCount)
  lights[lightOffset.skyMaxLevel] = Math.log2(skyCubeSize)
  for (let i = 0; i < shadowCascades; i++) lights[lightOffset.cascadeRadius + i] = shadowReach * 2 ** i
  lights.set([shadowCascades, shadowSize, Math.sqrt(shadowTaps)], lightOffset.cascadeCount)
}
function probeRows(draw: Float32Array, reduced: Float32Array) {
  reduced.set(draw)
  for (const offset of quadraticOffsets) reduced.fill(0, offset, offset + 3)
  return reduced
}

type Surface = {
  shadowOnly?: 'front' | 'both' | undefined
  castsShadow?: boolean
  stencil?: import('../../../materials/material.ts').StencilState | undefined
  geometry: BufferGeometry
  shadowGeometry?: BufferGeometry
  id: number
  inputs: Record<string, InputValue>
  features?: string[]
  source?: ShaderSource
}
export type View = {
  fogShader?: (source: ShaderSource) => ShaderSource
  scattering?: { mesh: import('three/webgpu').QuadMesh } | undefined
  film: Float32Array
  lights: Float32Array<ArrayBuffer>
  surfaces: readonly Surface[]
  dynamic?: boolean
  orthographic?: boolean
  deband?: boolean
  edges?: boolean
  clear?: [number, number, number, number]
  transparent?: Scene
  late?: Scene
  casters?: (index: number, layer: number) => boolean
  /** Cascade matrices, then six face matrices per light. */
  shadowViews: readonly Float32Array[]
}

export function clusters(owner: RenderOwner, lights: View['lights'], limit: number, orthographic = false): RenderNode {
  const width = 128
  const words = 4096 * Math.ceil(limit / 32)
  const records = owner.buffer('lamps', 'storage', lights, 4)
  const grid = owner.buffer('grid', 'storage', new Uint32Array(words))
  owner.targets.add('grid', { format: 'rgba8unorm', size: { width, height: words / width } })
  return {
    name: 'light-clusters',
    reads: [],
    writes: ['grid'],
    compute: 'optional',
    build({ compute }) {
      compute(lightClusters(records.attribute, grid.attribute, limit, orthographic))
      // The shared forward shader reads the same four bytes on both devices.
      const cells = storage(grid.attribute, 'uint').toReadOnly()
      const word = cells.element(int(screenCoordinate.y).mul(width).add(int(screenCoordinate.x)))
      const byte = (shift: number) => float(word.shiftRight(shift).bitAnd(255)).div(255)
      return { grid: vec4(byte(0), byte(8), byte(16), byte(24)) }
    },
    update() {
      records.write(lights)
    },
    destroy() {
      records.destroy()
      grid.destroy()
    },
  }
}

// The MRT shader writes linear colour alongside normals and velocity, even on an eight-bit target.
export function linearForward(settings: PassSettings) {
  const { hdr, contactShadows, antiAliasing, ambientOcclusion } = settings
  return hdr || contactShadows > 0 || antiAliasing === 'temporal' || ambientOcclusion !== 'off'
}

export function forwardChoice(settings: PassSettings, source: ShaderSource, shadow = false) {
  const features: string[] = []
  if (shadow) features.push('DEPTH_ONLY')
  else {
    if (linearForward(settings)) features.push('HDR')
    if (settings.contactShadows && source.features.includes('CONTACT')) features.push('CONTACT')
    if (settings.specularOcclusion && settings.ambientOcclusion !== 'off' && source.features.includes('OCCLUSION'))
      features.push('OCCLUSION')
  }
  return { features, parameters: { lights: settings.lights } }
}
function surfaces(owner: RenderOwner, settings: LightingSettings, view: View, layer?: number) {
  const { targets } = owner
  const scene = new Scene()
  const pool = meshPool(scene)
  const prepared: (Surface | undefined)[] = []
  const refresh: (() => void)[] = []
  function visible(index: number) {
    if (layer === undefined && view.surfaces[index]?.shadowOnly) return
    if (layer !== undefined && view.surfaces[index]?.castsShadow === false) return
    if (layer !== undefined && view.casters && !view.casters(index, layer)) return
    return view.surfaces[index]
  }
  function unchanged() {
    if (prepared.length !== view.surfaces.length) return false
    for (let index = 0; index < prepared.length; index++) {
      const prior = prepared[index]
      const next = visible(index)
      if (prior === next) continue
      if (
        !prior ||
        !next ||
        prior.shadowOnly !== next.shadowOnly ||
        prior.geometry !== next.geometry ||
        prior.shadowGeometry !== next.shadowGeometry ||
        prior.source !== next.source ||
        prior.stencil !== next.stencil ||
        prior.features?.length !== next.features?.length ||
        prior.features?.some((feature, slot) => feature !== next.features?.[slot])
      )
        return false
    }
    return true
  }
  function fill() {
    pool.begin()
    if (layer === undefined && view.scattering && !view.orthographic) scene.add(view.scattering.mesh)
    refresh.length = 0
    prepared.length = view.surfaces.length
    for (let index = 0; index < prepared.length; index++) {
      const surface = visible(index)
      prepared[index] = surface
      if (!surface) continue
      const { geometry, inputs, id, features, stencil, source = physicalScene } = surface
      const choice = forwardChoice(settings, source, layer !== undefined)
      if (
        layer === undefined &&
        settings.clouds !== 'off' &&
        !features?.includes('UNLIT') &&
        source.features.includes('CLOUD_SHADOW')
      )
        choice.features.push('CLOUD_SHADOW')
      if (view.orthographic && source.features.includes('ORTHOGRAPHIC')) choice.features.push('ORTHOGRAPHIC')
      for (const feature of features ?? [])
        if (layer === undefined || feature === 'INSTANCES' || feature === 'LINEAR') choice.features.push(feature)
      if (view.deband && layer === undefined && !choice.features.includes('HDR')) choice.features.push('DEBAND')
      const program = owner.programs.program(
        layer === undefined && view.fogShader ? view.fogShader(source) : source,
        choice,
        surface.shadowOnly === 'front' ? { cull: 'back' } : layer === undefined && stencil ? { stencil } : {},
      )
      const mesh = pool.add(layer === undefined ? geometry : (surface.shadowGeometry ?? geometry), program.material)
      if (layer === undefined) stencilMesh(mesh, stencil)
      setOwner(mesh, id)
      const shared: Record<string, InputValue> = {
        lights: view.lights,
        film: view.film,
        shadows: targets.get('shadows'),
      }
      if (layer !== undefined) shared.lightView = view.shadowViews[layer]!
      else if (settings.clusteredLights && owner.gpu.api === 'webgpu') shared.grid = targets.get('grid')
      const bindings: Record<string, InputValue> = {}
      const names: string[] = []
      for (const { name } of program.inputs) {
        if (!(name in shared)) names.push(name)
        bindings[name] = shared[name] ?? inputs[name]!
      }
      const base = sheetBase(source)
      const reduced = settings.lightFieldCoefficients === 4 && (base === physicalMesh || base === physicalSplat)
      const caster = layer !== undefined && base === physicalSplat
      const scratch =
        (reduced || caster) && inputs.draw instanceof Float32Array ? new Float32Array(inputs.draw.length) : undefined
      const occlusion = choice.features.includes('OCCLUSION')
      refresh.push(() => {
        if (view.fogShader) {
          if (bindings.shadows) bindings.shadows = targets.get('shadows')
          if (shared.grid) bindings.grid = targets.get('grid')
        }
        const current = view.surfaces[index]!
        if (current !== prepared[index]) {
          prepared[index] = current
          setOwner(mesh, current.id)
          for (const name of names) bindings[name] = current.inputs[name]!
        }
        if (scratch) {
          const draw = current.inputs.draw as Float32Array
          if (reduced) probeRows(draw, scratch)
          else scratch.set(draw)
          if (caster) scratch[figureOffset.pixelWidth] = scratch[figureOffset.pixelHeight] = 1.7 / settings.shadowSize
          bindings.draw = scratch
        }
        if (occlusion) bindings.previousAO = targets.previous('ambient') ?? current.inputs.previousAO!
      })
      setInputs(mesh, bindings)
    }
    pool.finish()
  }
  fill()
  return {
    scene,
    destroy: pool.destroy,
    update() {
      if (view.dynamic && !unchanged()) fill()
      for (const apply of refresh) apply()
    },
  }
}

/** Keep full resolution when the stack of cascades and local-light tiles exceeds one column. */
export function shadowAtlas(width: number, layers: number, limit: number) {
  const rows = Math.max(1, Math.floor(limit / width))
  const columns = Math.max(1, Math.ceil(layers / rows))
  return { columns, size: { width: width * columns, height: width * Math.max(1, Math.ceil(layers / columns)) } }
}
export function lightingNodes(owner: RenderOwner, settings: LightingSettings, view: View, tileScale: number) {
  const { targets } = owner
  const nodes: RenderNode[] = []
  const { shadowCascades, hdr, clusteredLights } = settings
  const width = settings.shadowSize * tileScale
  lightBlock(settings, view.lights)
  if (clusteredLights && owner.gpu.api === 'webgpu')
    nodes.push(clusters(owner, view.lights, settings.lights, view.orthographic))
  const local = Math.min(settings.localShadows, Math.floor((view.shadowViews.length - shadowCascades) / 6))
  const layers = shadowCascades + Math.ceil(local / 4)
  const { columns, size } = shadowAtlas(width, layers, owner.gpu.limits.maxTextureSize)
  targets.add('shadows', { format: 'depth24plus', size })
  for (let layer = 0; layer < layers; layer++) {
    const cascade = layer < shadowCascades
    const name = cascade ? 'shadow-cascade-' + (layer + 1) : 'shadow-local-' + (layer - shadowCascades + 1)
    const previous = nodes.at(-1)
    const first = (layer - shadowCascades) * 4
    const views = cascade ? 1 : 6 * Math.min(4, local - first)
    const tile = cascade ? width : width / 8
    const tiles: ReturnType<typeof surfaces>[] = []
    const passes = Array.from({ length: views }, (_, index): ScenePass => {
      const matrix = cascade ? layer : shadowCascades + first * 6 + index
      const tileScene = surfaces(owner, settings, view, matrix)
      tiles.push(tileScene)
      return {
        name,
        draws: 'shadow-casters',
        scene: tileScene.scene,
        colour: null,
        depth: 'shadows',
        viewport: [
          (layer % columns) * width + (index % 6) * tile,
          Math.floor(layer / columns) * width + Math.floor(index / 6) * tile,
          tile,
          tile,
        ],
        ...(layer === 0 && index === 0 && { clear: [0, 0, 0, 0] }),
      }
    })
    nodes.push({
      name,
      reads: [],
      writes: ['shadows'],
      update: () => {
        for (const surface of tiles) surface.update()
      },
      destroy() {
        for (const surface of tiles) surface.destroy()
      },
      after: previous ? [previous.name] : [],
      build: (context) => passes.map((pass) => context.scene(pass)).at(-1)!,
    })
  }
  targets.add('colour', { format: hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  const outputs = ['owner']
  if (hdr || settings.extra) outputs.unshift('velocity', 'normal')
  for (const name of outputs)
    targets.add(name, {
      format:
        name === 'velocity' ? 'rg16float' : name === 'normal' && settings.contactShadows ? 'rgba16float' : 'rgba8unorm',
    })
  const { scene, update, destroy } = surfaces(owner, settings, view)
  const reads = layers ? ['shadows'] : []
  if (clusteredLights && owner.gpu.api === 'webgpu') reads.push('grid')
  nodes.push({
    name: 'forward',
    reads,
    writes: ['colour', 'depth', ...outputs],
    update,
    destroy,
    build(context) {
      const result = context.scene({
        name: 'forward',
        scene,
        draws: 'solid',
        outputs,
        clear: view.clear ?? [0, 0, 0, 0],
      })
      if (view.transparent && !settings.refraction)
        context.scene({ name: 'clear', scene: view.transparent, draws: 'clear' })
      return result
    },
  })
  return nodes
}
