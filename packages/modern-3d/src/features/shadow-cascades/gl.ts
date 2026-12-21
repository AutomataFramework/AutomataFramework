import type { Vector3D } from '@automataframework/core'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import type { Resources3D } from '../frame-targets/resources.ts'
import { lights3D } from '../forward-lights/lights.ts'
import { glSky3D } from '../image-light/cube.ts'
import { headerGLSL } from '../pbr-shaders-low/low.ts'
import { link3D } from '../pbr-shaders-low/program.ts'
import type { Shader3D, Command3D, glVertices3D } from '../pbr-shaders/vertices.ts'
import type { glImages3D } from '../frame-targets/images.ts'
export function glLights3D(
  gl: WebGL2RenderingContext,
  resources: Resources3D,
  settings: ModernSettings3D,
  vertices: ReturnType<typeof glVertices3D>,
  image: ReturnType<typeof glImages3D>,
) {
  const lights = lights3D('low', settings)
  const size = lights.caps.shadowSize
  const cube = glSky3D(gl, resources, lights.sun)
  const target = gl.TEXTURE_2D
  const depth = resources.keep(gl.createTexture(), size * size * 4, (value) => gl.deleteTexture(value))
  const frame = resources.keep(gl.createFramebuffer(), 0, (value) => gl.deleteFramebuffer(value))
  gl.bindTexture(target, depth)
  gl.texStorage2D(target, 1, gl.DEPTH_COMPONENT24, size, size)
  gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, target, depth, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  const programs = new Map<Shader3D, WebGLProgram>()
  function begin(commands: Command3D[], eye: Vector3D) {
    const matrix = lights.update(eye, cube.update)[0]!
    matrix[14] = matrix[14]! * 2 - 1
    for (const i of [2, 6, 10]) matrix[i] = matrix[i]! * 2
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.viewport(0, 0, size, size)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.clearBufferfv(gl.DEPTH, 0, [1])
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1, 1)
    for (const { shader, vertices: points, data, cloth, rows } of commands) {
      if (!programs.has(shader))
        programs.set(shader, link3D(gl, resources, headerGLSL + shader.vertex, 'void main(){}'))
      const program = programs.get(shader)!
      gl.useProgram(program)
      if (rows) gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, resources.bones().buffer(rows))
      const uniforms = data.slice(0, 96)
      uniforms.set(matrix)
      if (shader.layout.splats) uniforms.set([1.7 / size, 1.7 / size], 69)
      gl.uniform4fv(gl.getUniformLocation(program, 'd[0]'), uniforms)
      if (cloth) {
        image(cloth, 1)
        gl.uniform1i(gl.getUniformLocation(program, 'offsets'), 1)
      }
      if (shader.layout.splats) gl.uniform1i(gl.getUniformLocation(program, 'splatData'), 6)
      vertices(points, shader.layout)
      const count = points.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
      gl.drawArrays(gl.TRIANGLES, 0, shader.layout.splats ? count * 6 : count)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(target, depth)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube.texture)
  }
  function bind(program: WebGLProgram) {
    gl.uniform4fv(gl.getUniformLocation(program, 'lights[0]'), lights.data)
    gl.uniform1i(gl.getUniformLocation(program, 'shadows'), 4)
    gl.uniform1i(gl.getUniformLocation(program, 'skyMap'), 5)
  }
  return { begin, bind }
}
