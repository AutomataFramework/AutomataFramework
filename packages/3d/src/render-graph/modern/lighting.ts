import { Mesh, Scene, type BufferGeometry } from 'three/webgpu'
import { float, int, screenCoordinate, storage, vec4 } from 'three/tsl'
import {
  setInputs,
  setOwner,
  type InputValue,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import { lightClusters } from '../../shaders/modern/compute/clusters.ts'
import { modernScene } from '../../shaders/modern/forward/scene.ts'
import type { RenderNode3D, ScenePass3D } from '../types.ts'

export type LightingSettings = {
  lights: number
  clusteredLights: boolean
  shadowCascades: number
  localShadows: number
  shadowSize: number
  hdr: boolean
  specularOcclusion: boolean
}

type Surface = {
  geometry: BufferGeometry
  id: number
  inputs: Record<string, InputValue>
  source?: ShaderSource
}
export type View = {
  film: Float32Array
  lights: Float32Array<ArrayBuffer>
  surfaces: readonly Surface[]
  /** Cascade matrices, then six face matrices per light. */
  shadowViews: readonly Float32Array[]
}

export function clusters(owner: RenderOwner, lights: View['lights'], limit: number): RenderNode3D {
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
      compute(lightClusters(records.attribute, grid.attribute, limit))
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

function surfaces(owner: RenderOwner, settings: LightingSettings & { extra: boolean }, view: View, layer?: number) {
  const { targets } = owner
  const { lights, hdr, specularOcclusion } = settings
  const features: string[] = []
  if (layer !== undefined) features.push('DEPTH_ONLY')
  else if (hdr || settings.extra) features.push('HDR')
  const scene = new Scene()
  const refresh: (() => void)[] = []
  for (const { geometry, inputs, id, source = modernScene } of view.surfaces) {
    const occlusion = layer === undefined && specularOcclusion && source.features.includes('OCCLUSION')
    const program = owner.programs.program(source, {
      features: occlusion ? [...features, 'OCCLUSION'] : features,
      parameters: { lights },
    })
    const mesh = new Mesh(geometry, program.material)
    mesh.frustumCulled = false
    setOwner(mesh, id)
    const values: Record<string, InputValue> = { ...inputs, lights: view.lights, film: view.film }
    if (layer !== undefined) values.lightView = view.shadowViews[layer]!
    else {
      values.shadows = targets.get('shadows')
      if (settings.clusteredLights && owner.gpu.api === 'webgpu') values.grid = targets.get('grid')
    }
    const bindings = Object.fromEntries(program.inputs.map(({ name }) => [name, values[name]!]))
    if (occlusion)
      refresh.push(() => {
        bindings.previousAO = targets.previous('occlusion') ?? inputs.previousAO!
      })
    setInputs(mesh, bindings)
    scene.add(mesh)
  }
  return {
    scene,
    update() {
      for (const apply of refresh) apply()
    },
  }
}

export function lightingNodes(owner: RenderOwner, settings: LightingSettings & { extra: boolean }, view: View) {
  const { targets } = owner
  const nodes: RenderNode3D[] = []
  const { shadowSize: width, shadowCascades, hdr, clusteredLights } = settings
  if (clusteredLights && owner.gpu.api === 'webgpu') nodes.push(clusters(owner, view.lights, settings.lights))
  const local = Math.min(settings.localShadows, Math.floor((view.shadowViews.length - shadowCascades) / 6))
  const layers = shadowCascades + Math.ceil(local / 4)
  const size = { width, height: width * Math.max(1, layers) }
  targets.add('shadow-colour', { format: 'rgba8unorm', size })
  targets.add('shadows', { format: 'depth24plus', size })
  for (let layer = 0; layer < layers; layer++) {
    const cascade = layer < shadowCascades
    const name = cascade ? 'shadow-cascade-' + (layer + 1) : 'shadow-local-' + (layer - shadowCascades + 1)
    const previous = nodes.at(-1)
    const first = (layer - shadowCascades) * 4
    const views = cascade ? 1 : 6 * Math.min(4, local - first)
    const tile = cascade ? width : width / 8
    const passes = Array.from({ length: views }, (_, index): ScenePass3D => {
      const matrix = cascade ? layer : shadowCascades + first * 6 + index
      const { scene } = surfaces(owner, settings, view, matrix)
      return {
        name,
        draws: 'shadow-casters',
        scene,
        colour: 'shadow-colour',
        depth: 'shadows',
        viewport: [(index % 6) * tile, layer * width + Math.floor(index / 6) * tile, tile, tile],
        ...(layer === 0 && index === 0 && { clear: [0, 0, 0, 0] }),
      }
    })
    nodes.push({
      name,
      reads: [],
      writes: ['shadow-colour', 'shadows'],
      after: previous ? [previous.name] : [],
      build: (context) => passes.map((pass) => context.scene(pass)).at(-1)!,
    })
  }
  targets.add('colour', { format: hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  const outputs = ['owner']
  if (hdr || settings.extra) outputs.unshift('velocity', 'normal')
  for (const name of outputs) targets.add(name, { format: name === 'velocity' ? 'rg16float' : 'rgba8unorm' })
  const { scene, update } = surfaces(owner, settings, view)
  const reads = clusteredLights && owner.gpu.api === 'webgpu' ? ['shadows', 'grid'] : ['shadows']
  nodes.push({
    name: 'forward',
    reads,
    writes: ['colour', 'depth', ...outputs],
    update,
    build: (context) => context.scene({ name: 'forward', scene, draws: 'solid', outputs, clear: [0, 0, 0, 0] }),
  })
  return nodes
}
