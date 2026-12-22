import type { BoneRowPool3D } from '../bone-rows/pool.ts'
import type { GraphicsBackend3D, LookUniforms3D, SurfaceFrame3D } from '../backend/backend.ts'
import type { Program3D, Geometry3D, Texture3D } from '../backend/batch.ts'
import { pack3D, write3D, unpack3D, points3D } from '../backend/backend.ts'

function compile(graphics: WebGL2RenderingContext, source: Program3D) {
  const program = graphics.createProgram()!
  function attach(kind: number, code: string) {
    const shader = graphics.createShader(kind)!
    try {
      graphics.shaderSource(shader, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + code)
      graphics.compileShader(shader)
      if (!graphics.getShaderParameter(shader, graphics.COMPILE_STATUS))
        throw new Error(graphics.getShaderInfoLog(shader) ?? 'Shader failed')
      graphics.attachShader(program, shader)
    } finally {
      graphics.deleteShader(shader)
    }
  }
  try {
    attach(graphics.VERTEX_SHADER, source.vertex)
    attach(graphics.FRAGMENT_SHADER, source.fragment)
    graphics.linkProgram(program)
    if (!graphics.getProgramParameter(program, graphics.LINK_STATUS))
      throw new Error(graphics.getProgramInfoLog(program) ?? 'Link failed')
    if (source.skinned) graphics.uniformBlockBinding(program, graphics.getUniformBlockIndex(program, 'BoneRows'), 0)
    return program
  } catch (error) {
    graphics.deleteProgram(program)
    throw error
  }
}
export function webgl2Backend3D(graphics: WebGL2RenderingContext, pool: BoneRowPool3D): GraphicsBackend3D {
  const { canvas, TEXTURE_2D: texture, FRAMEBUFFER: framebuffer } = graphics
  const { COLOR_ATTACHMENT0: first, COLOR_ATTACHMENT1: second } = graphics
  let scratch: WebGLFramebuffer | null = null
  const surfaces = graphics.createFramebuffer()
  const spare = graphics.createFramebuffer()
  const programs = new Map<Program3D, WebGLProgram>()
  const buffers = new Map<Geometry3D, WebGLBuffer>()
  const textures = new Map<Texture3D, WebGLTexture>()
  const attachments: WebGLTexture[] = []
  let width = 0
  let height = 0
  let colour: WebGLTexture, labelsTarget: WebGLTexture, depth: WebGLTexture
  graphics.disable(graphics.DITHER)
  graphics.disable(graphics.BLEND)
  function allocate(format: number, slot: number) {
    const target = graphics.createTexture()!
    attachments.push(target)
    graphics.bindTexture(texture, target)
    graphics.texStorage2D(texture, 1, format, width, height)
    graphics.texParameteri(texture, graphics.TEXTURE_MIN_FILTER, graphics.NEAREST)
    graphics.texParameteri(texture, graphics.TEXTURE_MAG_FILTER, graphics.NEAREST)
    graphics.framebufferTexture2D(framebuffer, slot, texture, target, 0)
    return target
  }
  function createProgram(source: Program3D) {
    if (!programs.has(source)) programs.set(source, compile(graphics, source))
    return source
  }
  createProgram(pack3D)
  createProgram(write3D)
  const skins = new Map<Geometry3D, WebGLBuffer>()
  function upload(data: Float32Array<ArrayBuffer>) {
    const buffer = graphics.createBuffer()
    graphics.bindBuffer(graphics.ARRAY_BUFFER, buffer)
    graphics.bufferData(graphics.ARRAY_BUFFER, data, graphics.STATIC_DRAW)
    return buffer
  }
  function createGeometry(geometry: Geometry3D) {
    buffers.set(geometry, upload(geometry.vertices))
    if (geometry.skin) skins.set(geometry, upload(geometry.skin))
    if (geometry.live)
      geometry.live.release = () => {
        for (const store of [buffers, skins]) {
          graphics.deleteBuffer(store.get(geometry)!)
          store.delete(geometry)
        }
        if (geometry.texture) {
          graphics.deleteTexture(textures.get(geometry.texture)!)
          textures.delete(geometry.texture)
        }
      }
    return geometry
  }
  const quad = createGeometry({ vertices: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) })
  function drawSurfaces({ program, background, draws }: SurfaceFrame3D) {
    pool.begin()
    graphics.bindFramebuffer(framebuffer, surfaces)
    graphics.enable(graphics.DEPTH_TEST)
    const writing = program.pass === 'write'
    graphics.depthFunc(writing ? graphics.ALWAYS : graphics.LESS)
    graphics.clearBufferfv(graphics.COLOR, 0, background)
    graphics.clearBufferuiv(graphics.COLOR, 1, [0, 0, 0, 0])
    graphics.clearBufferfv(graphics.DEPTH, 0, [1])
    if (writing) for (const index of [2, 3]) graphics.disableVertexAttribArray(index)
    batches(program, draws, writing)
  }
  function batches(program: Program3D, draws: SurfaceFrame3D['draws'], writing = false, fading = false) {
    for (const { geometry, uniforms, joints } of draws) {
      const original = geometry.program ?? program
      const expanded = geometry.splatTriangles
      const active = fading ? createProgram(original.faded!) : original
      const linked = programs.get(active)!
      graphics.useProgram(linked)
      if (fading) graphics.uniform1i(graphics.getUniformLocation(linked, 'sceneDepth'), 1)
      if (writing) graphics.uniform2f(graphics.getUniformLocation(linked, 'size'), width, height)
      else graphics.uniform4fv(graphics.getUniformLocation(linked, 'data[0]'), uniforms)
      if (joints) {
        graphics.bindBufferBase(graphics.UNIFORM_BUFFER, 0, pool.buffer(joints))
        graphics.bindBuffer(graphics.ARRAY_BUFFER, skins.get(geometry)!)
        for (const slot of [6, 7]) {
          graphics.enableVertexAttribArray(slot)
          graphics.vertexAttribDivisor(slot, active.pass === 'splat' && !expanded ? 1 : 0)
        }
        graphics.vertexAttribIPointer(6, 4, graphics.UNSIGNED_INT, 32, 0)
        graphics.vertexAttribPointer(7, 4, graphics.FLOAT, false, 32, 16)
      } else for (const slot of [6, 7]) graphics.disableVertexAttribArray(slot)
      graphics.bindBuffer(graphics.ARRAY_BUFFER, buffers.get(geometry)!)
      if (geometry.live?.dirty) {
        graphics.bufferSubData(graphics.ARRAY_BUFFER, 0, geometry.vertices)
        geometry.live.dirty = false
      }
      if (active.pass === 'splat') {
        const stride = expanded ? 72 : 64
        for (let index = 0; index < 5; index++) {
          graphics.enableVertexAttribArray(index)
          graphics.vertexAttribPointer(index, index === 4 ? 4 : 3, graphics.FLOAT, false, stride, index * 12)
          graphics.vertexAttribDivisor(index, expanded ? 0 : 1)
        }
        graphics.enableVertexAttribArray(5)
        if (expanded) {
          graphics.vertexAttribPointer(5, 2, graphics.FLOAT, false, 72, 64)
          graphics.drawArrays(graphics.TRIANGLES, 0, geometry.vertices.length / 18)
        } else {
          graphics.bindBuffer(graphics.ARRAY_BUFFER, buffers.get(quad)!)
          graphics.vertexAttribPointer(5, 2, graphics.FLOAT, false, 8, 0)
          graphics.drawArraysInstanced(graphics.TRIANGLE_STRIP, 0, 4, geometry.vertices.length / 16)
        }
        for (let index = 0; index < 5; index++) graphics.vertexAttribDivisor(index, 0)
        for (const slot of [4, 5]) graphics.disableVertexAttribArray(slot)
        continue
      }
      if (geometry.texture) graphics.bindTexture(texture, textures.get(geometry.texture)!)
      const stride = writing ? 6 : 11
      for (const [index, offset] of (writing ? [0, 3] : [0, 3, 6, 8]).entries()) {
        graphics.enableVertexAttribArray(index)
        graphics.vertexAttribPointer(index, index === 2 ? 2 : 3, graphics.FLOAT, false, stride * 4, offset * 4)
      }
      graphics.drawArrays(writing ? graphics.POINTS : graphics.TRIANGLES, 0, geometry.vertices.length / stride)
    }
  }
  function screen(program: Program3D, frame?: LookUniforms3D) {
    const packing = program.pass === 'pack'
    graphics.bindFramebuffer(framebuffer, packing ? spare : null)
    graphics.disable(graphics.DEPTH_TEST)
    for (const index of [0, 1, 2, 3]) graphics.disableVertexAttribArray(index)
    const linked = programs.get(program)!
    graphics.useProgram(linked)
    if (frame) {
      const location = (name: string) => graphics.getUniformLocation(linked, name)
      graphics.activeTexture(graphics.TEXTURE1)
      graphics.bindTexture(texture, depth)
      graphics.uniform1i(location('depthTarget'), 1)
      graphics.activeTexture(graphics.TEXTURE2)
      graphics.bindTexture(texture, labelsTarget)
      graphics.uniform1i(location('ownerTarget'), 2)
      graphics.activeTexture(graphics.TEXTURE0)
      graphics.uniform2i(location('frame.size'), width, height)
      graphics.uniform1f(location('frame.near'), frame.near)
      graphics.uniform1f(location('frame.far'), frame.far)
      const values = new Float32Array(64)
      if (frame.values) values.set(frame.values)
      graphics.uniform4fv(location('frame.values[0]'), values)
    }
    graphics.bindTexture(texture, packing ? depth : colour)
    graphics.drawArrays(graphics.TRIANGLES, 0, 3)
  }
  function bytes() {
    const result = new Uint8Array(width * height * 4)
    graphics.readPixels(0, 0, width, height, graphics.RGBA, graphics.UNSIGNED_BYTE, result)
    for (let row = 0; row < Math.floor(height / 2); row++) {
      const start = row * width * 4,
        end = (height - row - 1) * width * 4
      const saved = result.slice(start, start + width * 4)
      result.copyWithin(start, end, end + width * 4)
      result.set(saved, end)
    }
    return result
  }
  function resize(across: number, down: number) {
    if (width === across && height === down) return
    canvas.width = width = across
    canvas.height = height = down
    graphics.viewport(0, 0, width, height)
    graphics.deleteFramebuffer(scratch)
    scratch = null
    for (const target of attachments.splice(0)) graphics.deleteTexture(target)
    graphics.bindFramebuffer(framebuffer, surfaces)
    colour = allocate(graphics.RGBA8, first)
    labelsTarget = allocate(graphics.R16UI, second)
    depth = allocate(graphics.DEPTH_COMPONENT24, graphics.DEPTH_ATTACHMENT)
    graphics.drawBuffers([first, second])
    graphics.bindFramebuffer(framebuffer, spare)
    allocate(graphics.RGBA8, first)
  }
  return {
    name: 'webgl2',
    createGeometry,
    createProgram,
    createTexture(source) {
      const made = graphics.createTexture()!
      textures.set(source, made)
      graphics.bindTexture(texture, made)
      const { width: w, height: h, bytes: pixels } = source
      graphics.texImage2D(texture, 0, graphics.RGBA8, w, h, 0, graphics.RGBA, graphics.UNSIGNED_BYTE, pixels)
      graphics.texParameteri(texture, graphics.TEXTURE_MIN_FILTER, graphics.LINEAR)
      graphics.texParameteri(texture, graphics.TEXTURE_WRAP_S, source.wrapS ?? graphics.REPEAT)
      graphics.texParameteri(texture, graphics.TEXTURE_WRAP_T, source.wrapT ?? graphics.REPEAT)
      return source
    },
    resize,
    drawSurfaces,
    drawFaded(objects) {
      if (!objects.length) return
      if (!scratch) {
        scratch = graphics.createFramebuffer()
        graphics.bindFramebuffer(framebuffer, scratch)
        allocate(graphics.DEPTH24_STENCIL8, graphics.DEPTH_STENCIL_ATTACHMENT)
        graphics.framebufferTexture2D(framebuffer, first, texture, colour, 0)
      } else graphics.bindFramebuffer(framebuffer, scratch)
      graphics.activeTexture(graphics.TEXTURE1)
      graphics.bindTexture(texture, depth)
      graphics.activeTexture(graphics.TEXTURE0)
      graphics.enable(graphics.DEPTH_TEST)
      graphics.blendFunc(graphics.CONSTANT_ALPHA, graphics.ONE_MINUS_CONSTANT_ALPHA)
      // Consume the stencil bit on the first equal-depth fragment, including coplanar splats.
      graphics.stencilFunc(graphics.EQUAL, 1, 255)
      graphics.stencilOp(graphics.KEEP, graphics.KEEP, graphics.ZERO)
      for (const { program, draws, weight } of objects) {
        graphics.drawBuffers([graphics.NONE, graphics.NONE])
        graphics.colorMask(false, false, false, false)
        graphics.depthFunc(graphics.LESS)
        graphics.clearBufferfi(graphics.DEPTH_STENCIL, 0, 1, 1)
        batches(program, draws, false, true)
        graphics.drawBuffers([first, graphics.NONE])
        graphics.colorMask(true, true, true, true)
        graphics.depthFunc(graphics.EQUAL)
        graphics.depthMask(false)
        graphics.enable(graphics.STENCIL_TEST)
        graphics.enable(graphics.BLEND)
        graphics.blendColor(0, 0, 0, weight)
        batches(program, draws, false, true)
        graphics.disable(graphics.BLEND)
        graphics.disable(graphics.STENCIL_TEST)
        graphics.depthMask(true)
      }
    },
    drawLook: screen,
    async readFrame() {
      graphics.bindFramebuffer(framebuffer, null)
      return bytes()
    },
    async readTargets() {
      screen(pack3D)
      const distances = unpack3D(bytes())
      graphics.bindFramebuffer(framebuffer, surfaces)
      graphics.readBuffer(first)
      const colours = bytes()
      graphics.readBuffer(second)
      const labels = new Uint32Array(width * height * 4)
      graphics.readPixels(0, 0, width, height, graphics.RGBA_INTEGER, graphics.UNSIGNED_INT, labels)
      const owner = new Uint16Array(width * height)
      for (let row = 0; row < height; row++)
        for (let column = 0; column < width; column++)
          owner[row * width + column] = labels[((height - row - 1) * width + column) * 4]!
      return { width, height, colour: colours, depth: distances, owner }
    },
    writeTargets(targets) {
      resize(targets.width, targets.height)
      const geometry = createGeometry(points3D(targets))
      drawSurfaces({ program: write3D, background: [0, 0, 0, 1], draws: [{ geometry, uniforms: new Float32Array() }] })
      graphics.deleteBuffer(buffers.get(geometry)!)
      buffers.delete(geometry)
    },
    release() {
      pool.close()
      for (const buffer of skins.values()) graphics.deleteBuffer(buffer)
      for (const buffer of buffers.values()) graphics.deleteBuffer(buffer)
      for (const program of programs.values()) graphics.deleteProgram(program)
      for (const target of [...textures.values(), ...attachments]) graphics.deleteTexture(target)
      for (const target of [surfaces, scratch, spare]) graphics.deleteFramebuffer(target)
    },
  }
}
