import { keeper3D } from '../bone-rows/lifetime.ts'
import { uniformPool3D } from '../webgpu-skin/uniforms.ts'
import type { BoneRowPool3D } from '../bone-rows/pool.ts'
import { pipeline } from '../webgpu-pipeline/pipeline.ts'
import { skinBuffers3D } from '../webgpu-skin/buffers.ts'
import {
  type GraphicsBackend3D,
  type LookUniforms3D,
  type Program3D,
  type Geometry3D,
  type Texture3D,
  type SurfaceFrame3D,
  type FadedFrame3D,
  pack3D,
  write3D,
  unpack3D,
  points3D,
} from '../backend/backend.ts'

const colourFormat = 'rgba8unorm'
const ownerFormat = 'r16uint'
const depthFormat = 'depth24plus'
function attachment(texture: GPUTexture, clearValue: GPUColor = [0, 0, 0, 0]): GPURenderPassColorAttachment {
  return { view: texture.createView(), loadOp: 'clear', storeOp: 'store', clearValue }
}

const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function webgpuBackend3D(
  context: GPUCanvasContext,
  device: GPUDevice,
  pool: BoneRowPool3D,
  account: (bytes: number) => void,
): GraphicsBackend3D {
  const { canvas } = context
  const { RENDER_ATTACHMENT, COPY_SRC, TEXTURE_BINDING, COPY_DST } = GPUTextureUsage
  context.configure({ device, format: colourFormat, usage: RENDER_ATTACHMENT | COPY_SRC })
  const programs = new Map<Program3D, GPURenderPipeline>()
  const buffers = new Map<Geometry3D, GPUBuffer>()
  const textures = new Map<Texture3D, GPUTexture>()
  const samplers = new Map<Texture3D, GPUSampler>()
  const skin = skinBuffers3D(device, GPUBufferUsage, pool)
  const resources = keeper3D(account)
  const uniforms = uniformPool3D(device, resources.keep)
  let width = 0,
    height = 0
  let colour: GPUTexture, owner: GPUTexture, depth: GPUTexture, packed: GPUTexture
  function target(format: GPUTextureFormat) {
    return device.createTexture({
      size: [width, height],
      format,
      usage: RENDER_ATTACHMENT | TEXTURE_BINDING | (format.startsWith('depth') ? 0 : COPY_SRC),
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
    if (geometry.live)
      geometry.live.release = () => {
        buffer.destroy()
        buffers.delete(geometry)
        if (geometry.skin) skin.release(geometry.skin)
        if (geometry.texture) {
          textures.get(geometry.texture)?.destroy()
          textures.delete(geometry.texture)
          samplers.delete(geometry.texture)
        }
      }
    return geometry
  }
  let scratch: GPUTexture | undefined
  const blends = new Map<Program3D, GPURenderPipeline>()
  function drawSurfaces(frame: SurfaceFrame3D | FadedFrame3D[number]) {
    uniforms.begin()
    if ('background' in frame) pool.begin()
    const { program, draws } = frame
    const weight = 'weight' in frame ? frame.weight : undefined
    const background = 'background' in frame ? frame.background : undefined
    if (weight !== undefined) scratch ??= target('depth24plus-stencil8')
    const encoder = device.createCommandEncoder()
    function passFor(mode?: 'depth' | 'blend') {
      const blending = mode === 'blend'
      const colours = [attachment(colour, background), attachment(owner)]
      if (blending) for (const item of colours) item.loadOp = 'load'
      const pass = encoder.beginRenderPass({
        colorAttachments: mode === 'depth' ? [] : colours,
        depthStencilAttachment: {
          view: (mode ? scratch! : depth).createView(),
          ...(mode && { stencilLoadOp: 'clear' as const, stencilStoreOp: 'discard' as const, stencilClearValue: 1 }),
          depthClearValue: 1,
          depthLoadOp: blending ? 'load' : 'clear',
          depthStoreOp: 'store',
        },
      })
      if (blending) {
        pass.setBlendConstant([weight!, weight!, weight!, weight!])
        pass.setStencilReference(1)
      }
      for (const draw of draws) {
        if (draw.geometry.live?.dirty) {
          device.queue.writeBuffer(buffers.get(draw.geometry)!, 0, draw.geometry.vertices)
          draw.geometry.live.dirty = false
        }
        const active = draw.geometry.program ?? program
        const source = mode ? active.faded! : active
        const cache = blending ? blends : programs
        if (!cache.has(source)) cache.set(source, pipeline(device, source, mode))
        const selected = cache.get(source)!
        pass.setPipeline(selected)
        const buffer = uniforms.write(draw.uniforms, draw.joints)
        const texture = draw.geometry.texture
        const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer } }]
        if (mode) entries.push({ binding: 4, resource: depth.createView() })
        if (draw.joints) entries.push(skin.bind(pass, draw.geometry.skin!, draw.joints))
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
    }
    if (weight === undefined) passFor()
    else {
      passFor('depth')
      passFor('blend')
    }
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
    scratch?.destroy()
    scratch = undefined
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
    drawFaded(objects) {
      for (const object of objects) drawSurfaces(object)
    },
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
      resources.close()
      pool.close()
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
declare const GPUMapMode: { READ: number }
