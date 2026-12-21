import { cast3D } from '../sun-shadow/pass.ts'
import type { GraphicsBackend3D } from '@automataframework/3d'
import { targetTextures3D, type Resources3D } from '../geometry/resources.ts'
import { readTexture3D } from '../geometry/read.ts'
import { gpuDraw3D } from '../scene-shaders/draw.ts'
import { type Screen3D, gpuScreen3D, unpackDepth3D } from '../hybrid-screen/screen.ts'
import type { Command3D } from '../scene-shaders/scene.ts'

export function gpuPipeline3D(
  backend: GraphicsBackend3D,
  device: GPUDevice,
  context: GPUCanvasContext,
  resources: Resources3D,
) {
  const screen = gpuScreen3D(device, resources)
  const renderer = gpuDraw3D(device, resources)
  const fetch = (texture: GPUTexture) => readTexture3D(backend, device, texture)
  function resize(width: number, height: number, targets: Resources3D) {
    const target = targetTextures3D(device, targets, width, height)
    const colour = target('rgba8unorm'),
      packed = target('rgba8unorm')
    const depth = target('depth24plus-stencil8'),
      owner = target('r16uint')
    let encoder: GPUCommandEncoder, pass: GPURenderPassEncoder | undefined
    let data: Screen3D
    function begin(screenData: Screen3D) {
      data = screenData

      renderer.begin()
      start('clear')
      return (command: Command3D) => {
        if (!pass) start('load')
        renderer.draw(pass!, command)
      }
    }
    function start(loadOp: GPULoadOp) {
      encoder = device.createCommandEncoder()
      pass = encoder.beginRenderPass({
        colorAttachments: [
          { view: colour.createView(), loadOp, clearValue: [0, 0, 0, 1], storeOp: 'store' },
          { view: owner.createView(), loadOp, storeOp: 'store' },
        ],
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 1,
          depthLoadOp: loadOp,
          depthStoreOp: 'store',
          stencilLoadOp: loadOp,
          stencilStoreOp: 'store',
          stencilClearValue: 0,
        },
      })
    }
    function finish() {
      if (!pass) return
      pass.end()
      pass = undefined
      device.queue.submit([encoder.finish()])
    }
    async function read() {
      finish()
      screen(depth, packed)
      const depthBytes = fetch(packed)
      screen(colour, packed, owner, data, true)
      const [pixels, labels, distances] = await Promise.all([fetch(packed), fetch(owner), depthBytes])
      return { width, height, colour: pixels, owner: new Uint16Array(labels.buffer), depth: unpackDepth3D(distances) }
    }
    return { begin, finish, read, present: () => screen(colour, context.getCurrentTexture(), owner, data) }
  }
  function shadow(lights: Float32Array<ArrayBuffer>, solid: Command3D[]) {
    renderer.begin()
    renderer.shadow.render(lights, (pass) => cast3D(solid, lights, false, (command) => renderer.draw(pass, command)))
  }
  return { upload: renderer.upload, resize, canvas: context.canvas, shadow }
}
