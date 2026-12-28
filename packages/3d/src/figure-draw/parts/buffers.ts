import { attachment } from '../../geometry/attachment.ts'
import { derived } from '../../geometry/lifetime.ts'
import type { Geometry } from '../../geometry/batches.ts'
import {
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type BufferGeometry,
} from 'three/webgpu'

export const resized = attachment<Geometry, boolean>()
const slots = attachment<object, Map<string, object>>()
export const bufferKey = attachment<Geometry, object>()
export function keepSlot(source: Geometry, geometry: Geometry, key: string) {
  if (!source.live || !resized.get(source)) return
  const parts = slots.get(source.live) ?? new Map<string, object>()
  slots.set(source.live, parts)
  if (!parts.has(key)) parts.set(key, derived(source.live, {}))
  bufferKey.set(geometry, parts.get(key)!)
}

export const capacity = (count: number) => 2 ** Math.ceil(Math.log2(count))
/** Keep a separate allocation per part, region and level, scoped to one rendering cache. */
export function liveBuffers() {
  const buffers = new WeakMap<
    object,
    { geometry: BufferGeometry; vertices: Float32Array; capacity: number; layout: string }
  >()
  return (source: Geometry, build: () => BufferGeometry, keep: (key: object, dispose: () => void) => void) => {
    const key = bufferKey.get(source)
    if (!key) return
    const previous = buffers.get(key)
    if (previous?.vertices === source.vertices) return previous.geometry
    const next = build()
    const cloud = next instanceof InstancedBufferGeometry
    const count = cloud ? next.instanceCount : next.getAttribute('position').count
    const layout = Object.keys(next.attributes).join('/') + Boolean(next.index)
    const reuse = previous && previous.capacity >= count && previous.layout === layout
    const size = reuse ? previous.capacity : capacity(count)
    const held = reuse ? previous.geometry : next
    for (const [name, input] of Object.entries(next.attributes)) {
      if (cloud && name === 'position') continue
      const width = input.itemSize
      if ('isInterleavedBufferAttribute' in input) {
        if (name !== 'centre') continue
        const { stride } = input.data
        const data = reuse
          ? (held.getAttribute('centre') as InterleavedBufferAttribute).data
          : new InstancedInterleavedBuffer(new Float32Array(size * stride), stride)
        if (!reuse)
          for (const [column, attribute] of Object.entries(next.attributes))
            if ('data' in attribute && attribute.data === input.data)
              held.setAttribute(column, new InterleavedBufferAttribute(data, attribute.itemSize, attribute.offset))
        data.array.set(input.data.array)
        data.needsUpdate = true
        continue
      }
      if (!reuse) {
        const array =
          input.array instanceof Uint32Array ? new Uint32Array(size * width) : new Float32Array(size * width)
        held.setAttribute(name, cloud ? new InstancedBufferAttribute(array, width) : new BufferAttribute(array, width))
      }
      const output = held.getAttribute(name)
      output.array.set(input.array)
      output.needsUpdate = true
    }
    if (held instanceof InstancedBufferGeometry) held.instanceCount = count
    else if (next.index) {
      const indices = next.index.array
      if (!reuse) held.setIndex(new BufferAttribute(new Uint32Array(size), 1))
      held.index!.array.set(indices)
      held.index!.needsUpdate = true
      held.setDrawRange(0, indices.length)
    } else held.setDrawRange(0, count)
    if (previous && !reuse) previous.geometry.dispose()
    if (!previous)
      keep(key, () => {
        buffers.get(key)?.geometry.dispose()
        buffers.delete(key)
      })
    buffers.set(key, { geometry: held, vertices: source.vertices, capacity: size, layout })
    return held
  }
}
