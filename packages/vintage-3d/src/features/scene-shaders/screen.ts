import { glRead3D } from '../geometry/read.ts'
import type { Resources3D } from '../geometry/resources.ts'
import { screenShaders3D } from '../material-shaders/screen.ts'
import { link3D } from './draw.ts'

export function glScreen3D(gl: WebGL2RenderingContext, resources: Resources3D, bloom: boolean) {
  const programs = [false, true].map((pack) => {
    const source = screenShaders3D(pack, bloom)
    return link3D(gl, resources, source.vertex, source.fragment)
  })
  return (image: WebGLTexture, destination: WebGLFramebuffer | null, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination)
    gl.viewport(0, 0, width, height)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.useProgram(programs[Number(!!destination)]!)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, image)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.useProgram(null)
  }
}
export function gpuScreen3D(device: GPUDevice, bloom: boolean) {
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const pipelines = [false, true].map((pack) => {
    const module = device.createShaderModule({ code: screenShaders3D(pack, bloom).wgsl })
    return device.createRenderPipeline({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format: 'rgba8unorm' }] },
    })
  })
  return (image: GPUTexture, destination: GPUTexture) => {
    const depth = image.format === 'depth24plus'
    const pipeline = pipelines[Number(depth)]!
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: image.createView() }]
    if (!depth) entries.push({ binding: 1, resource: sampler })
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
export async function readScene3D(
  gl: WebGL2RenderingContext,
  screen: ReturnType<typeof glScreen3D>,
  width: number,
  height: number,
  scene: WebGLFramebuffer,
  packed: WebGLFramebuffer,
  depth: WebGLTexture,
) {
  screen(depth, packed, width, height)
  const distances = unpackDepth3D(glRead3D(gl, width, height))
  gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
  gl.readBuffer(gl.COLOR_ATTACHMENT0)
  const pixels = glRead3D(gl, width, height)
  gl.readBuffer(gl.COLOR_ATTACHMENT1)
  const labels = new Uint32Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA_INTEGER, gl.UNSIGNED_INT, labels)
  const owner = new Uint16Array(width * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) owner[y * width + x] = labels[((height - y - 1) * width + x) * 4]!
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { width, height, colour: pixels, owner, depth: distances }
}
