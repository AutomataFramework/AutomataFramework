import { glRead3D } from '../frame-targets/read.ts'
import type { Resources3D } from '../frame-targets/resources.ts'
import { glScreen3D } from '../pbr-shaders-low/program.ts'
import { glDraw3D } from '../pbr-surface/draw.ts'
import { unpackDepth3D } from '../frame-targets/read.ts'
export function glPipeline3D(
  gl: WebGL2RenderingContext,
  resources: Resources3D,
  settings: import('../material-settings/settings.ts').ModernSettings3D,
) {
  const screen = glScreen3D(gl, resources)
  const { upload, draw, shadows, begin: prepare } = glDraw3D(gl, resources, settings)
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

    function begin(
      commands: import('../pbr-shaders/vertices.ts').Command3D[],
      eye: import('@automataframework/core').Vector3D,
      data: Float32Array,
    ) {
      prepare(data)
      shadows(commands, eye)
      const background = [0.84, 0.9, 0.95, 1]
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
      gl.viewport(0, 0, width, height)
      gl.drawBuffers([first, second])
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      gl.clearBufferfv(gl.COLOR, 0, background)
      gl.clearBufferuiv(gl.COLOR, 1, [0, 0, 0, 0])
      gl.clearBufferfv(gl.DEPTH, 0, [1])
      return draw
    }
    return {
      begin,
      async read() {
        screen(depth, packed, width, height, true)
        const distances = unpackDepth3D(glRead3D(gl, width, height))
        screen(colour, packed, width, height)
        const pixels = glRead3D(gl, width, height)
        gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
        gl.readBuffer(gl.COLOR_ATTACHMENT1)
        const labels = new Uint32Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA_INTEGER, gl.UNSIGNED_INT, labels)
        const values = new Uint16Array(width * height)
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) values[y * width + x] = labels[((height - y - 1) * width + x) * 4]!
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        return { width, height, colour: pixels, owner: values, depth: distances }
      },
      finish() {},
      present: () => screen(colour, null, gl.drawingBufferWidth, gl.drawingBufferHeight),
    }
  }
  return { upload, resize, canvas: gl.canvas }
}
