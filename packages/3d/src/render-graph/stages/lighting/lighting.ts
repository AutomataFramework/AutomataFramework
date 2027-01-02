import { shadowSource } from '../../../shadows/soft/filter.ts'
import { cacheCascades } from '../../../shadows/static/cache.ts'
import { ownerDraw } from '../../order/owners.ts'
import { addSpecularFeatures } from '../../../shaders/forward/family.ts'
import { forwardOutputs, linearForward } from '../../passes/forward.ts'
import { scene as sceneShader, mesh as meshShader, splat as splatShader } from '../../../shaders/forward/physical.ts'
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
import { shadowNodes, shadowFlags } from '../../shadows/atlas.ts'
import type { RenderNode } from '../../types.ts'

import type { PassSettings } from '../../../appearance/types.ts'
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
  fixed?: boolean
  rigid?: Float32Array | undefined
  linked?: boolean
  shadowOnly?: 'front' | 'both' | undefined
  passState?: import('@automataframework/core/render').DrawState
  passOrder?: number | undefined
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
  snapped?: boolean
  orthographic?: boolean
  deband?: boolean
  edges?: boolean
  figures?: import('../../look.ts').FigureShaders
  outline?: import('../../../appearance/types.ts').LookSettings['outline']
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

export function forwardChoice(settings: PassSettings, source: ShaderSource, shadow = false) {
  const features = ['PHYSICAL']
  if (shadow) features.push('DEPTH_ONLY')
  else {
    if (linearForward(settings)) features.push('HDR')
    else if (settings.capsuleShadows || settings.ambientOcclusion !== 'off' || settings.reflections === 'screen')
      features.push('SCREEN_NORMAL')
    if (settings.motionBlur !== 'off') features.push('SCREEN_VELOCITY')
    if (settings.reflections === 'screen' && source.features.includes('REFLECTIVE')) features.push('REFLECTIVE')
    if ((settings.contactShadows || settings.capsuleShadows) && source.features.includes('CONTACT'))
      features.push('CONTACT')
    if (settings.globalLight === 'screen' && source.features.includes('SCREEN_ALBEDO')) features.push('SCREEN_ALBEDO')
    addSpecularFeatures(features, source, settings)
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
        prior.rigid !== next.rigid ||
        prior.geometry !== next.geometry ||
        prior.shadowGeometry !== next.shadowGeometry ||
        prior.source !== next.source ||
        prior.stencil !== next.stencil ||
        prior.linked !== next.linked ||
        prior.passState !== next.passState ||
        prior.passOrder !== next.passOrder ||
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
      const { geometry, inputs, id, features, stencil, source = sceneShader } = surface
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
        if (layer === undefined || feature === 'WIND' || feature === 'INSTANCES' || feature === 'LINEAR')
          choice.features.push(feature)
      if (view.deband && layer === undefined && !choice.features.includes('HDR')) choice.features.push('DEBAND')
      if (layer === undefined) choice.features.push(...shadowFlags(settings, view.shadowViews.length))
      const shader = shadowSource(
        layer === undefined && view.fogShader ? view.fogShader(source) : source,
        choice.features,
      )
      const program = owner.programs.program(
        shader,
        choice,
        surface.shadowOnly === 'front'
          ? { cull: 'back' }
          : layer === undefined
            ? (surface.passState ?? (stencil ? { stencil } : {}))
            : {},
      )
      const mesh = pool.add(layer === undefined ? geometry : (surface.shadowGeometry ?? geometry), program.material)
      if (layer !== undefined && settings.staticSunShadow) mesh.userData.fixed = surface.fixed
      if (layer === undefined) stencilMesh(mesh, stencil, surface.passOrder)
      setOwner(mesh, id)
      const shared: Record<string, InputValue> = {
        lights: view.lights,
        film: view.film,
        ...(view.shadowViews.length && { shadows: targets.get('shadows') }),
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
      const splat = base === (view.figures?.splat ?? splatShader)
      const reduced = settings.lightFieldCoefficients === 4 && (base === (view.figures?.mesh ?? meshShader) || splat)
      const caster = layer !== undefined && splat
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
      if (layer === undefined) ownerDraw(owner, mesh, surface, bindings, shader, choice)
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

export { shadowAtlas } from '../../shadows/atlas.ts'
export function lightingNodes(owner: RenderOwner, settings: LightingSettings, view: View, tileScale: number) {
  const { targets } = owner
  const nodes: RenderNode[] = []
  const { shadowCascades, hdr, clusteredLights } = settings
  lightBlock(settings, view.lights)
  if (clusteredLights && owner.gpu.api === 'webgpu')
    nodes.push(clusters(owner, view.lights, settings.lights, view.orthographic))
  const local = Math.min(settings.localShadows, Math.floor((view.shadowViews.length - shadowCascades) / 6))
  shadowNodes(
    owner,
    nodes,
    settings,
    local,
    'shadows',
    (matrix) => surfaces(owner, settings, view, matrix),
    tileScale,
    cacheCascades(owner, view.lights),
  )
  targets.add('colour', { format: hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  const outputs = forwardOutputs(settings, settings.extra)
  for (const name of outputs)
    targets.add(name, {
      history: name === 'owner' && !!view.snapped && settings.antiAliasing === 'temporal',
      format:
        name === 'velocity' || name === 'albedo'
          ? 'rg16float'
          : name === 'normal' && (settings.contactShadows || settings.capsuleShadows)
            ? 'rgba16float'
            : 'rgba8unorm',
    })
  const { scene, update, destroy } = surfaces(owner, settings, view)
  const reads = shadowCascades || local ? ['shadows'] : []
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
