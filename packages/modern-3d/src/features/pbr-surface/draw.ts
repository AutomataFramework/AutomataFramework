import { glVertices3D, gpuVertices3D, attributes3D, type Command3D, type Shader3D } from '../pbr-shaders/vertices.ts'
import { still3D, white3D, type Resources3D } from '../frame-targets/resources.ts'
import { glImages3D, gpuImages3D, normal3D } from '../frame-targets/images.ts'
import { headerGLSL, fragmentGLSL } from '../pbr-shaders-low/low.ts'
import { headerWGSL } from '../pbr-shaders/high.ts'
import { link3D } from '../pbr-shaders-low/program.ts'
import { glLights3D } from '../shadow-cascades/gl.ts'
import { gpuLights3D } from '../shadow-cascades/gpu.ts'
import { lightingGLSL } from '../forward-lights/shader.ts'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import type { ModernTier3D } from '../render-graph/graph.ts'
export function glDraw3D(gl: WebGL2RenderingContext, resources: Resources3D, settings: ModernSettings3D) {
  let film: Float32Array
  const programs = new Map<Shader3D, WebGLProgram>()
  const vertices = glVertices3D(gl, resources),
    image = glImages3D(gl, resources)
  const lights = glLights3D(gl, resources, settings, vertices, image)
  function draw({ shader, vertices: points, data, rows, image: source, cloth, normal, atlas, blend }: Command3D) {
    let program = programs.get(shader)
    if (!program) {
      program = link3D(gl, resources, headerGLSL + shader.vertex, fragmentGLSL + lightingGLSL + shader.fragment)
      programs.set(shader, program)
    }
    gl.useProgram(program)
    if (rows) gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, resources.bones().buffer(rows))
    lights.bind(program)
    gl.uniform4fv(gl.getUniformLocation(program, 'film[0]'), film)
    gl.uniform4fv(gl.getUniformLocation(program, 'd[0]'), data.subarray(0, 96))
    gl.uniform4fv(gl.getUniformLocation(program, 'drawData[0]'), data.subarray(0, 80))
    image(cloth ?? still3D, 1)
    gl.uniform1i(gl.getUniformLocation(program, 'offsets'), 1)
    if (shader.layout.splats) gl.uniform1i(gl.getUniformLocation(program, 'splatData'), 6)
    vertices(points, shader.layout)
    gl.depthMask(!blend)
    if (atlas) {
      image(atlas, 2)
      gl.uniform1i(gl.getUniformLocation(program, 'atlas'), 2)
      image(normal ?? normal3D, 3)
      gl.uniform1i(gl.getUniformLocation(program, 'bumps'), 3)
    }
    image(source ?? white3D, 0, settings.textureFilter === 'nearest')
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, blend ? gl.NONE : gl.COLOR_ATTACHMENT1])
    if (blend || shader.layout.splats) {
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, blend ? gl.ONE_MINUS_SRC_ALPHA : gl.ZERO)
    } else gl.disable(gl.BLEND)
    const count = points.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
    gl.drawArrays(gl.TRIANGLES, 0, shader.layout.splats ? count * 6 : count)
  }
  return {
    upload: vertices,
    draw,
    shadows: lights.begin,
    begin(data: Float32Array) {
      film = data
    },
  }
}
const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function gpuDraw3D(
  device: GPUDevice,
  resources: Resources3D,
  film: GPUBuffer,
  hdr: boolean,
  tier: ModernTier3D,
  settings: ModernSettings3D,
) {
  const vertices = gpuVertices3D(device, resources),
    image = gpuImages3D(device, resources)
  const lights = gpuLights3D(device, resources, tier, settings, vertices, image)

  const atlasSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
  const uniforms: GPUBuffer[] = []
  const samplers = new Map<number, GPUSampler>()
  const programs = new Map<Shader3D, GPURenderPipeline[]>()
  let visibility: GPUTexture | undefined
  let index = 0
  function draw(pass: GPURenderPassEncoder, command: Command3D) {
    const { shader, vertices: points, data, rows, cloth, prior, normal, atlas, figure, blend } = command
    const source: NonNullable<Command3D['image']> = command.image ?? white3D
    const variants = programs.get(shader) ?? []
    programs.set(shader, variants)
    const variant = shader.layout.splats && !figure && !blend ? 2 : Number(blend)
    let pipeline = variants[variant]
    if (!pipeline) {
      const module = device.createShaderModule({ code: headerWGSL(hdr) + lights.code + shader.wgsl })
      pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, buffers: shader.layout.splats ? [] : [attributes3D(shader.layout)] },
        depthStencil: { format: 'depth24plus', depthWriteEnabled: !blend, depthCompare: 'less' },
        fragment: {
          module,
          targets: [
            {
              format: hdr ? 'rgba16float' : 'rgba8unorm',
              ...((blend || shader.layout.splats) && {
                blend: {
                  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
                  alpha: {
                    srcFactor: blend || figure ? 'zero' : 'one',
                    dstFactor: blend ? 'one-minus-src-alpha' : 'zero',
                  },
                },
              }),
            },
            ...(hdr ? [{ format: 'rg16float' as const }, { format: 'rgba8unorm' as const }] : []),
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
    const filter = settings.textureFilter === 'nearest' ? 'nearest' : 'linear'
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
    const entries: GPUBindGroupEntry[] = [
      { binding: 0, resource: { buffer } },
      { binding: 9, resource: { buffer: film } },
    ]
    if (visibility) entries.push({ binding: 12, resource: visibility.createView() })
    if (atlas)
      entries.push(
        { binding: 4, resource: image(atlas) },
        { binding: 5, resource: image(normal ?? normal3D) },
        { binding: 6, resource: atlasSampler },
      )
    if (!shader.layout.splats)
      entries.push({ binding: 1, resource: image(source) }, { binding: 2, resource: samplers.get(key)! })
    if (rows) {
      const bones = resources.bones()
      entries.push({ binding: 10, resource: { buffer: bones.buffer(rows) as GPUBuffer } })
      entries.push({ binding: 11, resource: { buffer: bones.buffer(prior ?? rows) as GPUBuffer } })
    }
    if (cloth) entries.push({ binding: 3, resource: image(cloth) })
    if (shader.layout.splats) entries.push({ binding: 8, resource: { buffer: vertices(points, true) } })
    pass.setPipeline(pipeline)
    lights.bind(pass, pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    if (!shader.layout.splats) pass.setVertexBuffer(0, vertices(points))
    const count = points.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
    pass.draw(shader.layout.splats ? count * 6 : count)
  }
  return {
    upload: vertices,
    draw,
    shadows: lights.begin,
    waterLight: lights.waterLight,
    begin(previous?: GPUTexture) {
      visibility = previous
      index = 0
    },
  }
}
declare const GPUBufferUsage: Record<'COPY_DST' | 'UNIFORM', number>
declare const GPUColorWrite: { ALL: number }
