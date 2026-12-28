import { surfaceMaps } from '../../render-graph/geometry/maps.ts'
import { baseColour, glow, type Material } from '../../materials/material.ts'
import type { BuiltMesh, TextureSource } from '../../index.ts'
import type { Material as Surface } from './names.ts'
import { modernMaterials, packPhysical, weathered } from './settings.ts'
import { packScene3D } from '../pbr/vertices.ts'
import { tile } from './tiles.ts'

export function physicalSurface(
  file: Material,
  mesh: BuiltMesh,
  pictures: Readonly<Record<string, TextureSource>> = {},
) {
  const { physical, metallic } = file
  const mapped = physical ? undefined : surfaceMaps(file, mesh, pictures)
  const roughness = physical?.roughness ?? (physical?.tile ? modernMaterials[physical.tile].roughness : file.roughness)
  const surface: Surface = {
    albedo: [...baseColour(file, 'modern')],
    metallic,
    roughness,
    normalStrength: physical?.normalStrength ?? file.normalStrength,
    emissive: physical?.emission ?? glow(file),
    ...(physical?.directOnly && { directOnly: true }),
    ...(physical?.calibration && { calibration: true }),
  }
  if (physical?.baked) surface.baked = pictures[physical.baked]!
  if (mapped) {
    const packed = packPhysical(weathered(surface, mesh.condition ?? 'weathered'))
    mapped.pack(packed.data)
    return { vertices: packScene3D(mesh), ...packed, mapped }
  }
  if (physical?.tile) {
    const reference = physical.referenceRoughness ?? roughness
    const generated = tile(physical.tile, { ...surface, roughness: reference })
    surface.texture = generated.texture!
    surface.normal = generated.normal!
    surface.repeat = [...file.repeat, reference]
  }
  return { vertices: packScene3D(mesh), ...packPhysical(weathered(surface, mesh.condition)) }
}
