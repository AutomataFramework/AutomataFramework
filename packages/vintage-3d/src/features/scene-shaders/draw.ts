import { uniformPool3D } from '@automataframework/3d'
import { glShadow3D, gpuShadow3D } from '../sun-shadow/pass.ts'
import {
  glVertices3D,
  gpuVertices3D,
  glImages3D,
  gpuImages3D,
  attributes3D,
  still3D,
  white3D,
  type Resources3D,
} from '../geometry/resources.ts'
import { fragmentGLSL, headerGLSL, headerWGSL } from '../sun-shadow/headers.ts'
import type { Command3D, Shader3D } from './scene.ts'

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
export function glDraw3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const shadow = glShadow3D(gl, resources)
  const programs = new Map<Shader3D, WebGLProgram>()
  const vertices = glVertices3D(gl, resources),
    image = glImages3D(gl, resources)
  let bound: Command3D['environment']
  function draw({
    environment,
    shader,
    nearest,
    vertices: points,
    data,
    rows,
    image: source,
    cloth,
    figure,
    blend,
  }: Command3D) {
    let program = programs.get(shader)
    if (!program) {
      program = link3D(
        gl,
        resources,
        headerGLSL + shader.vertex,
        (shader.depthOnly ? '' : fragmentGLSL) + shader.fragment,
      )
      programs.set(shader, program)
    }
    gl.useProgram(program)
    if (rows) gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, resources.bones().buffer(rows))
    gl.uniform4fv(gl.getUniformLocation(program, 'd[0]'), data)
    image(cloth ?? still3D, 1)
    gl.uniform1i(gl.getUniformLocation(program, 'offsets'), 1)
    vertices(points, shader.layout)
    gl.depthMask(!blend)
    if (!shader.depthOnly) {
      image(source ?? white3D, 0)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR)
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        nearest ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR,
      )
      if (environment && bound !== environment) {
        image(environment, 3)
        bound = environment
      }
      gl.uniform1i(gl.getUniformLocation(program, 'environmentMap'), environment ? 3 : 1)
      shadow.bind(program, data)
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, blend ? gl.NONE : gl.COLOR_ATTACHMENT1])
    }
    if (blend || shader.layout.instances) {
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE_MINUS_SRC_ALPHA,
        blend || figure ? gl.ZERO : gl.ONE,
        blend ? gl.ONE_MINUS_SRC_ALPHA : gl.ZERO,
      )
    } else gl.disable(gl.BLEND)
    const count = points.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
    if (shader.layout.instances) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    else gl.drawArrays(gl.TRIANGLES, 0, count)
  }
  return {
    upload: vertices,
    draw,
    shadow,
    begin() {
      bound = undefined
    },
  }
}
const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function gpuDraw3D(device: GPUDevice, resources: Resources3D) {
  const vertices = gpuVertices3D(device, resources),
    image = gpuImages3D(device, resources)
  const shadow = gpuShadow3D(device, resources)
  const uniforms = uniformPool3D(device, resources.keep)
  const samplers = new Map<number, GPUSampler>()
  const programs = new Map<Shader3D, GPURenderPipeline[]>()
  let environmentView: GPUTextureView | undefined
  function draw(
    pass: GPURenderPassEncoder,
    {
      unlit,
      environment,
      shader,
      nearest,
      vertices: points,
      data,
      rows,
      image: source = white3D,
      cloth,
      figure,
      blend,
    }: Command3D,
  ) {
    const variants = programs.get(shader) ?? []
    programs.set(shader, variants)
    const variant = shader.layout.instances && !figure && !blend ? 2 : Number(blend)
    let pipeline = variants[variant]
    if (!pipeline) {
      const module = device.createShaderModule({ code: headerWGSL + shader.wgsl })
      pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, buffers: [attributes3D(shader.layout)] },
        primitive: { topology: shader.layout.instances ? 'triangle-strip' : 'triangle-list' },
        depthStencil: { format: 'depth24plus', depthWriteEnabled: !blend, depthCompare: 'less' },
        fragment: {
          module,
          targets: shader.depthOnly
            ? []
            : [
                {
                  format: 'rgba8unorm',
                  ...((blend || shader.layout.instances) && {
                    blend: {
                      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
                      alpha: {
                        srcFactor: blend || figure ? 'zero' : 'one',
                        dstFactor: blend ? 'one-minus-src-alpha' : 'zero',
                      },
                    },
                  }),
                },
                { format: 'r16uint', writeMask: blend ? 0 : GPUColorWrite.ALL },
              ],
        },
      })
      variants[variant] = pipeline
    }
    const buffer = uniforms.write(data, rows)
    const filter = nearest ? 'nearest' : 'linear'
    const key = (filter === 'nearest' ? -1 : 1) * ((source.wrapS ?? 10497) * 65536 + (source.wrapT ?? 10497))
    if (!samplers.has(key))
      samplers.set(
        key,
        device.createSampler({
          addressModeU: wrap(source.wrapS),
          addressModeV: wrap(source.wrapT),
          magFilter: filter,
          minFilter: filter,
          mipmapFilter: filter,
        }),
      )
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer } }]
    if (!shader.depthOnly) {
      if (environment && !environmentView) environmentView = image(environment)
      entries.push(...(unlit ? shadow.entries.slice(0, 1) : shadow.entries), {
        binding: 7,
        resource: environmentView ?? image(source),
      })
    }
    if (!shader.depthOnly && !shader.layout.instances)
      entries.push({ binding: 1, resource: image(source) }, { binding: 2, resource: samplers.get(key)! })
    if (rows) entries.push({ binding: 6, resource: { buffer: resources.bones().buffer(rows) as GPUBuffer } })
    if (cloth) entries.push({ binding: 3, resource: image(cloth) })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    pass.setVertexBuffer(0, vertices(points))
    const count = points.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
    if (shader.layout.instances) pass.draw(4, count)
    else pass.draw(count)
  }
  return {
    shadow,
    upload: vertices,
    draw,
    begin() {
      environmentView = undefined
      uniforms.begin()
    },
  }
}
declare const GPUColorWrite: { ALL: number }
