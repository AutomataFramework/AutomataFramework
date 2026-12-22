import { gradeData3D } from '@automataframework/3d/scene'
import type { Resources3D } from '../geometry/resources.ts'
import { screenShaders3D } from '../reconstruction/shaders.ts'
import { link3D } from '../scene-shaders/draw.ts'

import { skies3D } from '../atmosphere/atmosphere.ts'
import type { VintageSettings3D } from '../settings/settings.ts'
// Project the lens shift onto the native grid. Row three is the unit view
// direction, orthogonal to the centred image axes.
export function gridOffset3D(matrix: Float32Array, width: number, height: number) {
  const shift = (row: number) => [0, 4, 8].reduce((sum, i) => sum + matrix[i + row]! * matrix[i + 3]!, 0)
  return [Math.round((shift(0) * width) / 2), Math.round((-shift(1) * height) / 2)]
}
export function screenData3D(settings: VintageSettings3D, time: number, offset: number[]) {
  const { atmosphere, edges, bloom, hybridScreen, lessMotion } = settings
  const { zenith, horizon } = skies3D[atmosphere]
  const data = new Float32Array(20 * 4)
  gradeData3D(settings.grade ?? { sharpness: 0 }, { lessMotion: !!lessMotion, time }, data.subarray(16))
  data[32] = -1
  data.set([0, +edges, +bloom, 0])
  data.set(
    [...zenith, atmosphere === 'dusk' ? -1 : Number(atmosphere === 'rain'), ...horizon, lessMotion ? 0 : time],
    4,
  )
  return (width: number, height: number, native: boolean) => {
    data[3] = Number(!native && hybridScreen)
    data[2] = native ? -1 : +bloom
    data.set([width, height, ...offset], 12)
    return data
  }
}
export type Screen3D = ReturnType<typeof screenData3D>
export function glScreen3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const programs = [false, true].map((pack) => {
    const source = screenShaders3D(pack)
    return link3D(gl, resources, source.vertex, source.fragment)
  })
  return (
    image: WebGLTexture,
    destination: WebGLFramebuffer | null,
    width: number,
    height: number,
    owner?: WebGLTexture,
    data?: Screen3D,
    depth?: WebGLTexture,
  ) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination)
    gl.viewport(0, 0, width, height)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(true)
    const program = programs[Number(!owner)]!
    gl.useProgram(program)
    if (owner && data) {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, depth!)
      gl.uniform1i(gl.getUniformLocation(program, 'depthMap'), 2)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, owner)
      gl.uniform1i(gl.getUniformLocation(program, 'owners'), 1)
      const values = data(width, height, !!destination)
      gl.uniform4fv(gl.getUniformLocation(program, 's[0]'), values.subarray(0, 16))
      gl.uniform4fv(gl.getUniformLocation(program, 'grade[0]'), values.subarray(16))
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, image)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.useProgram(null)
  }
}
export function gpuScreen3D(device: GPUDevice, resources: Resources3D) {
  const size = 4 * 16
  const buffer = resources.keep(
    device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
    size,
    (value) => value.destroy(),
  )
  const grade = resources.keep(
    device.createBuffer({ size: 256, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
    256,
    (value) => value.destroy(),
  )
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const pipelines = [false, true].map((pack) => {
    const module = device.createShaderModule({ code: screenShaders3D(pack).wgsl })
    return device.createRenderPipeline({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format: 'rgba8unorm' }] },
    })
  })
  return (
    image: GPUTexture,
    destination: GPUTexture,
    owner?: GPUTexture,
    data?: Screen3D,
    native = false,
    depthMap?: GPUTexture,
  ) => {
    const depth = image.format === 'depth24plus'
    const pipeline = pipelines[Number(depth)]!
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: image.createView() }]
    if (owner && data) {
      const values = data(destination.width, destination.height, native)
      device.queue.writeBuffer(buffer, 0, values.subarray(0, 16))
      device.queue.writeBuffer(grade, 0, values.subarray(16))
      entries.push(
        { binding: 5, resource: depthMap!.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: owner.createView() },
        { binding: 3, resource: { buffer } },
        { binding: 4, resource: { buffer: grade } },
      )
    }
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: destination.createView(), loadOp: 'clear', storeOp: 'store' }],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    pass.draw(3)
    pass.end()
    device.queue.submit([encoder.finish()])
  }
}
export function unpackDepth3D(bytes: Uint8Array) {
  const depth = new Float32Array(bytes.length / 4)
  for (let i = 0; i < depth.length; i++) {
    const start = i * 4
    depth[i] = (bytes[start]! + 256 * bytes[start + 1]! + 65536 * bytes[start + 2]!) / 16777215
  }
  return depth
}
declare const GPUBufferUsage: Record<'COPY_DST' | 'UNIFORM', number>
