import { decodePng, encodePng } from '@automataframework/art'

export function packOrm(roughness: Uint8Array, occlusion?: Uint8Array, metalness?: Uint8Array): Uint8Array {
  const { width, height, rgba } = decodePng(roughness)
  function channel(bytes: Uint8Array | undefined) {
    if (!bytes) return
    const picture = decodePng(bytes)
    if (picture.width !== width || picture.height !== height)
      throw Error('ORM map dimensions must match the roughness map.')
    return picture.rgba
  }
  const red = channel(occlusion)
  const blue = channel(metalness)
  for (let index = 0; index < rgba.length; index += 4) {
    rgba[index + 1] = rgba[index]!
    rgba[index] = red?.[index] ?? 255
    rgba[index + 2] = blue?.[index] ?? 0
    rgba[index + 3] = 255
  }
  return encodePng(width, height, rgba)
}
