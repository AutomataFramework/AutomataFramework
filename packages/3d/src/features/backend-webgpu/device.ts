import { skinLayout3D, skinBuffers3D } from '../webgpu-skin/buffers.ts'
import {
  type GraphicsBackend3D,
  type LookUniforms3D,
  type Program3D,
  type Geometry3D,
  type Texture3D,
  type SurfaceFrame3D,
  drawFloats3D,
  pack3D,
  write3D,
  unpack3D,
  points3D,
} from '../backend/backend.ts'

const colourFormat = 'rgba8unorm'
const ownerFormat = 'r16uint'
const depthFormat = 'depth24plus'
function pipeline(device: GPUDevice, program: Program3D) {
  const module = device.createShaderModule({ code: program.wgsl })
  const writing = program.pass === 'write'
  const splat = program.pass === 'splat'
  const surfaces = splat || writing || program.pass === 'mesh'
  const layout: GPUVertexBufferLayout = {
    arrayStride: writing ? 24 : 44,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
    ],
  }
  if (splat) {
    layout.arrayStride = 64
    layout.stepMode = 'instance'
    layout.attributes = [0, 1, 2, 3, 4].map((shaderLocation) => ({
      shaderLocation,
      offset: 12 * shaderLocation,
      format: shaderLocation === 4 ? 'float32x4' : 'float32x3',
    }))
  } else if (!writing)
    layout.attributes = [
      ...layout.attributes,
      { shaderLocation: 2, offset: 24, format: 'float32x2' },
      { shaderLocation: 3, offset: 32, format: 'float32x3' },
    ]
  const targets: GPUColorTargetState[] = [{ format: colourFormat }]
  if (surfaces) targets.push({ format: ownerFormat })
  return device.createRenderPipeline({
    layout:
      program.pass === 'present'
        ? device.createPipelineLayout({
            bindGroupLayouts: [
              device.createBindGroupLayout({
                entries: [
                  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
                  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
                  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'uint' } },
                  { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
                ],
              }),
            ],
          })
        : 'auto',
    vertex: { module, buffers: program.skinned ? [layout, skinLayout3D(splat)] : surfaces ? [layout] : [] },
    fragment: { module, targets },
    primitive: { topology: splat ? 'triangle-strip' : writing ? 'point-list' : 'triangle-list' },
    ...(surfaces
      ? ({
          depthStencil: { format: depthFormat, depthWriteEnabled: true, depthCompare: writing ? 'always' : 'less' },
        } as const)
      : {}),
  })
}

function attachment(texture: GPUTexture, clearValue: GPUColor = [0, 0, 0, 0]): GPURenderPassColorAttachment {
  return { view: texture.createView(), loadOp: 'clear', storeOp: 'store', clearValue }
}

const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function webgpuBackend3D(context: GPUCanvasContext, device: GPUDevice): GraphicsBackend3D {
  const { canvas } = context
  const { RENDER_ATTACHMENT, COPY_SRC, TEXTURE_BINDING, COPY_DST } = GPUTextureUsage
  context.configure({ device, format: colourFormat, usage: RENDER_ATTACHMENT | COPY_SRC })
  const programs = new Map<Program3D, GPURenderPipeline>()
  const buffers = new Map<Geometry3D, GPUBuffer>()
  const textures = new Map<Texture3D, GPUTexture>()
  const samplers = new Map<Texture3D, GPUSampler>()
  const skin = skinBuffers3D(device, GPUBufferUsage)
  const uniforms: GPUBuffer[] = []
  let width = 0,
    height = 0
  let colour: GPUTexture, owner: GPUTexture, depth: GPUTexture, packed: GPUTexture
  function target(format: GPUTextureFormat) {
    return device.createTexture({
      size: [width, height],
      format,
      usage: RENDER_ATTACHMENT | TEXTURE_BINDING | (format === depthFormat ? 0 : COPY_SRC),
    })
  }
  function createProgram(source: Program3D) {
    if (!programs.has(source)) programs.set(source, pipeline(device, source))
    return source
  }
  createProgram(pack3D)
  createProgram(write3D)
  function createGeometry(geometry: Geometry3D) {
    const buffer = device.createBuffer({
      size: geometry.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    })
    device.queue.writeBuffer(buffer, 0, geometry.vertices)
    buffers.set(geometry, buffer)
    if (geometry.skin) skin.upload(geometry.skin)
    return geometry
  }
  function drawSurfaces({ program, background, draws }: SurfaceFrame3D) {
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [attachment(colour, background), attachment(owner)],
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    })
    for (const [index, draw] of draws.entries()) {
      const active = draw.geometry.program ?? program
      const selected = programs.get(active)!
      pass.setPipeline(selected)
      const buffer = (uniforms[index] ??= device.createBuffer({
        size: drawFloats3D * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }))
      device.queue.writeBuffer(buffer, 0, draw.uniforms)
      const texture = draw.geometry.texture
      const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer } }]
      if (draw.joints) entries.push(skin.bind(pass, index, draw.geometry.skin!, draw.joints))
      if (texture)
        entries.push(
          { binding: 1, resource: textures.get(texture)!.createView() },
          { binding: 2, resource: samplers.get(texture)! },
        )
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: selected.getBindGroupLayout(0),
          entries,
        }),
      )
      pass.setVertexBuffer(0, buffers.get(draw.geometry)!)
      if (active.pass === 'splat') pass.draw(4, draw.geometry.vertices.length / 16)
      else pass.draw(draw.geometry.vertices.length / (program.pass === 'write' ? 6 : 11))
    }
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  const data = new Float32Array(68)
  const frameBuffer = device.createBuffer({
    size: data.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })
  function screen(program: Program3D, frame?: LookUniforms3D) {
    const packing = program.pass === 'pack'
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [attachment(packing ? packed : context.getCurrentTexture())],
    })
    const selected = programs.get(program)!
    pass.setPipeline(selected)
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: (packing ? depth : colour).createView() }]
    if (frame) {
      new Int32Array(data.buffer, 0, 2).set([width, height])
      data.set([frame.near, frame.far], 2)
      data.fill(0, 4)
      if (frame.values) data.set(frame.values, 4)
      device.queue.writeBuffer(frameBuffer, 0, data)
      entries.push(
        { binding: 1, resource: depth.createView() },
        { binding: 2, resource: owner.createView() },
        { binding: 3, resource: { buffer: frameBuffer } },
      )
    }
    pass.setBindGroup(0, device.createBindGroup({ layout: selected.getBindGroupLayout(0), entries }))
    pass.draw(3)
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  async function read(texture: GPUTexture) {
    const stride = texture.width * (texture.format === ownerFormat ? 2 : 4)
    const rows = texture.height
    const bytesPerRow = Math.ceil(stride / 256) * 256
    const buffer = device.createBuffer({
      size: bytesPerRow * rows,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    })
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow }, [texture.width, rows])
    device.queue.submit([encoder.finish()])
    try {
      await buffer.mapAsync(GPUMapMode.READ)
      const mapped = new Uint8Array(buffer.getMappedRange())
      const result = new Uint8Array(stride * rows)
      for (let row = 0; row < rows; row++)
        result.set(mapped.subarray(row * bytesPerRow, row * bytesPerRow + stride), row * stride)
      return result
    } finally {
      buffer.destroy()
    }
  }
  function resize(across: number, down: number) {
    if (width === across && height === down) return
    for (const previous of [colour, depth, owner, packed]) previous?.destroy()
    canvas.width = width = across
    canvas.height = height = down
    colour = target(colourFormat)
    owner = target(ownerFormat)
    depth = target(depthFormat)
    packed = target(colourFormat)
  }
  return {
    name: 'webgpu',
    createProgram,
    createGeometry,
    createTexture(source) {
      const texture = device.createTexture({
        size: [source.width, source.height],
        format: colourFormat,
        usage: TEXTURE_BINDING | COPY_DST,
      })
      device.queue.writeTexture({ texture }, source.bytes, { bytesPerRow: source.width * 4 }, [
        source.width,
        source.height,
      ])
      const handle = { ...source }
      textures.set(handle, texture)
      samplers.set(
        handle,
        device.createSampler({
          magFilter: 'linear',
          minFilter: 'linear',
          addressModeU: wrap(source.wrapS),
          addressModeV: wrap(source.wrapT),
        }),
      )
      return handle
    },
    resize,
    drawSurfaces,
    drawLook: screen,
    readFrame: () => read(context.getCurrentTexture()),
    async readTargets() {
      screen(pack3D)
      const size = { width, height }
      const [bytes, distances, labels] = await Promise.all([read(colour), read(packed), read(owner)])
      return { ...size, colour: bytes, owner: new Uint16Array(labels.buffer), depth: unpack3D(distances) }
    },
    writeTargets(targets) {
      resize(targets.width, targets.height)
      const geometry = createGeometry(points3D(targets))
      drawSurfaces({
        program: write3D,
        background: [0, 0, 0, 1],
        draws: [{ geometry, uniforms: new Float32Array([width, height]) }],
      })
      buffers.get(geometry)!.destroy()
      buffers.delete(geometry)
    },
    release() {
      for (const texture of textures.values()) texture.destroy()
      textures.clear()
      samplers.clear()
      context.unconfigure()
      device.destroy()
    },
  }
}

// The DOM library supplies the device types but omits these runtime namespaces.
declare const GPUTextureUsage: Record<'RENDER_ATTACHMENT' | 'COPY_SRC' | 'TEXTURE_BINDING' | 'COPY_DST', number>
declare const GPUBufferUsage: Record<'VERTEX' | 'COPY_DST' | 'UNIFORM' | 'MAP_READ', number>
declare const GPUShaderStage: Record<'FRAGMENT', number>
declare const GPUMapMode: { READ: number }
