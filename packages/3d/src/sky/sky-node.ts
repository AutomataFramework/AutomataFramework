import { NodeMaterial, QuadMesh } from 'three/webgpu'
import { Fn, screenUV, vec2 } from 'three/tsl'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import type { RenderNode } from '../render-graph/types.ts'
import { skyView, transmittance } from '../shaders/modern/sky/scattering.ts'
import { backdrop } from '../shaders/modern/sky/backdrop.ts'
import { dispatch } from '../shaders/modern/sky/dispatch.ts'
import { faces, sampleView, viewDirection } from '../shaders/modern/sky/projection.ts'
import { skyTables, type SkyInput } from './tables.ts'
import { fillCube } from './cube.ts'

export function scatteringSky(cube: GpuTexture, hdr: boolean, input: () => SkyInput) {
  const material = Object.assign(new NodeMaterial(), backdrop(cube.texture, hdr), {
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
    return targets.get(name).texture
  }
  const transmission = table('transmittance', 256, 64)
  const view = compute ? table('sky-view', 192, 108) : undefined
  targets.add('sky-faces', { format: 'rgba8unorm', size: packed, storage: compute })
  const atlas = targets.get('sky-faces').texture
  let dirty = false
  const group: RenderNode = {
    name: 'atmosphere',
    reads: [],
    writes: compute ? [] : ['transmittance', 'sky-faces'],
    ...(compute && { compute: 'optional' }),
    when: () => (dirty = changed(input())),
    build(context) {
      if (view) {
        context.compute(dispatch(transmission, (uv) => transmittance(air, uv)))
        context.compute(dispatch(view, (uv) => skyView(air, viewDirection(uv), transmission)))
        context.compute(dispatch(atlas, (uv) => faces(uv, (ray) => sampleView(view, ray))))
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
    destroy() {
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
      update: () => fillCube(owner, atlas, cube.texture, size),
    },
  ]
}
