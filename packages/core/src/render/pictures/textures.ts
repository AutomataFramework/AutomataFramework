import {
  ClampToEdgeWrapping,
  CubeTexture,
  DataArrayTexture,
  DataTexture,
  DepthTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  NearestMipmapNearestFilter,
  RenderTarget,
  RepeatWrapping,
  StorageTexture,
  Storage3DTexture,
  type Texture,
} from 'three/webgpu'
import { formats, isDepth, textureBytes } from './formats.ts'
import type { GpuNumbers, GpuTexture, TextureDescription } from '../contract/types.ts'

const filters = {
  linear: [LinearFilter, LinearMipmapLinearFilter],
  nearest: [NearestFilter, NearestMipmapNearestFilter],
} as const
const wraps = { clamp: ClampToEdgeWrapping, repeat: RepeatWrapping }

type Image = {
  data: Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Float32Array<ArrayBuffer>
  width: number
  height: number
}

function images({ width, height, format, layers, mipLevels = 1 }: TextureDescription) {
  if (isDepth(format)) throw Error(`A picture in ${format} is drawn. Give its use as "target".`)
  const numbers = format === 'rgba8unorm' ? Uint8Array : format === 'rgba32float' ? Float32Array : Uint16Array
  return Array.from({ length: mipLevels }, (_, level): Image => {
    const size = { width: Math.max(1, width >> level), height: Math.max(1, height >> level) }
    const length = (size.width * size.height * formats[format].bytes * (layers ?? 1)) / numbers.BYTES_PER_ELEMENT
    return { data: new numbers(length), ...size }
  })
}

export function makeTexture(
  name: string,
  description: TextureDescription & { renderTarget?: RenderTarget },
  released: (texture: GpuTexture) => void,
): GpuTexture {
  const {
    renderTarget,
    width,
    height,
    format,
    shape = 'flat',
    mipLevels = 1,
    layers = 1,
    use,
    filter = 'nearest',
    wrap = 'clamp',
  } = description
  let texture: Texture
  let places: Image[][] | undefined
  if (renderTarget) texture = renderTarget.texture
  else if (use.includes('target')) {
    if (shape !== 'flat' || mipLevels !== 1) throw Error('A picture that is drawn is flat and has one size.')
    texture = isDepth(format)
      ? new DepthTexture(width, height, formats[format].type)
      : new RenderTarget(width, height, { depthBuffer: false }).texture
  } else if (use.includes('storage')) {
    texture = layers > 1 ? new Storage3DTexture(width, height, layers) : new StorageTexture(width, height)
  } else {
    // The library uploads whole images, so retain the pixels between partial writes.
    if (shape === 'array' && mipLevels > 1) throw Error('Array textures cannot have mipLevels.')
    const faces = Array.from({ length: shape === 'cube' ? 6 : 1 }, () => images(description))
    places = faces
    if (shape === 'cube') {
      const sides = (level: number) =>
        faces.map((levels) => {
          const { data, width: across, height: down } = levels[level]!
          // The WebGL2 cube uploader reads mip dimensions from the pixel array.
          Object.assign(data, { width: across, height: down })
          return new DataTexture(data, across, down)
        })
      texture = new CubeTexture(sides(0) as never)
      texture.mipmaps = Array.from({ length: mipLevels - 1 }, (_, level) => ({ images: sides(level + 1) })) as never
    } else {
      const levels = faces[0]!
      const { data } = levels[0]!
      texture =
        shape === 'array' ? new DataArrayTexture(data, width, height, layers) : new DataTexture(data, width, height)
      if (mipLevels > 1) texture.mipmaps = levels as never
    }
  }
  const [magFilter, mipFilter] = filters[filter]
  Object.assign(texture, {
    name,
    format: formats[format].format,
    type: formats[format].type,
    generateMipmaps: false,
    magFilter,
    minFilter: mipLevels > 1 ? mipFilter : magFilter,
    wrapS: wraps[description.wrapS ?? wrap],
    wrapT: wraps[description.wrapT ?? wrap],
    flipY: false,
    unpackAlignment: 1,
  })
  // Unwritten texels read as zero, on both backends.
  if (places) texture.needsUpdate = true

  function writeNumbers(pixels: GpuNumbers, { data }: Image, layer: number) {
    const size = data.byteLength / (shape === 'array' ? layers : 1)
    if (pixels.byteLength !== size) throw Error(`"${name}" takes ${size} bytes here and got ${pixels.byteLength}.`)
    const bytes = new Uint8Array(data.buffer)
    bytes.set(new Uint8Array(pixels.buffer, pixels.byteOffset, size), shape === 'array' ? layer * size : 0)
  }
  const result: GpuTexture = {
    name,
    description,
    bytes: textureBytes(description),
    texture,
    write(pixels, { layer = 0, mipLevel = 0 } = {}) {
      if (!places)
        throw Error(`"${name}" is drawn by the GPU. Only a picture with neither "target" nor "storage" is written.`)
      const image = places[shape === 'cube' ? layer : 0]?.[mipLevel]
      if (!Number.isInteger(layer) || layer < 0 || !image || layer >= (shape === 'cube' ? 6 : layers))
        throw Error(`"${name}" has no layer ${layer} with mip level ${mipLevel}.`)
      if (ArrayBuffer.isView(pixels)) writeNumbers(pixels, image, layer)
      else {
        if (shape !== 'flat' || mipLevels !== 1) throw Error(`"${name}" requires a flat, single-level ImageBitmap.`)
        // The library uploads a bitmap by another path than numbers, and chooses it by this flag.
        Object.assign(texture, { isDataTexture: false, image: pixels })
      }
      texture.needsUpdate = true
    },
    destroy() {
      const resource = texture.renderTarget ?? texture
      resource.dispose()
      released(result)
    },
  }
  return result
}
