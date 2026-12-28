import { programGeometry, type GpuTexture } from '@automataframework/core/render'
import { srgbToLinear } from '@automataframework/core'
import type { InstancedBufferGeometry } from 'three/webgpu'
import { derived, keeper3D } from '../../geometry/lifetime.ts'
import type { Batch } from '../../geometry/batches.ts'
import { translucent } from './split.ts'

export const splatBlend = { blend: 'premultiplied', depth: { test: true, write: false } } as const
const rigid = new Float32Array([0, 0, 0, 0, 1, 0, 0, 0])

/** The quad belongs to a copy. All copies share the immutable rows. */
export function splatBuffers(record: (values: Float32Array) => GpuTexture, physical = false) {
  const lifetime = keeper3D(() => {})
  const meshes = new WeakMap<object, InstancedBufferGeometry>()
  const rows = new WeakMap<Float32Array, Float32Array>()
  function bind(batch: Batch, features: string[]) {
    const indexed = translucent.get(batch)
    if (!indexed) return
    const { vertices, skin } = batch.geometry
    const { order } = indexed
    features.push('ROWS')
    if (order) features.push('SORTED')
    const key = order ?? indexed.span ?? vertices
    let geometry = meshes.get(key)
    if (!geometry) {
      geometry = programGeometry(skin ? 'skinnedSplat' : 'splat') as InstancedBufferGeometry
      for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name)
      if (order) geometry.setAttribute('order', order)
      lifetime.keep(geometry, 0, (mesh) => mesh.dispose(), vertices)
      meshes.set(key, geometry)
    }
    geometry.instanceCount = indexed.count ?? vertices.length / 16
    if (physical && !rows.has(vertices)) {
      const linear = derived(vertices, vertices.slice())
      for (let i = 12; i < linear.length; i += 16) for (let j = i; j < i + 3; j++) linear[j] = srgbToLinear(linear[j]!)
      rows.set(vertices, linear)
    }
    if (skin && !rows.has(skin)) {
      const joints = new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
      rows.set(
        skin,
        derived(
          vertices,
          skin.map((value, i) => (i % 8 < 4 ? joints[i]! : value)),
        ),
      )
    }
    const inputs = {
      splatRows: record(rows.get(vertices) ?? vertices),
      splatSkin: record(skin ? rows.get(skin)! : rigid),
    }
    return { geometry, inputs }
  }
  return { bind, destroy: lifetime.close }
}
