import type { Model3D } from '@automataframework/3d/scene'
import { readRgba3D } from '@automataframework/3d/bake'
import { decodeJpeg } from '../codecs/decode.ts'
import { downscale } from './picture.ts'
import { dilateGutter, uvCoverage } from './gutter.ts'
import { writePng } from './png.ts'
export function materialPictures(model: Model3D, limit: number, store: (bytes: Uint8Array) => number) {
  const { source, views, meshes } = model
  function decode(index: number) {
    const image = source.images[source.textures[index]!.source]!
    const bytes = views[image.bufferView!]!
    if (!bytes || !['image/png', 'image/jpeg'].includes(image.mimeType!))
      throw Error('Embed PNG or baseline JPEG textures.')
    return downscale(image.mimeType === 'image/png' ? readRgba3D(bytes) : decodeJpeg(bytes), limit)
  }
  const slots = new Map(
    source.meshes.flatMap((mesh) => mesh.primitives.map((p) => [p.attributes, p.material] as const)),
  )
  const roles = meshes.map((mesh) => {
    const material = source.materials[slots.get(mesh.attributes)!]
    return {
      base: mesh.material.texture?.index,
      normal: material?.normalTexture?.index,
      metal: material?.pbrMetallicRoughness?.metallicRoughnessTexture?.index,
      occlusion: material?.occlusionTexture?.index,
    }
  })
  const cache = new Map<string, number>()
  return roles.map(({ base, normal, metal, occlusion }, i) => {
    function texture(index?: number, red?: number) {
      if (index === undefined) return
      const key = index + ':' + red
      if (!cache.has(key)) {
        const image = decode(index)
        if (red !== undefined && red !== index) {
          const mask = decode(red)
          for (let y = 0; y < image.height; y++)
            for (let x = 0; x < image.width; x++) {
              const offset =
                Math.floor((y * mask.height) / image.height) * mask.width + Math.floor((x * mask.width) / image.width)
              image.pixels[4 * (y * image.width + x)] = mask.pixels[4 * offset]!
            }
        }
        const parts = meshes.filter((_, j) => Object.values(roles[j]!).includes(index))
        if (parts.some((part) => !part.coordinates.length)) throw Error('Include texture coordinates for every map.')
        let alpha = false
        for (let offset = 3; offset < image.pixels.length; offset += 4)
          if (image.pixels[offset] !== 255) {
            alpha = true
            break
          }
        cache.set(key, store(writePng(dilateGutter(image, uvCoverage(image, parts)), alpha)))
      }
      return { index: cache.get(key) }
    }
    const packed = texture(metal ?? occlusion, occlusion)
    return {
      name: 'surface-' + i,
      normalTexture: texture(normal),
      occlusionTexture: occlusion === undefined ? undefined : packed,
      pbrMetallicRoughness: {
        baseColorFactor: meshes[i]!.material.factor,
        baseColorTexture: texture(base),
        metallicRoughnessTexture: metal === undefined ? undefined : packed,
      },
    }
  })
}
