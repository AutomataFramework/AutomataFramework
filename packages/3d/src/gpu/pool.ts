import { lifetime3D, type Lifetime3D } from '../geometry/lifetime.ts'
import type { GraphicsBackend3D, Native3D } from './index.ts'
import { jointLimit3D, type BoneRows3D } from '../geometry/rows.ts'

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
  const shared = new Set<() => void>()
  const groups = new Map<Lifetime3D, { buffers: Buffer3D[]; used: number; close(): void }>()
  function group(owner: Lifetime3D) {
    const buffers: Buffer3D[] = []
    function close() {
      for (const buffer of buffers) {
        if (native.kind === 'webgpu') (buffer as GPUBuffer).destroy()
        else native.gl.deleteBuffer(buffer)
        account(-bytes)
      }
      groups.delete(owner)
      owner.delete(close)
    }
    owner.add(close)
    const slots = { buffers, used: 0, close }
    groups.set(owner, slots)
    return slots
  }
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
    begin() {
      uploaded.clear()
      for (const slots of groups.values()) slots.used = 0
    },
    buffer(rows) {
      const cached = uploaded.get(rows)
      if (cached) return cached
      if (rows.byteLength > bytes || rows.length % 12) throw new RangeError('Invalid bone row count.')
      const owner = lifetime3D(rows) ?? shared
      const slots = groups.get(owner) ?? group(owner)
      const buffer = (slots.buffers[slots.used++] ??= allocate())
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
      for (const slots of groups.values()) slots.close()
    },
  }
}
