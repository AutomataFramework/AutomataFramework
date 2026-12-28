import {
  BufferAttribute,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type BufferGeometry,
} from 'three/webgpu'
import type { Batch } from '../geometry/batches.ts'

export function bindRegions(geometry: BufferGeometry, source: Batch['geometry'], splat: boolean) {
  const { regions, bodyRegions } = source
  if (!regions) return
  // The character atlas reserves 0-15 for anatomy and hair. Ink clothing boundaries, not facial features.
  const value = (byte: number) => (bodyRegions && byte < 16 ? 1 : byte) / 255
  if (!splat) {
    geometry.setAttribute('ownerRegion', new BufferAttribute(Float32Array.from(regions, value), 1))
    return
  }
  // A skinned splat already uses all eight WebGPU vertex buffers. Share the centre buffer.
  const centres = geometry.getAttribute('centre')
  const data = new InstancedInterleavedBuffer(new Float32Array(centres.count * 4), 4)
  const packed = new InterleavedBufferAttribute(data, 4, 0)
  for (let i = 0; i < centres.count; i++)
    packed.setXYZW(i, centres.getX(i), centres.getY(i), centres.getZ(i), value(regions[i]!))
  geometry.setAttribute('centre', new InterleavedBufferAttribute(data, 3, 0))
  geometry.setAttribute('ownerRegion', new InterleavedBufferAttribute(data, 1, 3))
}
