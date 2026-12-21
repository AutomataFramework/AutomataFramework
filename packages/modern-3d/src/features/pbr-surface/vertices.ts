import type { BuiltMesh3D, TextureSource3D } from '@automataframework/3d'
import type { Resources3D, Pixels3D } from '../frame-targets/resources.ts'
export type Shader3D = { layout: Layout3D; vertex: string; fragment: string; wgsl: string }
export type Command3D = {
  shader: Shader3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: Pixels3D | undefined
  figure?: boolean
  normal?: TextureSource3D | undefined
  atlas?: TextureSource3D | undefined
  blend: boolean
}
// 20 vectors of draw data, then 64 joints of three rows each, then the model transform.
// WebGPU also takes the last projection, joint rows and model for motion vectors.
export const uniforms3D = () => new Float32Array(416 * 4)
export function poseHistory3D() {
  let previous = new Map<number, Float32Array>()
  return () => {
    const last = previous
    previous = new Map()
    return (data: Float32Array) => {
      const owner = data[35]!
      const pose = data.slice(80, 864)
      data.set(last.get(owner) ?? pose, 880)
      previous.set(owner, pose)
    }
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
  const arrays = new Map<Vertices3D, WebGLVertexArrayObject>()
  return (vertices: Vertices3D, layout: Layout3D) => {
    if (!arrays.has(vertices)) {
      const buffer = resources.keep(gl.createBuffer(), vertices.byteLength, (value) => gl.deleteBuffer(value))
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
      const array = resources.keep(gl.createVertexArray(), 0, (value) => gl.deleteVertexArray(value))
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
  const buffers = new Map<Vertices3D, GPUBuffer>()
  return (vertices: Vertices3D) => {
    if (!buffers.has(vertices)) {
      const buffer = resources.keep(
        device.createBuffer({ size: vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }),
        vertices.byteLength,
        (value) => value.destroy(),
      )
      device.queue.writeBuffer(buffer, 0, vertices)
      buffers.set(vertices, buffer)
    }
    return buffers.get(vertices)!
  }
}

declare const GPUBufferUsage: Record<'VERTEX' | 'COPY_DST', number>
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
