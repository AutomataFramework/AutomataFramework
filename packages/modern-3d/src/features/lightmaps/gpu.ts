import { skyClear3D } from '../sun-sky/sky.ts'
import { passTimer3D } from '../gpu-timing/time.ts'
import type { GraphicsBackend3D } from '@automataframework/3d'
import { targetTextures3D, type Resources3D } from '../frame-targets/resources.ts'
import { readTexture3D, unpackDepth3D } from '../frame-targets/read.ts'
import { gpuDraw3D } from '../pbr-surface/draw.ts'
import type { Command3D } from '../pbr-shaders/vertices.ts'
import { buffer3D, screenPasses3D } from '../render-graph/screen.ts'
import { post3D } from '../temporal-aa/post.ts'
import { depthWGSL } from '../pbr-shaders/present.ts'
import type { renderGraph3D } from '../render-graph/graph.ts'
export function gpuPipeline3D(
  backend: GraphicsBackend3D,
  device: GPUDevice,
  context: GPUCanvasContext,
  resources: Resources3D,
  graph: ReturnType<typeof renderGraph3D>,
  settings: import('../material-settings/settings.ts').ModernSettings3D,
  report?: (ms: number) => void,
) {
  const timer = passTimer3D(device, resources, report)
  const hdr = graph.formats.length === 4
  const film = buffer3D(device, resources, 256)
  const renderer = gpuDraw3D(device, resources, film, hdr, graph.tier, settings)
  const fetch = (texture: GPUTexture) => readTexture3D(backend, device, texture)
  const screen = screenPasses3D(device, film)
  function resize(width: number, height: number, targets: Resources3D) {
    const target = targetTextures3D(device, targets, width, height)
    const images = graph.formats.map(target)
    const depth = target('depth24plus'),
      packed = target('rgba8unorm')
    const post = post3D(device, targets, graph.tier, screen, images, depth, renderer.waterLight)
    let encoder: GPUCommandEncoder, pass: GPURenderPassEncoder | undefined
    function begin(
      commands: import('../pbr-shaders/vertices.ts').Command3D[],
      eye: import('@automataframework/core').Vector3D,
      data: Float32Array<ArrayBuffer>,
    ) {
      device.queue.writeBuffer(film, 0, data)
      renderer.begin()
      encoder = device.createCommandEncoder()
      renderer.shadows(encoder, commands, eye)
      pass = encoder.beginRenderPass({
        label: 'forward',
        ...(timer && { timestampWrites: timer.writes }),
        colorAttachments: images.map((image, index) => ({
          view: image.createView(),
          loadOp: graph.loadOp,
          storeOp: 'store',
          clearValue: index ? [0, 0, 0, 0] : skyClear3D(data, hdr),
        })),
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 1,
          depthLoadOp: 'clear',
          depthStoreOp: graph.depthStoreOp,
        },
      })
      return (command: Command3D) => renderer.draw(pass!, command)
    }
    function finish() {
      if (!pass) return
      pass.end()
      pass = undefined
      post.finish(encoder)
      const readTime = timer?.resolve(encoder)
      device.queue.submit([encoder.finish()])
      void readTime?.()
    }
    function present(to = context.getCurrentTexture()) {
      const output = device.createCommandEncoder()
      post.present(output, to)
      device.queue.submit([output.finish()])
    }
    async function read() {
      finish()
      const pack = device.createCommandEncoder()
      screen(pack, 'read-depth', packed, { image: depth }, depthWGSL)
      device.queue.submit([pack.finish()])
      const depthBytes = fetch(packed)
      present(packed)
      const [colour, labels, distances] = await Promise.all([fetch(packed), fetch(images.at(-1)!), depthBytes])
      return { width, height, colour, owner: new Uint16Array(labels.buffer), depth: unpackDepth3D(distances) }
    }
    return { begin, finish, read, present }
  }
  return { resize, canvas: context.canvas, upload: renderer.upload }
}
