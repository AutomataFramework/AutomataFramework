import type { GraphicsBackend3D } from '@automataframework/3d'
import { resources3D } from './resources.ts'
export async function readTexture3D(backend: GraphicsBackend3D, device: GPUDevice, texture: GPUTexture) {
  const { width, height } = texture
  const stride = width * (texture.format === 'r16uint' ? 2 : 4)
  const bytesPerRow = Math.ceil(stride / 256) * 256
  const size = bytesPerRow * height
  const temporary = resources3D(backend)
  const buffer = temporary.keep(
    device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
    size,
    (value) => value.destroy(),
  )
  try {
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow }, [width, height])
    device.queue.submit([encoder.finish()])
    await buffer.mapAsync(GPUMapMode.READ)
    const mapped = new Uint8Array(buffer.getMappedRange()),
      result = new Uint8Array(stride * height)
    for (let y = 0; y < height; y++) result.set(mapped.subarray(y * bytesPerRow, y * bytesPerRow + stride), y * stride)
    return result
  } finally {
    temporary.close()
  }
}
export function glRead3D(gl: WebGL2RenderingContext, width: number, height: number) {
  const bytes = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  const rows = new Uint8Array(bytes.length)
  for (let y = 0; y < height; y++)
    rows.set(bytes.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4)
  return rows
}
declare const GPUBufferUsage: Record<'COPY_DST' | 'MAP_READ', number>
declare const GPUMapMode: { READ: number }
export function unpackDepth3D(bytes: Uint8Array) {
  const depth = new Float32Array(bytes.length / 4)
  for (let i = 0; i < depth.length; i++) {
    const start = i * 4
    depth[i] = (bytes[start]! + 256 * bytes[start + 1]! + 65536 * bytes[start + 2]!) / 16777215
  }
  return depth
}
export function glOwners3D(gl: WebGL2RenderingContext, scene: WebGLFramebuffer, width: number, height: number) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
  gl.readBuffer(gl.COLOR_ATTACHMENT1)
  const labels = new Uint32Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA_INTEGER, gl.UNSIGNED_INT, labels)
  const values = new Uint16Array(width * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) values[y * width + x] = labels[((height - y - 1) * width + x) * 4]!
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return values
}
