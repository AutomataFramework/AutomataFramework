import { filterWGSL } from '../shadow-filter/filter.ts'
import { intersects3D } from '../light-clusters/bounds.ts'
import type { Vector3D } from '@automataframework/core'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import type { ModernTier3D } from '../render-graph/graph.ts'
import type { Resources3D } from '../frame-targets/resources.ts'
import { lights3D } from '../forward-lights/lights.ts'
import { lightingWGSL } from '../forward-lights/shader.ts'
import { gpuSky3D } from '../image-light/cube.ts'
import { clusters3D } from '../light-clusters/grid.ts'
import { pointView3D } from '../shadow-filter/matrices.ts'
import { attributes3D, type Shader3D, type Command3D } from '../pbr-shaders/vertices.ts'
import { headerWGSL, priorVisibilityWGSL } from '../pbr-shaders/high.ts'
import type { gpuVertices3D } from '../pbr-shaders/vertices.ts'
import type { gpuImages3D } from '../frame-targets/images.ts'
export function gpuLights3D(
  device: GPUDevice,
  resources: Resources3D,
  tier: ModernTier3D,
  settings: ModernSettings3D,
  vertices: ReturnType<typeof gpuVertices3D>,
  image: ReturnType<typeof gpuImages3D>,
) {
  const lights = lights3D(tier, settings)
  const { caps, slots } = lights
  const { shadowSize: size, cascades } = caps
  const layers = cascades + caps.atlases
  const depth = resources.keep(
    device.createTexture({
      size: [size, size, layers],
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
    size * size * layers * 4,
    (value) => value.destroy(),
  )
  const grid = clusters3D(device, resources, lights)
  const cube = gpuSky3D(device, resources, caps.cubeSize, lights.sun)
  const entries = [
    ...grid.entries,
    { binding: 2, resource: depth.createView({ dimension: '2d-array' }) },
    { binding: 3, resource: device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' }) },
    { binding: 4, resource: cube.view },
    {
      binding: 5,
      resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }),
    },
  ]
  const code = lightingWGSL(caps.lights, caps.specularOcclusion) + (caps.specularOcclusion ? priorVisibilityWGSL : '')
  const groups = new Map<GPURenderPipeline, GPUBindGroup>()
  function bind(pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, bindings = entries) {
    if (!groups.has(pipeline))
      groups.set(pipeline, device.createBindGroup({ layout: pipeline.getBindGroupLayout(1), entries: bindings }))
    pass.setBindGroup(1, groups.get(pipeline)!)
  }
  const pipelines = new Map<Shader3D, GPURenderPipeline>()
  const buffers = new Map<number, GPUBuffer[]>()
  const cursors = new Map<number, number>()
  function uniform(data: Float32Array<ArrayBuffer>) {
    const bytes = data.byteLength
    const pool = buffers.get(bytes) ?? []
    buffers.set(bytes, pool)
    const cursor = cursors.get(bytes) ?? 0
    cursors.set(bytes, cursor + 1)
    const buffer = (pool[cursor] ??= resources.keep(
      device.createBuffer({ size: bytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
      bytes,
      (value) => value.destroy(),
    ))
    device.queue.writeBuffer(buffer, 0, data)
    return { buffer }
  }
  function caster(command: Command3D) {
    const { shader, data, cloth } = command
    if (!pipelines.has(shader)) {
      const module = device.createShaderModule({ code: headerWGSL(false, true) + code + shader.wgsl })
      pipelines.set(
        shader,
        device.createRenderPipeline({
          layout: 'auto',
          vertex: { module, buffers: shader.layout.splats ? [] : [attributes3D(shader.layout)] },
          depthStencil: {
            format: 'depth24plus',
            depthWriteEnabled: true,
            depthCompare: 'less',
            depthBias: 1,
            depthBiasSlopeScale: 1,
          },
        }),
      )
    }
    const pipeline = pipelines.get(shader)!
    const pose = shader.layout.splats ? data.slice() : data
    if (shader.layout.splats) pose.set([1.7 / size, 1.7 / size], 69)
    const bindings: GPUBindGroupEntry[] = cloth
      ? [
          { binding: 0, resource: uniform(pose) },
          { binding: 3, resource: image(cloth) },
        ]
      : []
    if (command.rows) {
      const buffer = resources.bones().buffer(command.rows) as GPUBuffer
      bindings.push({ binding: 10, resource: { buffer } }, { binding: 11, resource: { buffer } })
    }
    const buffer = vertices(command.vertices, shader.layout.splats)
    if (shader.layout.splats) bindings.push({ binding: 8, resource: { buffer } })
    const count = command.vertices.length / shader.layout.widths.reduce((sum, width) => sum + width, 0)
    return (pass: GPURenderPassEncoder, view: GPUBufferBinding) => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [...bindings, { binding: 7, resource: view }],
        }),
      )
      if (!shader.layout.splats) pass.setVertexBuffer(0, buffer)
      pass.draw(shader.layout.splats ? count * 6 : count)
    }
  }
  function begin(encoder: GPUCommandEncoder, commands: Command3D[], eye: Vector3D) {
    cursors.clear()
    const matrices = lights.update(eye, cube.update)
    grid.begin(encoder)
    const draws = commands.map(caster)
    for (let layer = 0; layer < cascades + Math.ceil(slots.length / 4); layer++) {
      const view = depth.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 })
      const pass = encoder.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
      })
      function draw(matrix: Float32Array<ArrayBuffer>, batch = draws) {
        const binding = uniform(matrix)
        for (const submit of batch) submit(pass, binding)
      }
      if (layer < cascades) draw(matrices[layer]!)
      else
        for (const [index, point] of slots.entries()) {
          if (Math.floor(index / 4) !== layer - cascades) continue
          const nearby = draws.filter((_, i) => intersects3D(commands[i]!, point))
          for (let face = 0; face < 6; face++) {
            pass.setViewport((face * size) / 8, ((index % 4) * size) / 8, size / 8, size / 8, 0, 1)
            draw(pointView3D(point, face), nearby)
          }
        }
      pass.end()
    }
  }
  const waterLight = {
    code: `@group(1) @binding(0) var<uniform> lights:array<vec4f,${lights.data.length / 4}>;` + filterWGSL,
    bind: (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline) =>
      bind(
        pass,
        pipeline,
        entries.filter(({ binding }) => binding === 0 || binding === 2 || binding === 3),
      ),
  }
  return { code, bind, begin, waterLight }
}
declare const GPUBufferUsage: Record<'UNIFORM' | 'COPY_DST', number>
declare const GPUTextureUsage: Record<'TEXTURE_BINDING' | 'RENDER_ATTACHMENT', number>
