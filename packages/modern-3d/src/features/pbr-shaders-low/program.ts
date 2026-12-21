import { fxaa3D } from '../fxaa/edges.ts'
import type { Resources3D } from '../frame-targets/resources.ts'
export function link3D(gl: WebGL2RenderingContext, resources: Resources3D, vertex: string, fragment: string) {
  const program = resources.keep(gl.createProgram(), 0, (value) => gl.deleteProgram(value))
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, '#version 300 es\nprecision highp float; precision highp int;\n' + source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)!)
  }
  attach(gl.VERTEX_SHADER, vertex)
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)!)
  const bones = gl.getUniformBlockIndex(program, 'BoneRows')
  if (bones !== gl.INVALID_INDEX) gl.uniformBlockBinding(program, bones, 0)
  return program
}
export function glScreen3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const program = link3D(
    gl,
    resources,
    `
 out vec2 uv;
 void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(uv*2.-1.,0.,1.);}`,
    `
 in vec2 uv;uniform highp sampler2D image;uniform bool depth;out vec4 colour;
 ${fxaa3D(true)}
 void main(){vec4 c=texture(image,uv);uint z=uint(round(c.r*16777215.));
 colour=depth?vec4(uvec4(z&255u,(z>>8)&255u,z>>16,255u))/255.:vec4(smoothEdge(uv),1.);}`,
  )
  return (image: WebGLTexture, to: WebGLFramebuffer | null, width: number, height: number, depth = false) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to)
    gl.viewport(0, 0, width, height)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(program)
    gl.uniform1i(gl.getUniformLocation(program, 'depth'), Number(depth))
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, image)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
export function glTargets3D(gl: WebGL2RenderingContext, targets: Resources3D, width: number, height: number) {
  const first = gl.COLOR_ATTACHMENT0,
    second = gl.COLOR_ATTACHMENT1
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

  return { scene, packed, colour, depth }
}
