import {
  DepthFormat,
  DepthStencilFormat,
  FloatType,
  HalfFloatType,
  RGBAFormat,
  RGFormat,
  UnsignedByteType,
  UnsignedInt248Type,
  UnsignedIntType,
  type Texture,
} from 'three/webgpu'
import type { TextureDescription, TextureFormat } from '../contract/types.ts'

export const formats = {
  rgba8unorm: { format: RGBAFormat, type: UnsignedByteType, bytes: 4 },
  rgba16float: { format: RGBAFormat, type: HalfFloatType, bytes: 8 },
  rg16float: { format: RGFormat, type: HalfFloatType, bytes: 4 },
  rgba32float: { format: RGBAFormat, type: FloatType, bytes: 16 },
  depth24plus: { format: DepthFormat, type: UnsignedIntType, bytes: 4 },
  depth32float: { format: DepthFormat, type: FloatType, bytes: 4 },
  // A device may keep the stencil in a byte of its own, and still aligns a pixel to 4 bytes or to 8.
  'depth24plus-stencil8': { format: DepthStencilFormat, type: UnsignedInt248Type, bytes: 4 },
} as const satisfies Record<TextureFormat, unknown>

export const isDepth = (format: TextureFormat) => format.startsWith('depth')

const names = Object.freeze(
  Object.fromEntries(
    Object.entries(formats).map(([name, { format, type }]) => [format + '/' + type, name as TextureFormat]),
  ),
)
/** The format of a texture that anybody made, or undefined for one that the framework never uses. */
export const formatOf = (texture: Pick<Texture, 'format' | 'type'>) => names[texture.format + '/' + texture.type]

export function textureBytes({ width, height, format, shape, layers = 1, mipLevels = 1 }: TextureDescription) {
  let texels = 0
  for (let level = 0; level < mipLevels; level++) texels += Math.max(1, width >> level) * Math.max(1, height >> level)
  return texels * formats[format].bytes * (shape === 'cube' ? 6 : layers)
}
