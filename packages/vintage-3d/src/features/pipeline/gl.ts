import { cast3D } from '../sun-shadow/pass.ts'
import type { Command3D } from '../scene-shaders/scene.ts'
import type { Resources3D } from '../geometry/resources.ts'
import { glDraw3D } from '../scene-shaders/draw.ts'
import { glScreen3D, readScene3D } from '../scene-shaders/screen.ts'

export function glPipeline3D(gl: WebGL2RenderingContext, resources: Resources3D, bloom: boolean) {
  const screen = glScreen3D(gl, resources, bloom)
  const { upload, draw, shadow } = glDraw3D(gl, resources)
  const first = gl.COLOR_ATTACHMENT0,
    second = gl.COLOR_ATTACHMENT1
  function resize(width: number, height: number, targets: Resources3D) {
    function framebuffer() {
      const value = targets.keep(gl.createFramebuffer(), 0, (item) => gl.deleteFramebuffer(item))
      gl.bindFramebuffer(gl.FRAMEBUFFER, value)
      return value
    }
    function attach(slot: number, format: number, filter: number = gl.NEAREST) {
      const bytes = width * height * (format === gl.R16UI ? 2 : 4)
      const texture = targets.keep(gl.createTexture(), bytes, (item) => gl.deleteTexture(item))
      const target = gl.TEXTURE_2D
      gl.bindTexture(target, texture)
      gl.texStorage2D(target, 1, format, width, height)
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, target, texture, 0)
      return texture
    }
    const packed = framebuffer()
    attach(first, gl.RGBA8)
    const scene = framebuffer()
    const colour = attach(first, gl.RGBA8, gl.LINEAR)
    const depth = attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24)
    attach(second, gl.R16UI)
    function begin(background?: number[]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
      gl.viewport(0, 0, width, height)
      gl.drawBuffers([first, second])
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      if (!background) return draw
      gl.clearBufferfv(gl.COLOR, 0, background)
      gl.clearBufferuiv(gl.COLOR, 1, [0, 0, 0, 0])
      gl.clearBufferfv(gl.DEPTH, 0, [1])
      return draw
    }
    return {
      begin,
      read: () => readScene3D(gl, screen, width, height, scene, packed, depth),
      finish() {},
      present: () => screen(colour, null, gl.drawingBufferWidth, gl.drawingBufferHeight),
    }
  }
  function renderShadow(lights: Float32Array<ArrayBuffer>, solid: Command3D[]) {
    shadow.begin(lights)
    cast3D(solid, lights, true, draw)
  }
  return { upload, resize, canvas: gl.canvas, shadow: renderShadow }
}
