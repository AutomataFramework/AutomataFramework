import { cast3D } from '../sun-shadow/pass.ts'
import type { GraphicsBackend3D } from '@automataframework/3d'
import { targetTextures3D, type Resources3D } from '../geometry/resources.ts'
import { readTexture3D } from '../geometry/read.ts'
import { gpuDraw3D } from '../scene-shaders/draw.ts'
import { gpuScreen3D, unpackDepth3D } from '../scene-shaders/screen.ts'
import type { Command3D } from '../scene-shaders/scene.ts'

export function gpuPipeline3D(
  backend: GraphicsBackend3D,
  device: GPUDevice,
  context: GPUCanvasContext,
  resources: Resources3D,
  bloom: boolean,
) {
  const screen = gpuScreen3D(device, bloom)
  const renderer = gpuDraw3D(device, resources)
  const fetch = (texture: GPUTexture) => readTexture3D(backend, device, texture)
  function resize(width: number, height: number, targets: Resources3D) {
    const target = targetTextures3D(device, targets, width, height)
    const colour = target('rgba8unorm'),
      depth = target('depth24plus'),
      owner = target('r16uint'),
      packed = target('rgba8unorm')
    let encoder: GPUCommandEncoder, pass: GPURenderPassEncoder
    function begin(background?: number[]) {
      const loadOp = background ? 'clear' : 'load'
      renderer.begin()
      encoder = device.createCommandEncoder()
      pass = encoder.beginRenderPass({
        colorAttachments: [
          { view: colour.createView(), loadOp, clearValue: background ?? [0, 0, 0, 0], storeOp: 'store' },
          { view: owner.createView(), loadOp, storeOp: 'store' },
        ],
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 1,
          depthLoadOp: loadOp,
          depthStoreOp: 'store',
        },
      })
      return (command: Command3D) => renderer.draw(pass, command)
    }
    function finish() {
      pass.end()
      device.queue.submit([encoder.finish()])
    }
    async function read() {
      screen(depth, packed)
      const [pixels, labels, distances] = await Promise.all([fetch(colour), fetch(owner), fetch(packed)])
      return { width, height, colour: pixels, owner: new Uint16Array(labels.buffer), depth: unpackDepth3D(distances) }
    }
    return { begin, finish, read, present: () => screen(colour, context.getCurrentTexture()) }
  }
  function shadow(lights: Float32Array<ArrayBuffer>, solid: Command3D[]) {
    renderer.begin()
    renderer.shadow.render(lights, (pass) => cast3D(solid, lights, false, (command) => renderer.draw(pass, command)))
  }
  return { upload: renderer.upload, resize, canvas: context.canvas, shadow }
}
