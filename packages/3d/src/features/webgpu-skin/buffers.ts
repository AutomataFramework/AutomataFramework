import type { BoneRowPool3D } from '../bone-rows/pool.ts'
export function skinLayout3D(splat: boolean): GPUVertexBufferLayout {
  return {
    arrayStride: 32,
    stepMode: splat ? 'instance' : 'vertex',
    attributes: [
      { shaderLocation: 6, offset: 0, format: 'uint32x4' },
      { shaderLocation: 7, offset: 16, format: 'float32x4' },
    ],
  }
}
type Data = Float32Array<ArrayBuffer>
export function skinBuffers3D(device: GPUDevice, usage: Record<'VERTEX' | 'COPY_DST', number>, pool: BoneRowPool3D) {
  const attributes = new Map<Data, GPUBuffer>()
  return {
    upload(data: Data) {
      const buffer = device.createBuffer({ size: data.byteLength, usage: usage.VERTEX | usage.COPY_DST })
      device.queue.writeBuffer(buffer, 0, data)
      attributes.set(data, buffer)
    },
    release(data: Data) {
      attributes.get(data)?.destroy()
      attributes.delete(data)
    },
    bind(pass: GPURenderPassEncoder, data: Data, rows: Data) {
      const buffer = pool.buffer(rows) as GPUBuffer
      pass.setVertexBuffer(1, attributes.get(data)!)
      return { binding: 3, resource: { buffer } }
    },
  }
}
