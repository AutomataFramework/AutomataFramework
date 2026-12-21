import { skyClear3D } from '../sun-sky/sky.ts'
import { glRead3D, glOwners3D, unpackDepth3D } from '../frame-targets/read.ts'
import type { Resources3D } from '../frame-targets/resources.ts'
import { glScreen3D, glTargets3D } from '../pbr-shaders-low/program.ts'
import { glDraw3D } from '../pbr-surface/draw.ts'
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
    const { scene, packed, colour, depth } = glTargets3D(gl, targets, width, height)
    function begin(
      commands: import('../pbr-shaders/vertices.ts').Command3D[],
      eye: import('@automataframework/core').Vector3D,
      data: Float32Array,
    ) {
      prepare(data)
      shadows(commands, eye)
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
      gl.viewport(0, 0, width, height)
      gl.drawBuffers([first, second])
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      gl.clearBufferfv(gl.COLOR, 0, skyClear3D(data, false))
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
        return { width, height, colour: pixels, owner: glOwners3D(gl, scene, width, height), depth: distances }
      },
      finish() {},
      present: () => screen(colour, null, gl.drawingBufferWidth, gl.drawingBufferHeight),
    }
  }
  return { upload, resize, canvas: gl.canvas }
}
