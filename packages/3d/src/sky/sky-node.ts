import { NodeMaterial, QuadMesh, RepeatWrapping, type StorageTexture, type TextureNode } from 'three/webgpu'
import { Fn, screenUV, storageTexture, vec2 } from 'three/tsl'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import type { RenderNode } from '../render-graph/types.ts'
import { skyView, transmittance } from '../shaders/modern/sky/scattering.ts'
import { backdrop } from '../shaders/modern/sky/backdrop.ts'
import { dispatch } from '../shaders/modern/sky/dispatch.ts'
import { faces, sampleView, viewDirection } from '../shaders/modern/sky/projection.ts'
import { skyTables, type SkyInput } from './tables.ts'
import { fillCube } from './cube.ts'

export function scatteringSky(cube: GpuTexture, hdr: boolean, extra: boolean, input: () => SkyInput) {
  const material = Object.assign(new NodeMaterial(), backdrop(cube.texture, hdr, extra), {
    depthWrite: false,
    name: 'sky-backdrop',
  })
  const mesh = new QuadMesh(material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { cube, input, mesh, material }
}

export type SkyView = { scattering?: ReturnType<typeof scatteringSky> | undefined }
export function skyNodes(owner: RenderOwner, sky: ReturnType<typeof scatteringSky>): RenderNode[] {
  const { cube, input } = sky
  const size = cube.description.width
  const { air, changed } = skyTables()
  const compute = owner.gpu.api === 'webgpu'
  const { targets } = owner
  const packed = { width: size * 3, height: size * 2 }
  const table = (name: string, width: number, height: number) => {
    targets.add(name, { format: 'rgba16float', size: { width, height }, filter: 'linear', storage: compute })
  }
  table('transmittance', 256, 64)
  if (compute) table('sky-view', 192, 108)
  targets.add('sky-faces', { format: 'rgba8unorm', size: packed, storage: compute })
  const steps: ReturnType<typeof dispatch>[] = []
  const outputs = new Map<string, ReturnType<typeof storageTexture>>()
  function output(name: string) {
    const node = storageTexture(targets.get(name).texture as StorageTexture)
    outputs.set(name, node)
    return node
  }
  let dirty = false
  const group: RenderNode = {
    name: 'atmosphere',
    reads: [],
    writes: compute ? [] : ['transmittance', 'sky-faces'],
    ...(compute && { compute: 'optional' }),
    when: () => (dirty = changed(input())),
    build(context) {
      const transmission = context.read('transmittance') as TextureNode
      if (compute) {
        const view = context.read('sky-view') as TextureNode
        steps.push(
          dispatch(output('transmittance'), (uv) => transmittance(air, uv)),
          dispatch(output('sky-view'), (uv) => skyView(air, viewDirection(uv), transmission)),
          dispatch(output('sky-faces'), (uv) => faces(uv, (ray) => sampleView(view, ray))),
        )
        for (const step of steps) context.compute(step)
        return {}
      }
      // WebGL draws the view in face order, folding projection into the second pass.
      return {
        transmittance: Fn(() => transmittance(air, screenUV))(),
        'sky-faces': Fn(() =>
          faces(vec2(screenUV.x, screenUV.y.oneMinus()), (ray) => skyView(air, ray, transmission)),
        )(),
      }
    },
    update() {
      for (const [name, node] of outputs) {
        node.value = targets.get(name).texture
        if (name === 'sky-view') node.value.wrapS = RepeatWrapping
      }
    },
    destroy() {
      for (const step of steps) step.dispose()
      sky.material.dispose()
    },
  }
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
