import { decodeRgba } from '../../look/textures.ts'
import type { LightField, BuiltMesh } from '../../index.ts'
import { clampToEdge } from '../../draw/load/wrapping.ts'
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
