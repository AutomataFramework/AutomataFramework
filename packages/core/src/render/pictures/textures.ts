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

type Image = { data: ArrayBufferView | null; width: number; height: number; depth?: number }
const numbersOf = {
  rgba8unorm: Uint8Array,
  rgba16float: Uint16Array,
  rg16float: Uint16Array,
  rgba32float: Float32Array,
}

function images({ width, height, format, layers, mipLevels = 1 }: TextureDescription) {
  if (isDepth(format)) throw Error(`A picture in ${format} is drawn. Give its use as "target".`)
  const numbers = numbersOf[format as keyof typeof numbersOf]
  return Array.from({ length: mipLevels }, (_, level): Image => {
    const size = { width: Math.max(1, width >> level), height: Math.max(1, height >> level) }
    const length =
      (textureBytes({ width: size.width, height: size.height, format, use: [] }) * (layers ?? 1)) /
      numbers.BYTES_PER_ELEMENT
    return { data: new numbers(length), ...size, ...(layers && { depth: layers }) }
  })
}

/** The library uploads a whole picture at once, so each level and layer keeps its numbers for the next upload. */
function picture(description: TextureDescription) {
  const { width, height, shape = 'flat', layers = 1, mipLevels = 1 } = description
  if (shape === 'array') {
    if (mipLevels > 1) throw Error('An array of pictures has one size. Leave out mipLevels.')
    const levels = images({ ...description, layers })
    const texture = new DataArrayTexture(null, width, height, layers)
    texture.image = levels[0] as typeof texture.image
    return { texture, places: [levels] }
  }
  if (shape === 'cube') {
    const places = Array.from({ length: 6 }, () => images(description))
    const sides = (level: number) =>
      places.map((levels) => {
        const { data, width: across, height: down } = levels[level]!
        // The WebGL2 cube uploader reads mip dimensions from the pixel array.
        if (data) Object.assign(data, { width: across, height: down })
        return Object.assign(new DataTexture(null, across, down), { image: { data, width: across, height: down } })
      })
    const texture = new CubeTexture(sides(0) as never)
    texture.mipmaps = Array.from({ length: mipLevels - 1 }, (_, level) => ({ images: sides(level + 1) })) as never
    return { texture, places }
  }
  const levels = images(description)
  const texture = new DataTexture(null, width, height)
  texture.image = levels[0] as typeof texture.image
  if (mipLevels > 1) texture.mipmaps = levels as never
  return { texture, places: [levels] }
}

function target({ width, height, format, shape = 'flat', mipLevels = 1 }: TextureDescription): Texture {
  if (shape !== 'flat' || mipLevels !== 1) throw Error('A picture that is drawn is flat and has one size.')
  if (isDepth(format)) return new DepthTexture(width, height, formats[format].type)
  return new RenderTarget(width, height, { depthBuffer: false }).texture
}

function create(description: TextureDescription & { renderTarget?: RenderTarget }) {
  if (description.renderTarget) return { texture: description.renderTarget.texture }
  if (description.use.includes('target')) return { texture: target(description) }
  if (description.use.includes('storage')) {
    const { width, height, layers } = description
    return {
      texture: layers && layers > 1 ? new Storage3DTexture(width, height, layers) : new StorageTexture(width, height),
    }
  }
  return picture(description)
}

export function makeTexture(
  name: string,
  description: TextureDescription,
  released: (texture: GpuTexture) => void,
): GpuTexture {
  const { format, filter = 'nearest', wrap = 'clamp', shape, layers = 1, mipLevels = 1 } = description
  const made: { texture: Texture; places?: Image[][] } = create(description)
  const { texture, places } = made
  Object.assign(texture, {
    name,
    format: formats[format].format,
    type: formats[format].type,
    generateMipmaps: false,
    magFilter: filters[filter][0],
    minFilter: filters[filter][mipLevels > 1 ? 1 : 0],
    wrapS: wraps[description.wrapS ?? wrap],
    wrapT: wraps[description.wrapT ?? wrap],
    flipY: false,
    unpackAlignment: 1,
  })
  // Unwritten texels read as zero, on both backends.
  if (places) texture.needsUpdate = true

  function writeNumbers(pixels: GpuNumbers, image: Image, layer: number) {
    const data = image.data as Uint8Array
    const size = data.length / (shape === 'array' ? layers : 1)
    if (pixels.byteLength !== size * data.BYTES_PER_ELEMENT)
      throw Error(`"${name}" takes ${size * data.BYTES_PER_ELEMENT} bytes here and got ${pixels.byteLength}.`)
    const numbers = new (data.constructor as Uint8ArrayConstructor)(
      pixels.buffer,
      pixels.byteOffset,
      pixels.byteLength / data.BYTES_PER_ELEMENT,
    )
    data.set(numbers, shape === 'array' ? layer * size : 0)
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
        if ((shape ?? 'flat') !== 'flat' || mipLevels !== 1)
          throw Error(`"${name}" takes numbers. An ImageBitmap fills a flat picture of one size.`)
        // The library uploads a bitmap by another path than numbers, and chooses it by this flag.
        Object.assign(texture, { isDataTexture: false, image: pixels })
      }
      texture.needsUpdate = true
    },
    destroy() {
      const drawn = texture.renderTarget
      if (drawn) drawn.dispose()
      else texture.dispose()
      released(result)
    },
  }
  return result
}
