import { BufferAttribute, InstancedBufferAttribute, StorageBufferAttribute, type TypedArray } from 'three/webgpu'
import type { GpuBuffer, GpuNumbers } from '../contract/types.ts'

const attributes = {
  vertex: BufferAttribute,
  index: BufferAttribute,
  instance: InstancedBufferAttribute,
  storage: StorageBufferAttribute,
}

export function makeBuffer(
  name: string,
  use: GpuBuffer['use'],
  data: GpuNumbers,
  itemSize: number,
  released: (buffer: GpuBuffer) => void,
): GpuBuffer {
  // The library uploads from its own copy, so a caller can go on changing its numbers.
  const numbers = (data as Float32Array<ArrayBuffer>).slice()
  const attribute = new attributes[use](numbers as TypedArray, itemSize)
  attribute.name = name
  const bytes = new Uint8Array(numbers.buffer)
  const result: GpuBuffer = {
    name,
    use,
    bytes: data.byteLength,
    attribute,
    write(changed, atByte = 0) {
      const size = numbers.BYTES_PER_ELEMENT
      if (atByte + changed.byteLength > bytes.length || atByte % size || changed.byteLength % size)
        throw Error(
          `"${name}" holds ${bytes.length} bytes in steps of ${size}. It cannot take ${changed.byteLength} at ${atByte}.`,
        )
      bytes.set(new Uint8Array(changed.buffer, changed.byteOffset, changed.byteLength), atByte)
      attribute.addUpdateRange(atByte / size, changed.byteLength / size)
      attribute.needsUpdate = true
    },
    destroy() {
      attribute.dispose()
      released(result)
    },
  }
  return result
}
