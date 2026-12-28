import { surfaceMaps } from '../../render-graph/geometry/maps.ts'
import type { Material } from '../../materials/material.ts'
import type { BuiltMesh, TextureSource } from '../../index.ts'
import { packSurface, resolveSurface, type ModernSettings } from './settings.ts'

export function physicalSurface(
  file: Material,
  mesh: BuiltMesh,
  settings: ModernSettings,
  pictures: Readonly<Record<string, TextureSource>> = {},
) {
  const material = resolveSurface(file, mesh, settings)
  const mapped = material.texture ? undefined : surfaceMaps(file, mesh, pictures)
  const packed = packSurface(material, mesh, settings)
  mapped?.pack(packed.data)
  return { ...packed, mapped }
}
