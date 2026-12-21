import { clamp } from '@automataframework/core'
import { irradianceAt3D, type LightField3D, type BuiltMesh3D } from '@automataframework/3d'
export const neutral3D = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 32]) }
export function lightmap3D(width: number, height: number, bytes: Uint8Array<ArrayBuffer>) {
  if (width < 1 || height < 1 || bytes.length !== width * height * 4) throw RangeError('Invalid RGBM atlas')
  return { width, height, bytes, wrapS: 33071, wrapT: 33071 }
}

// For a straight room, sample a strip of the probe field along its centre.
// Reserve half a texel at either end so repeat sampling never joins the ends.
export function corridorLightmap3D(field: LightField3D, meshes: BuiltMesh3D[], x: number, length: number) {
  const width = 64,
    bytes = new Uint8Array(width * 4)
  for (let i = 0; i < width; i++) {
    const rgb = irradianceAt3D(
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
  return lightmap3D(width, 1, bytes)
}
