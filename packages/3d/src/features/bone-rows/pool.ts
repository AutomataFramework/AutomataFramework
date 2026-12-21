import type { GraphicsBackend3D, Native3D } from '../backend/index.ts'
import { jointLimit3D, type BoneRows3D } from './rows.ts'

export const boneRowsGLSL = `layout(std140) uniform BoneRows { mat3x4 boneRows[${jointLimit3D}]; };`
export function boneRowsWGSL(group: number, binding: number) {
  return `@group(${group}) @binding(${binding}) var<uniform> boneRows: array<mat3x4f, ${jointLimit3D}>;`
}

type Buffer3D = GPUBuffer | WebGLBuffer
export type BoneRowPool3D = {
  begin(): void
  buffer(rows: BoneRows3D): Buffer3D
  close(): void
}
const bytes = jointLimit3D * 12 * Float32Array.BYTES_PER_ELEMENT
declare const GPUBufferUsage: Record<'UNIFORM' | 'COPY_DST', number>
export function boneRowPool3D(backend: GraphicsBackend3D): BoneRowPool3D {
  return nativePool3D(backend.native(), (change) => backend.account(change))
}

export function nativePool3D(native: Native3D, account: (change: number) => void): BoneRowPool3D {
  const slots: Buffer3D[] = []
  const uploaded = new Map<BoneRows3D, Buffer3D>()
  function allocate() {
    let buffer: Buffer3D
    if (native.kind === 'webgpu') {
      buffer = native.device.createBuffer({ size: bytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    } else {
      const { gl } = native
      buffer = gl.createBuffer()
      gl.bindBuffer(gl.UNIFORM_BUFFER, buffer)
      gl.bufferData(gl.UNIFORM_BUFFER, bytes, gl.DYNAMIC_DRAW)
    }
    account(bytes)
    return buffer
  }
  return {
    begin: () => uploaded.clear(),
    buffer(rows) {
      const cached = uploaded.get(rows)
      if (cached) return cached
      if (rows.byteLength > bytes || rows.length % 12) throw new RangeError('Invalid bone row count.')
      const buffer = (slots[uploaded.size] ??= allocate())
      if (native.kind === 'webgpu') native.device.queue.writeBuffer(buffer as GPUBuffer, 0, rows)
      else {
        const { gl } = native
        gl.bindBuffer(gl.UNIFORM_BUFFER, buffer)
        gl.bufferSubData(gl.UNIFORM_BUFFER, 0, rows)
      }
      uploaded.set(rows, buffer)
      return buffer
    },
    close() {
      uploaded.clear()
      for (const buffer of slots) {
        if (native.kind === 'webgpu') (buffer as GPUBuffer).destroy()
        else native.gl.deleteBuffer(buffer)
        account(-bytes)
      }
      slots.length = 0
    },
  }
}
