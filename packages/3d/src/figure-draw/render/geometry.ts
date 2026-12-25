import { WebGLCoordinateSystem, Mesh, type BufferGeometry, type Material, type Scene } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'

import type { StencilState3D } from '../../materials/material.ts'
import { programGeometry } from '@automataframework/core/render'
import type { Batch3D } from '../../geometry/batches.ts'

function columns(data: Float32Array | Uint32Array, stride: number) {
  return (offset: number, size: number) =>
    Array.from(
      { length: (data.length / stride) * size },
      (_, index) => data[Math.floor(index / size) * stride + offset + (index % size)]!,
    )
}

/** The reader puts one centre and three axes in a row, or one expanded triangle corner. */
export function geometryFor(
  { vertices, skin }: Batch3D['geometry'],
  splat: boolean,
  needsSkin: boolean,
  instances?: Float32Array,
) {
  const read = columns(vertices, splat ? 16 : 11)
  const surface = splat
    ? { centre: read(0, 3), axisA: read(3, 3), axisB: read(6, 3), axisC: read(9, 3), tint: read(12, 4) }
    : { position: read(0, 3), normal: read(3, 3), coordinates: read(6, 2), tint: read(8, 3) }
  if (instances) {
    const column = columns(instances, 16)
    return programGeometry('instances', {
      ...surface,
      columnX: column(0, 4),
      columnY: column(4, 4),
      columnZ: column(8, 4),
      pigment: column(12, 4),
    })
  }
  if (!needsSkin) return programGeometry(splat ? 'splat' : 'mesh', surface)
  if (!skin) {
    const count = vertices.length / (splat ? 16 : 11)
    const weights = Array.from({ length: count * 4 }, (_, slot) => Number(slot % 4 === 0))
    return programGeometry(splat ? 'skinnedSplat' : 'skinned', { ...surface, weights })
  }
  const indices = new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  return programGeometry(splat ? 'skinnedSplat' : 'skinned', {
    ...surface,
    joints: columns(indices, 8)(0, 4),
    weights: columns(skin, 8)(4, 4),
  })
}

export function clipTransform(uniforms: Float32Array, system: number) {
  const transform = uniforms.slice(0, 16)
  // Framework projection maps depth to [0, 1]. Only a GL clip volume starts at -1.
  if (system === WebGLCoordinateSystem)
    for (const row of [2, 6, 10, 14]) transform[row] = 2 * transform[row]! - transform[row + 1]!
  return transform
}

const pool = attachment<Scene, Mesh[]>()
export function nextMesh(scene: Scene, geometry: BufferGeometry, material: Material) {
  let meshes = pool.get(scene)
  if (!meshes) {
    meshes = []
    pool.set(scene, meshes)
  }
  const index = scene.children.length
  const mesh = (meshes[index] ??= new Mesh(geometry, material))
  mesh.geometry = geometry
  mesh.material = material
  mesh.frustumCulled = false
  mesh.renderOrder = index
  scene.add(mesh)
  return mesh
}

export const batchStencil = attachment<Batch3D, StencilState3D>()
export const stencilOrder = attachment<object, number>()
export function stencilMesh(mesh: Mesh, state?: StencilState3D) {
  stencilOrder.delete(mesh)
  mesh.onBeforeRender = Mesh.prototype.onBeforeRender
  if (!state) return
  stencilOrder.set(mesh, state.order ?? 0)
  // The program is shared across references. Three reads this value just before issuing the draw.
  mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
    material.stencilRef = state.reference
  }
}
