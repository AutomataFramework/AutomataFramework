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
  return program
}
export function glDraw3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const shadow = glShadow3D(gl, resources)
  const programs = new Map<Shader3D, WebGLProgram>()
  const vertices = glVertices3D(gl, resources),
    image = glImages3D(gl, resources)
  function draw({ shader, vertices: points, data, image: source, cloth, figure, blend, mask, fitted }: Command3D) {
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
    gl.uniform4fv(gl.getUniformLocation(program, 'd[0]'), data)
    image(cloth ?? still3D, 1)
    gl.uniform1i(gl.getUniformLocation(program, 'offsets'), 1)
    vertices(points, shader.layout)
    gl.depthMask(!blend)
    if (mask && !shader.depthOnly) {
      gl.enable(gl.STENCIL_TEST)
      gl.stencilFunc(fitted ? gl.EQUAL : gl.ALWAYS, mask, 255)
      gl.stencilOp(gl.KEEP, gl.KEEP, fitted ? gl.KEEP : gl.REPLACE)
    }
    if (!shader.depthOnly) {
      image(source ?? white3D, 0)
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
    if (mask) gl.disable(gl.STENCIL_TEST)
  }
  return { upload: vertices, draw, shadow }
}
const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function gpuDraw3D(device: GPUDevice, resources: Resources3D) {
  const vertices = gpuVertices3D(device, resources),
    image = gpuImages3D(device, resources)
  const shadow = gpuShadow3D(device, resources)
  const uniforms: GPUBuffer[] = []
  const samplers = new Map<number, GPUSampler>()
  const programs = new Map<Shader3D, GPURenderPipeline[]>()
  let index = 0
  function draw(
    pass: GPURenderPassEncoder,
    { shader, vertices: points, data, image: source = white3D, cloth, figure, blend, mask, fitted }: Command3D,
  ) {
    const variants = programs.get(shader) ?? []
    programs.set(shader, variants)
    const stencil = mask && !shader.depthOnly ? mask : 0
    const variant = stencil ? (fitted ? 4 : 3) : shader.layout.instances && !figure && !blend ? 2 : Number(blend)
    let pipeline = variants[variant]
    if (!pipeline) {
      const module = device.createShaderModule({ code: headerWGSL + shader.wgsl })
      pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, buffers: [attributes3D(shader.layout)] },
        primitive: { topology: shader.layout.instances ? 'triangle-strip' : 'triangle-list' },
        depthStencil: {
          format: shader.depthOnly ? 'depth24plus' : 'depth24plus-stencil8',
          depthWriteEnabled: !blend,
          depthCompare: 'less',
          ...(stencil
            ? {
                stencilFront: { compare: fitted ? 'equal' : 'always', passOp: fitted ? 'keep' : 'replace' },
                stencilBack: { compare: fitted ? 'equal' : 'always', passOp: fitted ? 'keep' : 'replace' },
              }
            : {}),
        },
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
    const buffer = (uniforms[index++] ??= resources.keep(
      device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
      data.byteLength,
      (value) => value.destroy(),
    ))
    device.queue.writeBuffer(buffer, 0, data)
    const key = (source.wrapS ?? 10497) * 65536 + (source.wrapT ?? 10497)
    if (!samplers.has(key))
      samplers.set(
        key,
        device.createSampler({
          addressModeU: wrap(source.wrapS),
          addressModeV: wrap(source.wrapT),
          magFilter: 'linear',
          minFilter: 'linear',
          mipmapFilter: 'linear',
        }),
      )
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer } }]
    if (!shader.depthOnly) entries.push(...shadow.entries)
    if (!shader.depthOnly && !shader.layout.instances)
      entries.push({ binding: 1, resource: image(source) }, { binding: 2, resource: samplers.get(key)! })
    if (cloth) entries.push({ binding: 3, resource: image(cloth) })
    if (stencil) pass.setStencilReference(stencil)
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
      index = 0
    },
  }
}
declare const GPUBufferUsage: Record<'COPY_DST' | 'UNIFORM', number>
declare const GPUColorWrite: { ALL: number }
