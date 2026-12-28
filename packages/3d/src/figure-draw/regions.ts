import {
  BufferAttribute,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type BufferGeometry,
} from 'three/webgpu'
import type { Batch } from '../geometry/batches.ts'

export function bindRegions(geometry: BufferGeometry, source: Batch['geometry'], splat: boolean, visible?: Uint8Array) {
  const { regions, bodyRegions } = source
  if (!regions && !visible) return
  // The character atlas reserves 0-15 for anatomy and hair. Ink clothing boundaries, not facial features.
  const value = (byte: number) => (bodyRegions && byte < 16 ? 1 : byte) / 255
  if (!splat) {
    if (regions) geometry.setAttribute('ownerRegion', new BufferAttribute(Float32Array.from(regions, value), 1))
    return
  }
  // A skinned splat already uses all eight WebGPU vertex buffers. Share the centre buffer.
  const centres = geometry.getAttribute('centre')
  const stride = 3 + Number(!!regions) + Number(!!visible)
  const data = new InstancedInterleavedBuffer(new Float32Array(centres.count * stride), stride)
  const packed = new InterleavedBufferAttribute(data, 3, 0)
  for (let i = 0; i < centres.count; i++) {
    packed.setXYZ(i, centres.getX(i), centres.getY(i), centres.getZ(i))
    if (regions) data.array[i * stride + 3] = value(regions[i]!)
    if (visible) data.array[i * stride + stride - 1] = visible[i]!
  }
  geometry.setAttribute('centre', packed)
  if (regions) geometry.setAttribute('ownerRegion', new InterleavedBufferAttribute(data, 1, 3))
  if (visible) geometry.setAttribute('visiblePoint', new InterleavedBufferAttribute(data, 1, stride - 1))
}
