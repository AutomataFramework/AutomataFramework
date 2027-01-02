import { computeEnabled } from '../render-graph/building.ts'
import { RepeatWrapping, type Node, type StorageTexture, type TextureNode } from 'three/webgpu'
import { Fn, screenUV, storageTexture, vec2 } from 'three/tsl'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import type { RenderNode, FrameView3D } from '../render-graph/types.ts'
import { skyView, transmittance } from '../shaders/sky/scattering.ts'
import { skyMesh } from '../render-graph/passes/backdrop.ts'
import { backdrop } from '../shaders/sky/backdrop.ts'
import { dispatch } from '../shaders/sky/dispatch.ts'
import { faces, sampleView, viewDirection } from '../shaders/sky/projection.ts'
import { skyTables, type SkyInput } from './tables.ts'
import { fillCube } from './cube.ts'

type Clouds = {
  update(frame: FrameView3D, input: SkyInput): boolean
  shade(ray: Node<'vec3'>, sky: Node<'vec4'>): Node<'vec4'>
  step: ReturnType<typeof dispatch> | undefined
  project(cube: GpuTexture, output: ReturnType<typeof storageTexture>): ReturnType<typeof dispatch>
  gradient(x: number, y: number, z: number): number
  destroy(): void
}
export function scatteringSky(
  cube: GpuTexture,
  hdr: boolean,
  outputs: string[],
  input: () => SkyInput,
  clouds?: Clouds,
  gradient?: (target: GpuTexture, sample?: Clouds['gradient']) => void,
) {
  return { cube, input, ...skyMesh(backdrop(cube.texture, hdr, outputs)), clouds, gradient }
}

export type SkyView = { scattering?: ReturnType<typeof scatteringSky> | undefined }
export function skyNodes(owner: RenderOwner, sky: ReturnType<typeof scatteringSky>): RenderNode[] {
  const { cube, input, clouds, gradient } = sky
  const cpu = gradient && !clouds?.step
  const base =
    gradient && clouds?.step ? owner.texture('sky-gradient', { ...cube.description, mipLevels: 1 }) : undefined
  const size = cube.description.width
  const { air, changed } = skyTables()
  const compute = owner.gpu.api === 'webgpu'
  const { targets } = owner
  const packed = { width: size * 3, height: size * 2 }
  const table = (name: string, width: number, height: number) => {
    targets.add(name, { format: 'rgba16float', size: { width, height }, filter: 'linear', storage: compute })
  }
  if (!gradient) {
    table('transmittance', 256, 64)
    if (compute) table('sky-view', 192, 108)
  }
  if (!cpu) targets.add('sky-faces', { format: 'rgba8unorm', size: packed, storage: compute })
  const steps: ReturnType<typeof dispatch>[] = []
  const outputs = new Map<string, ReturnType<typeof storageTexture>>()
  function output(name: string) {
    const node = storageTexture(targets.get(name).texture as StorageTexture)
    outputs.set(name, node)
    return node
  }
  let skyDirty = false,
    dirty = false
  const group: RenderNode = {
    name: 'atmosphere',
    reads: [],
    writes: compute || cpu ? [] : ['transmittance', 'sky-faces'],
    ...(compute && !cpu && { compute: 'optional' }),
    when(frame) {
      const values = input()
      skyDirty = changed(values)
      const cloudDirty = !!clouds?.update(frame, values)
      return (dirty = skyDirty || cloudDirty)
    },
    build(context) {
      if (cpu) return {}
      const colour = (ray: Node<'vec3'>, light: Node<'vec4'>) => (clouds ? clouds.shade(ray, light) : light)
      if (base && clouds?.step) {
        steps.push(clouds.step, clouds.project(base, output('sky-faces')))
        for (const step of steps) context.compute(step)
        return {}
      }
      const transmission = context.read('transmittance') as TextureNode
      if (compute) {
        const view = context.read('sky-view') as TextureNode
        steps.push(
          dispatch(output('transmittance'), (uv) => transmittance(air, uv)),
          dispatch(output('sky-view'), (uv) => skyView(air, viewDirection(uv), transmission)),
        )
        for (const step of steps) computeEnabled.set(step, () => skyDirty)
        steps.push(
          ...(clouds?.step ? [clouds.step] : []),
          dispatch(output('sky-faces'), (uv) => faces(uv, (ray) => colour(ray, sampleView(view, ray)))),
        )
        for (const step of steps) context.compute(step)
        return {}
      }
      // WebGL draws the view in face order, folding projection into the second pass.
      return {
        transmittance: Fn(() => transmittance(air, screenUV))(),
        'sky-faces': Fn(() =>
          faces(vec2(screenUV.x, screenUV.y.oneMinus()), (ray) => colour(ray, skyView(air, ray, transmission))),
        )(),
      }
    },
    update() {
      gradient?.(base ?? cube, cpu ? clouds?.gradient : undefined)
      for (const [name, node] of outputs) {
        node.value = targets.get(name).texture
        if (name === 'sky-view') node.value.wrapS = RepeatWrapping
      }
    },
    destroy() {
      for (const step of steps) step.dispose()
      base?.destroy()
      clouds?.destroy()
      sky.material.dispose()
    },
  }
  if (cpu) return [{ ...group, before: ['forward'] }]
  return [
    group,
    {
      name: 'sky-cube',
      after: [group.name],
      before: ['forward'],
      reads: [],
      writes: [],
      when: () => dirty,
      build: () => ({}),
      update: () => fillCube(owner, targets.get('sky-faces').texture, cube.texture, size),
    },
  ]
}
