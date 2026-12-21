import { openBackend3D } from '../../../src/index.ts'
export async function allocation() {
  const canvas = document.createElement('canvas')
  const backend = await openBackend3D(canvas)
  const native = backend.native()
  const counts = [backend.gpuBytes()]
  const size = 512
  function account(bytes: number) {
    backend.account(bytes)
    counts.push(backend.gpuBytes())
  }
  if (native.kind === 'webgpu') {
    if (native.context !== canvas.getContext('webgpu')) throw new Error('Unexpected device context')
    const buffer = native.device.createBuffer({ size, usage: GPUBufferUsage.VERTEX })
    account(buffer.size)
    buffer.destroy()
  } else {
    const { gl } = native
    if (gl !== canvas.getContext('webgl2')) throw new Error('Unexpected graphics context')
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, size, gl.STATIC_DRAW)
    account(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE))
    gl.deleteBuffer(buffer)
  }
  account(-size)
  backend.release()
  return { kind: native.kind, counts }
}

declare const GPUBufferUsage: Record<'VERTEX', number>
