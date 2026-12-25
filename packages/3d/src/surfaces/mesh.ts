import { attributes3D } from './skin.ts'
import type { Skin3D } from '../models/skins.ts'
import { type Model3D, vertices3D } from '../models/model.ts'
import { type Surface3D, place3D } from './surfaces.ts'
import { type BatchStore3D, type ProgramSource3D } from '../geometry/batches.ts'

const program: ProgramSource3D = { pass: 'mesh' }
const animated = { pass: 'mesh' as const, skinned: true }
export function meshSurface3D(backend: BatchStore3D) {
  const white = backend.createTexture({ width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) })
  const surface: Surface3D = {
    name: 'mesh',
    program: backend.createProgram(program),
    prepare(input) {
      const vertices = new Float32Array((input.length / 6) * 11)
      for (let start = 0; start < input.length; start += 6) {
        const offset = (start / 6) * 11
        vertices.set(input.subarray(start, start + 6), offset)
        vertices.fill(1, offset + 8, offset + 11)
      }
      return backend.createGeometry({ vertices, texture: white })
    },
    draw: place3D,
  }
  async function prepareModel(model: Model3D, file: string, skin?: Skin3D) {
    const prepared = []
    const textures = new Map<number, typeof white>()
    for (const [index, mesh] of model.meshes.entries()) {
      const image = mesh.material.texture
      let texture = white
      if (image) {
        const slot = image.index
        const cached = textures.get(slot)
        if (cached) texture = cached
        else {
          const blob = new Blob([new Uint8Array(image.bytes)], { type: image.mimeType })
          // Keep only one decoded bitmap alive at a time.
          // oxlint-disable-next-line no-await-in-loop
          const bitmap = await createImageBitmap(blob, {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          }).catch(() => {
            throw new Error(file + ' has a damaged texture. Embed a PNG or JPEG image.')
          })
          try {
            const { width, height } = bitmap
            const context = new OffscreenCanvas(width, height).getContext('2d')!
            context.drawImage(bitmap, 0, 0)
            const bytes = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)
            texture = backend.createTexture({ width, height, bytes, wrapS: image.wrapS, wrapT: image.wrapT })
            textures.set(slot, texture)
          } finally {
            bitmap.close()
          }
        }
      }
      prepared.push(
        backend.createGeometry({
          vertices: vertices3D(mesh),
          texture,
          ...(skin && {
            skin: attributes3D(skin.primitives[index]!, mesh.indices),
            program: backend.createProgram(animated),
          }),
        }),
      )
    }
    return prepared
  }
  return { ...surface, prepareModel }
}

export const animatedMesh3D = animated
export function meshVertices3D({
  positions,
  normals,
  uvs,
  colors,
  indices,
}: {
  positions: Float32Array
  normals: Float32Array
  uvs?: Float32Array
  colors?: Uint8Array
  indices?: Uint32Array
}) {
  const count = indices?.length ?? positions.length / 3
  const vertices = new Float32Array(count * 11)
  for (let corner = 0; corner < count; corner++) {
    const point = indices?.[corner] ?? corner
    const start = corner * 11
    vertices.set(positions.subarray(point * 3, point * 3 + 3), start)
    vertices.set(normals.subarray(point * 3, point * 3 + 3), start + 3)
    if (uvs) vertices.set(uvs.subarray(point * 2, point * 2 + 2), start + 6)
    for (let channel = 0; channel < 3; channel++)
      vertices[start + 8 + channel] = (colors?.[point * 4 + channel] ?? 255) / 255
  }
  return vertices
}
