import { decodePng, encodePng } from '@automataframework/art'

export function packOrm(roughness: Uint8Array, metalness: Uint8Array) {
  const { width, height, rgba } = decodePng(roughness)
  const metal = decodePng(metalness)
  if (width !== metal.width || height !== metal.height) throw Error('Mismatched PBR map sizes.')
  for (let index = 0; index < rgba.length; index += 4) {
    rgba[index + 1] = rgba[index]!
    rgba[index + 2] = metal.rgba[index]!
    rgba[index] = rgba[index + 3] = 255
  }
  return encodePng(width, height, rgba)
}
