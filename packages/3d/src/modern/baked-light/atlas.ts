import { decodeRgba } from '../../look/textures.ts'
import { clamp } from '@automataframework/core'
import { irradianceAt, type LightField, type BuiltMesh } from '../../index.ts'
import { clampToEdge } from '../../draw/wrapping.ts'
export const neutral3D = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 32]) }
/**
 * Creates a clamped RGBM texture after checking its dimensions.
 * @param width - Atlas width in pixels.
 * @param height - Atlas height in pixels.
 * @param bytes - Four bytes per texel.
 */
export function lightmap(width: number, height: number, bytes: Uint8Array<ArrayBuffer>) {
  if (width < 1 || height < 1 || bytes.length !== width * height * 4) throw RangeError('Invalid RGBM atlas')
  return { width, height, bytes, wrapS: clampToEdge, wrapT: clampToEdge }
}

// For a straight room, sample a strip of the probe field along its centre.
// Reserve half a texel at either end so repeat sampling never joins the ends.
/**
 * Samples a strip of baked light along a corridor.
 * @param field - Baked lighting to sample.
 * @param meshes - Meshes receiving the map.
 * @param x - Lateral sample coordinate.
 * @param length - Distance along the corridor.
 */
export function corridorLightmap(field: LightField, meshes: BuiltMesh[], x: number, length: number) {
  const width = 64,
    bytes = new Uint8Array(width * 4)
  for (let i = 0; i < width; i++) {
    const rgb = irradianceAt(
      field,
      { x, y: 1, z: (length * i) / (width - 1) },
      { x: 0, y: 1, z: 0 },
      field.sunKeys.includes('day') ? 'day' : field.sunKeys[0]!,
    ).map((v) => 0.1 + 0.48 * v)
    const multiplier = clamp(Math.ceil((Math.max(...rgb) * 255) / 8), 1, 255)
    bytes.set([...rgb.map((v) => Math.min(255, Math.round((v * 255 * 255) / (8 * multiplier)))), multiplier], i * 4)
  }
  for (const mesh of meshes)
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      mesh.lightmapUV[2 * i] = (0.5 + (width - 1) * clamp(mesh.positions[3 * i + 2]! / length)) / width
      mesh.lightmapUV[2 * i + 1] = 0.5
    }
  return lightmap(width, 1, bytes)
}
export async function decode(png: Uint8Array) {
  const { width, height, bytes } = await decodeRgba(png)
  return lightmap(width, height, bytes)
}
/**
 * Builds lightmaps for regions of a scene.
 * @param field - Baked lighting to sample.
 * @param meshes - Meshes to map.
 */
export async function regionLightmaps(field: LightField, meshes: readonly BuiltMesh[]) {
  const maps = new Map(
    await Promise.all(
      Object.entries(field.lightmaps ?? {}).map(async ([name, png]) => [name, await decode(png)] as const),
    ),
  )
  const result = new Map<BuiltMesh, ReturnType<typeof lightmap>>()
  for (const mesh of meshes) {
    const atlas = maps.get(mesh.lightmapRegion ?? '')
    if (atlas) result.set(mesh, atlas)
  }
  return result
}
