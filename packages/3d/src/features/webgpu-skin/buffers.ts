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
export function skinBuffers3D(device: GPUDevice, usage: Record<'VERTEX' | 'COPY_DST' | 'UNIFORM', number>) {
  const attributes = new Map<Data, GPUBuffer>()
  const slots: GPUBuffer[] = []
  return {
    upload(data: Data) {
      const buffer = device.createBuffer({ size: data.byteLength, usage: usage.VERTEX | usage.COPY_DST })
      device.queue.writeBuffer(buffer, 0, data)
      attributes.set(data, buffer)
    },
    bind(pass: GPURenderPassEncoder, index: number, data: Data, rows: Data) {
      const buffer = (slots[index] ??= device.createBuffer({ size: 3072, usage: usage.UNIFORM | usage.COPY_DST }))
      device.queue.writeBuffer(buffer, 0, rows)
      pass.setVertexBuffer(1, attributes.get(data)!)
      return { binding: 3, resource: { buffer } }
    },
  }
}
