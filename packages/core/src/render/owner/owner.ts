import { globalValues } from './globals.ts'
import { ColorManagement, NoToneMapping, WebGPURenderer, type RenderTarget } from 'three/webgpu'
import { makeBuffer } from '../pictures/buffers.ts'
import { isDepth } from '../pictures/formats.ts'
import { programManager } from '../programs/manager.ts'
import { screenPass } from './screen.ts'
import { depthReader } from '../shaders/depth.ts'
import { renderTexture, targetGroups, targetSet } from '../pictures/targets.ts'
import { makeTexture } from '../pictures/textures.ts'
import type {
  GpuBuffer,
  GpuInfo,
  GpuTexture,
  RenderOwner,
  RenderOwnerOptions,
  TextureDescription,
} from '../contract/types.ts'

const ownership = Symbol('render owner')
type Canvas = (HTMLCanvasElement | OffscreenCanvas) & { [ownership]?: Promise<RenderOwner> | 'spent' }

function gpuInfo(renderer: WebGPURenderer): GpuInfo {
  if ('isWebGLBackend' in renderer.backend) {
    const gl = renderer.getContext() as unknown as WebGL2RenderingContext
    return {
      api: 'webgl2',
      name: String(gl.getParameter(gl.RENDERER)),
      limits: {
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxColourTargets: Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS), gl.getParameter(gl.MAX_COLOR_ATTACHMENTS)),
        storageBuffers: 0,
      },
      features: new Set(gl.getSupportedExtensions()),
    }
  }
  const { device } = renderer.backend as unknown as { device: GPUDevice }
  const { vendor, architecture, description } = device.adapterInfo
  const { maxTextureDimension2D, maxColorAttachments, maxStorageBuffersPerShaderStage } = device.limits
  return {
    api: 'webgpu',
    name: [vendor, architecture, description].filter(Boolean).join(' '),
    limits: {
      maxTextureSize: maxTextureDimension2D,
      maxColourTargets: maxColorAttachments,
      storageBuffers: maxStorageBuffersPerShaderStage,
    },
    features: device.features,
  }
}

const sum = (things: Iterable<{ bytes: number }>) => [...things].reduce((total, { bytes }) => total + bytes, 0)

async function open(canvas: Canvas, { api }: RenderOwnerOptions): Promise<RenderOwner> {
  // The switch belongs to the whole library. With it on, a tint given as 0x808080 is drawn as 55.
  ColorManagement.enabled = false
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias: false,
    alpha: false,
    depth: false,
    forceWebGL: api === 'webgl2',
  })
  // Equal spaces convert nothing at the end, and then the library needs no hidden target.
  renderer.outputColorSpace = ColorManagement.workingColorSpace
  renderer.toneMapping = NoToneMapping
  renderer.onDeviceLost = () => canvas.dispatchEvent(new Event('automata-device-lost'))
  await renderer.init()
  renderer.setClearColor(0x000000, 0)

  const gpu = gpuInfo(renderer)
  const globalUniforms = globalValues()
  const programs = programManager(renderer, gpu.api, globalUniforms.node)
  const groups = targetGroups(renderer)
  const textures = new Set<GpuTexture>()
  const buffers = new Set<GpuBuffer>()
  function texture(name: string, description: TextureDescription) {
    const made = makeTexture(name, description, (released) => {
      groups.release(released)
      textures.delete(released)
    })
    textures.add(made)
    return made
  }
  const targets = targetSet(texture, () => renderer.info.frame)

  const screen = screenPass(renderer)
  async function readDepth(depth: GpuTexture, pixel?: { x: number; y: number }) {
    const { width, height } = depth.description
    const packed = texture(depth.name + ' as bytes', { width, height, format: 'rgba8unorm', use: ['target', 'copy'] })
    const program = programs.program(depthReader, {}, { depth: { test: false, write: false } })
    screen.draw(program, groups.of([packed]), { picture: depth })
    try {
      return await read(packed, pixel)
    } finally {
      packed.destroy()
    }
  }
  async function read(picture: GpuTexture, pixel?: { x: number; y: number }): Promise<Uint8Array> {
    const { description, texture: source } = picture
    if (isDepth(description.format)) return readDepth(picture, pixel)
    const { width, height, use } = description
    renderer.initTexture(source)
    // The library reads a texture through a target, and a written picture has none.
    const values = await renderer.readRenderTargetPixelsAsync(
      { textures: [source] } as unknown as RenderTarget,
      pixel?.x ?? 0,
      pixel ? (gpu.api === 'webgl2' && use.includes('target') ? height - 1 - pixel.y : pixel.y) : 0,
      pixel ? 1 : width,
      pixel ? 1 : height,
    )
    const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength)
    // WebGL2 keeps a drawn picture bottom row first. A picture that was written keeps the order of its numbers.
    if (pixel || gpu.api === 'webgpu' || !use.includes('target')) return bytes
    const row = bytes.length / height
    const flipped = new Uint8Array(bytes.length)
    for (let line = 0; line < height; line++)
      flipped.set(bytes.subarray(line * row, (line + 1) * row), (height - 1 - line) * row)
    return flipped
  }

  async function end() {
    renderer.onDeviceLost = () => {}
    programs.destroy()
    targets.destroy()
    screen.destroy()
    for (const { destroy } of [...textures, ...buffers]) destroy()
    await renderer.dispose()
    // `dispose` leaves the context of a canvas that the caller gave, and a browser allows 16 of them. Lost before
    // `dispose` has ended, the context leaves it half done.
    if (gpu.api === 'webgl2')
      (renderer.getContext() as unknown as WebGL2RenderingContext).getExtension('WEBGL_lose_context')?.loseContext()
  }
  let ending: Promise<void> | undefined
  return {
    gpu,
    renderer,
    programs,
    globalUniforms,
    targets,
    texture,
    buffer(name, use, data, itemSize = 1) {
      const made = makeBuffer(name, use, data, itemSize, (released) => buffers.delete(released))
      buffers.add(made)
      return made
    },
    renderTexture: (name, description) => renderTexture(name, description, texture, read, groups),
    target: groups.of,
    read,
    bytes: () => ({ textures: sum(textures), buffers: sum(buffers) }),
    shutdown() {
      programs.shutdown()
      targets.destroy()
    },
    destroy() {
      // Replacing the opening promise also releases the canvas's reference to its owner.
      canvas[ownership] = 'spent'
      return (ending ??= end())
    },
  }
}

/**
 * Opens the `three` renderer of a canvas. Asking again for the same canvas gives the same object.
 * @param surface - Drawing surface to initialise.
 * @param options - Backend and resource settings.
 */
export async function openRenderOwner(
  surface: HTMLCanvasElement | OffscreenCanvas,
  options: RenderOwnerOptions = {},
): Promise<RenderOwner> {
  const canvas: Canvas = surface
  const held = canvas[ownership]
  if (held === 'spent')
    throw Error(
      'This canvas was used up by RenderOwner.destroy(). Use shutdown() for a canvas that is drawn on again, or make a new canvas.',
    )
  if (held) return held
  const opening = open(canvas, options)
  canvas[ownership] = opening
  try {
    return await opening
  } catch (error) {
    delete canvas[ownership]
    throw error
  }
}

/**
 * For the `stop` of a renderer key, which returns nothing. The canvas is used up at once, and a late failure is reported here.
 * @param owner - Rendering resources to destroy.
 */
export function stopRenderOwner(owner: RenderOwner) {
  owner.destroy().catch((error: unknown) => {
    // oxlint-disable-next-line no-console -- the caller has returned, so nobody else can hear of it
    console.error('The renderer of a canvas did not end cleanly.', error)
  })
}
