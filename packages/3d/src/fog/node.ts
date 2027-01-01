import { computeEnabled, skyRebuilt } from '../render-graph/building.ts'
import type { QualityLevel, Vector3D } from '@automataframework/core'
import { attachment } from '../geometry/attachment.ts'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { Vector3, Vector4, type TextureNode, type ComputeNode } from 'three/webgpu'
import type { Atmosphere, PassSettings } from '../appearance/types.ts'
import type { RenderNode } from '../render-graph/types.ts'
import type { View } from '../render-graph/stages/lighting/lighting.ts'
import { filmOffset } from '../shaders/shared/layout.ts'
import { probeRows } from '../uniform-layout/probes.ts'
import { fogSample } from '../shaders/fog/sample.ts'
import { fogGrid } from './grid.ts'
import { inject } from './inject.ts'
import { blend, integrate } from './integrate.ts'

export function programFog(volume?: import('three/webgpu').Texture, distanceOnly = false) {
  const { apply, parameters, picture, falloff } = fogSample(volume, distanceOnly)
  const variants = attachment<ShaderSource, ShaderSource>()
  function shader(source: ShaderSource): ShaderSource {
    const held = variants.get(source)
    if (held) return held
    const variant: ShaderSource = {
      ...source,
      get inputs() {
        return source.inputs
      },
      name: source.name + (picture ? ' froxel' : distanceOnly ? ' distance fog' : ' height fog'),
      build(context) {
        const scoped = { ...context, fog: apply }
        return source.build(scoped)
      },
    }
    variants.set(source, variant)
    return variant
  }
  return { shader, parameters, picture, falloff }
}
const fogCache = () => attachment<RenderOwner['programs'], ReturnType<typeof programFog>>()
const volumeBindings = fogCache()
const heightBindings = fogCache()
const distanceBindings = fogCache()
export type FogView = Pick<View, 'lights' | 'film' | 'orthographic' | 'fogShader'> & {
  retro?: boolean
  samples?: { rows: Float32Array<ArrayBuffer>; update(eye: Vector3D): void } | undefined
  tier?: QualityLevel
  fog?: () => Partial<Atmosphere['fog']> | undefined
  probe?: (eye: Vector3D, rows: Float32Array) => void
}

export function prepareFog(owner: RenderOwner, settings: PassSettings, view: FogView) {
  const distanceOnly = settings.fogModel === 'distance'
  const volume = !distanceOnly && settings.volumetricFog === 'froxel'
  if (!volume && (view.retro ? distanceOnly : !distanceOnly)) {
    delete view.fogShader
    return
  }
  const grid =
    volume && owner.gpu.api === 'webgpu' ? fogGrid(owner, view.tier ?? 'medium', !!view.orthographic) : undefined
  const bindings = grid ? volumeBindings : distanceOnly ? distanceBindings : heightBindings
  const binding = bindings.get(owner.programs) ?? programFog(grid?.integrated, distanceOnly)
  bindings.set(owner.programs, binding)
  view.fogShader = binding.shader
  return { grid, binding }
}

export function atmosphere(
  owner: RenderOwner,
  settings: PassSettings,
  view: FogView,
  nodes: RenderNode[],
  prepared: ReturnType<typeof prepareFog>,
  lighting: Parameters<typeof inject>[3],
  sky?: RenderNode[],
) {
  if (!prepared) {
    if (sky) nodes.unshift(...sky)
    return
  }
  const { grid, binding } = prepared
  if (!grid) {
    const forward = nodes.find((node) => node.name === 'forward')!
    const update = forward.update
    forward.update = (frame) => {
      update?.(frame)
      const fog = view.fog?.()
      binding.parameters.value.x = fog?.height ?? 0
      if (binding.falloff) binding.falloff.value = fog?.falloff ?? 0
    }
    if (sky) nodes.unshift(...sky)
    return
  }
  const { medium, light, ambient, history, lens, previous } = grid
  const records = owner.buffer('fog lamps', 'storage', view.lights, 4)
  const steps: ComputeNode[] = []
  const probe = new Float32Array(128)
  const { samples } = view
  const probes = samples && owner.buffer('fog probes', 'storage', samples.rows, 4)
  const next = new Vector4()
  const direction = new Vector3()
  const last = new Vector3()
  const tables = sky?.[0]
  let rebuild = false
  const shadows = settings.shadowCascades > 0 ? (view.retro ? 'shadow' : 'shadows') : undefined
  const inputs = new Map<string, TextureNode>()
  const clusters = !view.retro && settings.clusteredLights
  const group: RenderNode = {
    name: 'atmosphere',
    compute: 'optional',
    before: ['forward'],
    reads: [...(shadows ? [shadows] : []), ...(clusters ? ['grid'] : [])],
    writes: [],
    build(context) {
      tables?.build({
        ...context,
        compute(step) {
          computeEnabled.set(step, () => rebuild)
          context.compute(step)
        },
      })
      function read(name: string) {
        const node = context.read(name) as TextureNode
        inputs.set(name, node)
        return node
      }
      steps.push(
        inject(
          grid,
          records.attribute,
          settings.lights,
          lighting,
          probes?.attribute,
          shadows ? read(shadows) : undefined,
          clusters ? read('grid') : undefined,
          settings.sunShadow,
        ),
        blend(grid),
        integrate(grid),
      )
      for (const step of steps) context.compute(step)
      return {}
    },
    update(frame) {
      rebuild = tables?.when?.(frame) ?? false
      if (rebuild) tables?.update?.(frame)
      for (const [name, node] of inputs) node.value = owner.targets.get(name).texture
      records.write(view.lights)
      const fog = view.fog?.()
      const {
        height = 0,
        falloff = 0,
        density = 0,
        colour = [0, 0, 0],
        reach = 160,
        forward = 0,
        scatter = 0,
      } = fog ?? {}
      previous.projection.value.copy(lens.projection.value)
      previous.eye.value.copy(lens.eye.value)
      lens.projection.value.fromArray(view.film, filmOffset.projection)
      lens.eye.value.fromArray(view.film, filmOffset.eye)
      const matrix = lens.projection.value.elements
      const row = view.orthographic ? 2 : 3
      direction.set(matrix[row]!, matrix[row + 4]!, matrix[row + 8]!).normalize()
      const stable =
        view.film[filmOffset.hasPreviousFrame] !== 0 &&
        direction.dot(last) > 0.94 &&
        previous.eye.value.distanceTo(lens.eye.value) < reach * 0.1 &&
        medium.value.equals(next.set(density, falloff, height, reach)) &&
        light.value.equals(next.set(...colour, scatter)) &&
        grid.forward.value === forward
      history.value = stable ? 0.9 : 0
      last.copy(direction)
      medium.value.set(density, falloff, height, reach)
      light.value.set(...colour, scatter)
      grid.forward.value = forward
      grid.frame.value++
      if (samples && probes) {
        samples.update(lens.eye.value)
        probes.write(samples.rows)
      } else if (view.probe) {
        view.probe(lens.eye.value, probe)
        ambient.value.fromArray(probe, probeRows.constant.x).multiplyScalar(0.282095)
      } else ambient.value.setScalar(4 * 0.282095)
      binding.parameters.value.set(height, reach, grid.depth)
      binding.picture!.value = grid.integrated
    },
    destroy() {
      tables?.destroy?.()
      for (const step of steps) step.dispose()
      probes?.destroy()
      records.destroy()
      grid.destroy()
    },
  }
  skyRebuilt.set(group, () => rebuild)
  nodes.splice(nodes.length - 1, 0, group, ...(sky?.slice(1) ?? []))
}
