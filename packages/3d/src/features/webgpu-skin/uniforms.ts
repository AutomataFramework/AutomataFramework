import { lifetime3D, type keeper3D } from '../bone-rows/lifetime.ts'

declare const GPUBufferUsage: Record<'UNIFORM' | 'COPY_DST', number>
export function uniformPool3D(device: GPUDevice, keep: ReturnType<typeof keeper3D>['keep']) {
  type Slots = { buffers: GPUBuffer[]; frame: number; index: number }
  const shared = {}
  const groups = new WeakMap<object, Map<number, Slots>>()
  let frame = 0
  return {
    begin() {
      frame++
    },
    write(data: Float32Array<ArrayBuffer>, rows?: Float32Array) {
      const group = (rows && lifetime3D(rows)) ?? shared
      const sizes = groups.get(group) ?? new Map<number, Slots>()
      groups.set(group, sizes)
      const size = data.byteLength
      const slots: Slots = sizes.get(size) ?? { buffers: [], frame, index: 0 }
      sizes.set(size, slots)
      if (slots.frame !== frame) {
        slots.index = 0
        slots.frame = frame
      }
      const buffer = (slots.buffers[slots.index++] ??= keep(
        device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
        size,
        (value) => value.destroy(),
        rows,
      ))
      device.queue.writeBuffer(buffer, 0, data)
      return buffer
    },
  }
}
