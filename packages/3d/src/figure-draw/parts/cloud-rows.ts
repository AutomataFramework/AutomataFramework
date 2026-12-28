import { InstancedBufferAttribute } from 'three/webgpu'
import type { Geometry } from '../../geometry/batches.ts'
import { dispose, own, type Lifetime } from '../../geometry/lifetime.ts'
import { bufferKey, capacity } from './buffers.ts'

/** Keep translucent textures and each actor's order buffer through smaller replacements. */
export function liveCloudRows(keep: (key: object, release: () => void) => void) {
  type Rows = {
    lifetime: Lifetime
    vertices: Float32Array
    skin: Float32Array
    source?: Float32Array
    orders: Map<number, InstancedBufferAttribute>
  }
  const slots = new WeakMap<object, Rows>()
  return (
    geometry: Geometry,
    vertices: Float32Array,
    skin: Float32Array,
    owner: number,
    order?: InstancedBufferAttribute,
  ) => {
    const key = bufferKey.get(geometry)
    if (!key) return
    let rows = slots.get(key)
    if (!rows || rows.vertices.length < vertices.length) {
      if (rows) dispose(rows.lifetime)
      else
        keep(key, () => {
          const held = slots.get(key)
          if (held) dispose(held.lifetime)
          slots.delete(key)
        })
      const lifetime: Lifetime = new Set()
      const size = capacity(vertices.length / 16)
      rows = {
        lifetime,
        vertices: own(lifetime, new Float32Array(size * 16)),
        skin: own(lifetime, new Float32Array(size * 8)),
        orders: new Map(),
      }
      slots.set(key, rows)
    }
    const refresh = rows.source !== vertices
    if (refresh) {
      rows.source = vertices
      rows.vertices.set(vertices)
      rows.skin.set(skin)
    }
    let sorted = rows.orders.get(owner)
    if (order) {
      if (!sorted) {
        sorted = own(rows.lifetime, new InstancedBufferAttribute(new Uint32Array(rows.vertices.length / 16), 1))
        rows.orders.set(owner, sorted)
      }
      sorted.array.set(order.array)
      sorted.needsUpdate = true
    }
    return { vertices: rows.vertices, skin: rows.skin, refresh, order: order && sorted }
  }
}
