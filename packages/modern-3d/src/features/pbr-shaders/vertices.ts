import type { BuiltMesh3D, BoneRows3D, TextureSource3D } from '@automataframework/3d'
import type { Resources3D, Pixels3D } from '../frame-targets/resources.ts'
export type Shader3D = { layout: Layout3D; vertex: string; fragment: string; wgsl: string }
export type Command3D = {
  shader: Shader3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: Pixels3D | undefined
  decal?: boolean
  rows?: BoneRows3D
  prior?: BoneRows3D
  figure?: boolean
  normal?: TextureSource3D | undefined
  atlas?: TextureSource3D | undefined
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
// WebGPU also takes the last projection and model for motion vectors.
export const uniforms3D = () => new Float32Array(32 * 4)
export type Layout3D = { widths: number[]; splats?: boolean }
export type Vertices3D = Float32Array<ArrayBuffer>
export function attributes3D({ widths }: Layout3D): GPUVertexBufferLayout {
  let offset = 0
  const attributes = widths.map((width, shaderLocation) => {
    const attribute = { shaderLocation, offset, format: ('float32x' + width) as GPUVertexFormat }
    offset += width * 4
    return attribute
  })
  return { arrayStride: offset, attributes }
}
export function glVertices3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const splats = new WeakMap<Vertices3D, WebGLTexture>()
  function bindSplats(points: Vertices3D) {
    gl.bindVertexArray(null)
    gl.activeTexture(gl.TEXTURE6)
    const existing = splats.get(points)
    if (existing) {
      gl.bindTexture(gl.TEXTURE_2D, existing)
      return
    }
    const height = Math.ceil(points.length / 4096)
    const padded = new Float32Array(height * 4096)
    padded.set(points)
    const texture = resources.keep(gl.createTexture(), padded.byteLength, (value) => gl.deleteTexture(value), points)
    splats.set(points, texture)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, height, 0, gl.RGBA, gl.FLOAT, padded)
  }
  const arrays = new WeakMap<Vertices3D, WebGLVertexArrayObject>()
  return (vertices: Vertices3D, layout: Layout3D) => {
    if (layout.splats) return bindSplats(vertices)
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
      }
    }
    gl.bindVertexArray(arrays.get(vertices)!)
  }
}
export function gpuVertices3D(device: GPUDevice, resources: Resources3D) {
  const buffers = new WeakMap<Vertices3D, GPUBuffer>()
  return (vertices: Vertices3D, splats = false) => {
    if (!buffers.has(vertices)) {
      const buffer = resources.keep(
        device.createBuffer({
          size: vertices.byteLength,
          usage: (splats ? GPUBufferUsage.STORAGE : GPUBufferUsage.VERTEX) | GPUBufferUsage.COPY_DST,
        }),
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

declare const GPUBufferUsage: Record<'STORAGE' | 'VERTEX' | 'COPY_DST', number>
export const sceneLayout3D = { widths: [3, 3, 3, 2, 2, 4] }
export function packScene3D(mesh: BuiltMesh3D) {
  const vertices = new Float32Array(mesh.sky.length * 17)
  for (let i = 0; i < mesh.sky.length; i++) {
    const offset = i * 17
    for (const [j, attribute] of [mesh.positions, mesh.normals, mesh.tangents].entries())
      vertices.set(attribute.subarray(i * 3, i * 3 + 3), offset + j * 3)
    vertices.set(mesh.uv.subarray(i * 2, i * 2 + 2), offset + 9)
    vertices.set(mesh.lightmapUV.subarray(i * 2, i * 2 + 2), offset + 11)
    vertices.set(
      [mesh.sky[i]! / 255, mesh.bentNormals[i * 2]! / 127, mesh.bentNormals[i * 2 + 1]! / 127, mesh.owner],
      offset + 13,
    )
  }
  return vertices
}
