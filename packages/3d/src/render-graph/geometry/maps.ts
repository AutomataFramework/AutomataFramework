import { attachment } from '../../geometry/attachment.ts'
import { paintedVertices } from '../../geometry/vertex-colour.ts'
import type { BuiltMesh } from '../../built-scene/types.ts'
import type { Material } from '../../materials/material.ts'
import type { TextureSource } from '../../geometry/batches.ts'
import { wearLevels } from '../../materials/stock.ts'
import { mapRows } from '../../shaders/shared/layout.ts'

export type BakedSurface = { atlas: TextureSource; coordinates: Float32Array; bicubic: boolean }
export const cornerVertices = attachment<Float32Array, Uint8Array>()

export function surfaceVertices(mesh: BuiltMesh) {
  const vertices = new Float32Array(mesh.sky.length * 17)
  if (mesh.cornerOcclusion) cornerVertices.set(vertices, mesh.cornerOcclusion)
  // A constant neutral stream is the no-stream case, including on devices that round interpolated ones.
  if (mesh.paintedLight?.some((channel) => channel !== 128)) paintedVertices.set(vertices, mesh.paintedLight)
  return vertices
}

export function surfaceMaps(file: Material, mesh: BuiltMesh, pictures: Readonly<Record<string, TextureSource>>) {
  const { maps, repeat, tintMask, normalStrength, roughness } = file
  if (!maps.colour && !maps.normal && !maps.roughness && !maps.detail && !maps.height) return
  function find(name?: string) {
    if (!name) return
    const picture = pictures[name]
    if (!picture) throw Error('Missing material image "' + name + '".')
    return picture
  }
  const image = find(maps.colour)
  const normal = find(maps.normal)
  const roughnessMap = find(maps.roughness)
  const period = image ? 2 / Math.max(repeat[0] * image.width, repeat[1] * image.height) : 0
  const wear = wearLevels[mesh.condition ?? 'weathered']
  const strength = normalStrength + [0, 0.09, 0.2][wear]!
  return {
    image,
    normal,
    roughnessMap,
    parallax: file.parallax && maps.height ? { image: find(maps.height), ...file.parallax } : undefined,
    detail: maps.detail ? { image: find(maps.detail), size: file.detailSize ?? 1 } : undefined,
    triplanar: file.projection === 'triplanar',
    broken: file.tiling === 'broken',
    pack(data: Float32Array) {
      data[mapRows.transmission.y] = Number(!!mesh.lightmapRegion)
      data.set([...repeat, Number(!!tintMask && !!image), wear], mapRows.surface.x)
      data.set([Number(!!normal), period, roughness, strength], mapRows.detail.x)
    },
  }
}
