import { srgbToLinear } from '@automataframework/core'
import { surfaceMaps } from '../../render-graph/geometry/maps.ts'
import type { Material } from '../../materials/material.ts'
import type { BuiltMesh, TextureSource } from '../../index.ts'
import { packSurface, resolveSurface, type PhysicalSettings } from '../../look-engine/surface/settings.ts'

export function physicalSurface(
  file: Material,
  mesh: BuiltMesh,
  settings: PhysicalSettings,
  pictures: Readonly<Record<string, TextureSource>> = {},
) {
  const material = resolveSurface(file, mesh, settings)
  const mapped = material.texture ? undefined : surfaceMaps(file, mesh, pictures)
  const packed = packSurface(material, mesh, settings)
  mapped?.pack(packed.data)
  return { ...packed, mapped }
}

// A masked picture carries a tone multiplier and an untinted sRGB contribution.
// Resolve them per texel. Filtering the mask and RGB separately gives the bright
// body tone to the mortar in the smaller mip levels.
export function tintedPicture(image: TextureSource, albedo: readonly number[]): TextureSource {
  const bytes = image.bytes.slice()
  for (let offset = 0; offset < bytes.length; offset += 4) {
    const mask = bytes[offset + 3]! / 255
    for (let channel = 0; channel < 3; channel++) {
      const tone = bytes[offset + channel]! / 255
      const body = tone * mask * albedo[channel]!
      const mortar = srgbToLinear(tone) * (1 - mask)
      const linear = body + mortar
      const encoded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055
      bytes[offset + channel] = Math.round(255 * Math.min(1, encoded))
    }
  }
  return { ...image, bytes }
}
