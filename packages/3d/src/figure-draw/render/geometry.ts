import { bindCoverage } from '../parts/coverage.ts'
import { bindRegions } from '../regions.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import { WebGLCoordinateSystem, Mesh, type Scene, type Material, type BufferGeometry } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'

import type { StencilState } from '../../materials/material.ts'
import { programGeometry } from '@automataframework/core/render'
import type { Batch } from '../../geometry/batches.ts'

function columns(data: Float32Array | Uint32Array, stride: number) {
  return (offset: number, size: number) =>
    Array.from(
      { length: (data.length / stride) * size },
      (_, index) => data[Math.floor(index / size) * stride + offset + (index % size)]!,
    )
}

export const instanceGeometry = attachment<Float32Array, BufferGeometry>()
export const heldGeometry = attachment<Float32Array, BufferGeometry>()
export function geometryFor(source: Batch['geometry'], splat: boolean, needsSkin: boolean, instances?: Float32Array) {
  const geometry = buildGeometry(source, splat, needsSkin, instances)
  const visible = bindCoverage(geometry, source)
  bindRegions(geometry, source, splat, visible)
  if (!splat && !source.skin) heldGeometry.set(source.vertices, geometry)
  return geometry
}
/** The reader puts one centre and three axes in a row, or one expanded triangle corner. */
export function buildGeometry(
  { vertices, skin }: Batch['geometry'],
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
  const transform = uniforms.slice(0, figureOffset.normals)
  // Framework projection maps depth to [0, 1]. Only a GL clip volume starts at -1.
  if (system === WebGLCoordinateSystem)
    for (const row of [2, 6, 10, 14]) transform[row] = 2 * transform[row]! - transform[row + 1]!
  return transform
}

/** A scene can draw the same geometry and material several times with different inputs. */
export function meshPool(scene: Scene) {
  const buckets = new Map<string, { slots: Mesh[]; used: number }>()
  function trim() {
    for (const [key, bucket] of buckets) {
      // Removing a child alone leaves its RenderObject registered on the material and lights.
      while (bucket.slots.length > bucket.used) bucket.slots.pop()!.dispatchEvent({ type: 'dispose' })
      if (!bucket.used) buckets.delete(key)
    }
  }
  function begin() {
    scene.clear()
    for (const bucket of buckets.values()) bucket.used = 0
  }
  return {
    begin,
    add(geometry: BufferGeometry, material: Material) {
      const key = geometry.id + '/' + material.id
      let bucket = buckets.get(key)
      if (!bucket) {
        bucket = { slots: [], used: 0 }
        buckets.set(key, bucket)
      }
      const mesh = (bucket.slots[bucket.used++] ??= new Mesh(geometry, material))
      mesh.frustumCulled = false
      mesh.renderOrder = scene.children.length
      scene.add(mesh)
      return mesh
    },
    finish: trim,
    destroy() {
      begin()
      trim()
      scene.dispatchEvent({ type: 'dispose' })
    },
  }
}

export const batchStencil = attachment<Batch, StencilState>()
export const stencilOrder = attachment<object, number>()
export function stencilMesh(mesh: Mesh, state?: StencilState, order = state && (state.order ?? 0)) {
  stencilOrder.delete(mesh)
  mesh.onBeforeRender = Mesh.prototype.onBeforeRender
  if (order !== undefined) stencilOrder.set(mesh, order)
  if (!state) return
  // The program is shared across references. Three reads this value just before issuing the draw.
  mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
    material.stencilRef = state.reference
  }
}
