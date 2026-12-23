import { figureTextureCache3D, type TextureSource3D, type BuiltMesh3D } from '../../index.ts'
import { resources3D } from '../../gpu.ts'
import { vintageMaterial3D } from './material.ts'

export { resources3D }
export type Resources3D = ReturnType<typeof resources3D>
export type Pixels3D = TextureSource3D | { offsets: Float32Array<ArrayBuffer>; width?: number; immutable?: boolean }
export const white3D = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) }
export const still3D = { offsets: new Float32Array(4) }
const mipCount = (width: number, height: number) => Math.floor(Math.log2(Math.max(width, height))) + 1
function memory(width: number, height: number) {
  let bytes = 0
  for (let levels = mipCount(width, height); levels > 0; levels--) {
    bytes += width * height * 4
    width = Math.max(1, width >> 1)
    height = Math.max(1, height >> 1)
  }
  return bytes
}
export function mip3D(source: TextureSource3D) {
  const width = Math.max(1, source.width >> 1),
    height = Math.max(1, source.height >> 1)
  const bytes = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * source.width) / width),
        right = Math.floor(((x + 1) * source.width) / width)
      const top = Math.floor((y * source.height) / height),
        bottom = Math.floor(((y + 1) * source.height) / height)
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0
        for (let row = top; row < bottom; row++)
          for (let col = left; col < right; col++) sum += source.bytes[(row * source.width + col) * 4 + channel]!
        bytes[(y * width + x) * 4 + channel] = Math.round(sum / ((right - left) * (bottom - top)))
      }
    }
  return { width, height, bytes }
}
export function glImages3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const cache = figureTextureCache3D<WebGLTexture>()
  return (source: Pixels3D, unit: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    const target = gl.TEXTURE_2D
    const cached = cache.get(source)
    const floating = 'offsets' in source
    const across = floating ? (source.width ?? source.offsets.length / 4) : 1
    const down = floating ? source.offsets.length / (4 * across) : 1
    const texture =
      cached ??
      resources.keep(
        gl.createTexture(),
        floating ? source.offsets.byteLength : memory(source.width, source.height),
        (value) => gl.deleteTexture(value),
        source,
      )
    gl.bindTexture(target, texture)
    if (!cached) {
      cache.set(source, texture)
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, floating ? gl.NEAREST : gl.LINEAR)
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, floating ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR)
      if (!floating) {
        gl.texParameteri(target, gl.TEXTURE_WRAP_S, source.wrapS ?? gl.REPEAT)
        gl.texParameteri(target, gl.TEXTURE_WRAP_T, source.wrapT ?? gl.REPEAT)
        let level = source
        for (let index = 0; ; index++) {
          const { width, height, bytes } = level
          gl.texImage2D(target, index, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          if (width === 1 && height === 1) break
          level = mip3D(level)
        }
      } else gl.texStorage2D(target, 1, gl.RGBA32F, across, down)
    }
    if (floating && (!cached || !source.immutable) && cache.changed(source))
      gl.texSubImage2D(target, 0, 0, 0, across, down, gl.RGBA, gl.FLOAT, source.offsets)
  }
}
export function gpuImages3D(device: GPUDevice, resources: Resources3D) {
  const cache = figureTextureCache3D<GPUTexture>()
  return (source: Pixels3D) => {
    const floating = 'offsets' in source
    const across = floating ? (source.width ?? source.offsets.length / 4) : 1
    const down = floating ? source.offsets.length / (4 * across) : 1
    const [width, height] = floating ? ([across, down] as const) : ([source.width, source.height] as const)
    let texture = cache.get(source)
    const upload = !texture || !floating || !source.immutable
    if (!texture) {
      const mipLevelCount = floating ? 1 : mipCount(width, height)
      texture = resources.keep(
        device.createTexture({
          size: [width, height],
          format: floating ? 'rgba32float' : 'rgba8unorm',
          mipLevelCount,
          usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
        }),
        floating ? source.offsets.byteLength : memory(width, height),
        (value) => value.destroy(),
        source,
      )
      cache.set(source, texture)
      if (!floating) {
        let level = source
        for (let mipLevel = 0; mipLevel < mipLevelCount; mipLevel++) {
          device.queue.writeTexture({ texture, mipLevel }, level.bytes, { bytesPerRow: level.width * 4 }, [
            level.width,
            level.height,
          ])
          if (mipLevel + 1 < mipLevelCount) level = mip3D(level)
        }
      }
    }
    if (floating && upload && cache.changed(source))
      device.queue.writeTexture({ texture }, source.offsets, { bytesPerRow: width * 16 }, [width, height])
    return texture.createView()
  }
}
export type Layout3D = { widths: number[]; instances?: boolean }
export type Vertices3D = Float32Array<ArrayBuffer>
export function attributes3D({ widths, instances }: Layout3D): GPUVertexBufferLayout {
  let offset = 0
  const attributes = widths.map((width, shaderLocation) => {
    const attribute = { shaderLocation, offset, format: ('float32x' + width) as GPUVertexFormat }
    offset += width * 4
    return attribute
  })
  return { arrayStride: offset, attributes, stepMode: instances ? 'instance' : 'vertex' }
}
export function glVertices3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const arrays = new WeakMap<Vertices3D, WebGLVertexArrayObject>()
  return (vertices: Vertices3D, layout: Layout3D) => {
    if (!arrays.has(vertices)) {
      const buffer = resources.keep(gl.createBuffer(), vertices.byteLength, (value) => gl.deleteBuffer(value), vertices)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
      const array = resources.keep(gl.createVertexArray(), 0, (value) => gl.deleteVertexArray(value), vertices)
      arrays.set(vertices, array)
      gl.bindVertexArray(array)
      const { arrayStride, attributes } = attributes3D(layout)
      for (const { shaderLocation, offset } of attributes) {
        gl.enableVertexAttribArray(shaderLocation)
        gl.vertexAttribPointer(shaderLocation, layout.widths[shaderLocation]!, gl.FLOAT, false, arrayStride, offset)
        if (layout.instances) gl.vertexAttribDivisor(shaderLocation, 1)
      }
    }
    gl.bindVertexArray(arrays.get(vertices)!)
  }
}
export function gpuVertices3D(device: GPUDevice, resources: Resources3D) {
  const buffers = new WeakMap<Vertices3D, GPUBuffer>()
  return (vertices: Vertices3D) => {
    if (!buffers.has(vertices)) {
      const buffer = resources.keep(
        device.createBuffer({ size: vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }),
        vertices.byteLength,
        (value) => value.destroy(),
        vertices,
      )
      device.queue.writeBuffer(buffer, 0, vertices)
      buffers.set(vertices, buffer)
    }
    return buffers.get(vertices)!
  }
}
export const sceneLayout3D = { widths: [3, 3, 3, 2, 3, 3] }
export function packScene3D(mesh: BuiltMesh3D) {
  const material = vintageMaterial3D(mesh.material, mesh.condition)
  const vertices = new Float32Array(mesh.sky.length * 17)
  const centre = { x: 0, y: 0, z: 0 }
  for (let index = 0; index < mesh.sky.length; index++) {
    const start = index * 17,
      position = index * 3,
      uv = index * 2
    vertices.set(mesh.positions.subarray(position, position + 3), start)
    vertices.set(mesh.normals.subarray(position, position + 3), start + 3)
    vertices.set(mesh.tangents.subarray(position, position + 3), start + 6)
    vertices.set(mesh.uv.subarray(uv, uv + 2), start + 9)
    vertices.set(
      [
        mesh.sky[index]! / 255,
        mesh.bentNormals[uv]! / 127,
        mesh.bentNormals[uv + 1]! / 127,
        material.id,
        material.wear,
        mesh.owner,
      ],
      start + 11,
    )
    centre.x += mesh.positions[position]! / mesh.sky.length
    centre.y += mesh.positions[position + 1]! / mesh.sky.length
    centre.z += mesh.positions[position + 2]! / mesh.sky.length
  }
  return { vertices, material, centre, name: mesh.material }
}
export function targetTextures3D(device: GPUDevice, targets: Resources3D, width: number, height: number) {
  return function target(format: GPUTextureFormat) {
    const size = width * height * (format === 'r16uint' ? 2 : 4)
    const usage =
      GPUTextureUsage.RENDER_ATTACHMENT |
      GPUTextureUsage.TEXTURE_BINDING |
      (format === 'depth24plus' ? 0 : GPUTextureUsage.COPY_SRC)
    return targets.keep(device.createTexture({ size: [width, height], format, usage }), size, (value) =>
      value.destroy(),
    )
  }
}
declare const GPUTextureUsage: Record<'TEXTURE_BINDING' | 'COPY_DST' | 'RENDER_ATTACHMENT' | 'COPY_SRC', number>
declare const GPUBufferUsage: Record<'VERTEX' | 'COPY_DST', number>
