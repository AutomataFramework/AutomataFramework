import { clamp } from '@automataframework/core'
import { irradianceAt, type LightField, type BuiltMesh } from '../../src/index.ts'
import { lightmap } from '../../src/modern.ts'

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
