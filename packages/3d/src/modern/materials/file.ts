import { baseColour, glow, type Material3D } from '../../materials/material.ts'
import type { BuiltMesh3D, TextureSource3D } from '../../index.ts'
import type { Material3D as Surface } from './names.ts'
import { packPhysical, weathered } from './settings.ts'
import { packScene3D } from '../pbr/vertices.ts'
import { tile } from './tiles.ts'

export function physicalSurface(
  file: Material3D,
  mesh: BuiltMesh3D,
  pictures: Readonly<Record<string, TextureSource3D>> = {},
) {
  const { physical, metallic, maps } = file
  const roughness = physical?.roughness ?? file.roughness
  const surface: Surface = {
    albedo: [...baseColour(file, 'modern')],
    metallic,
    roughness,
    normalStrength: physical?.normalStrength ?? file.normalStrength,
    emissive: physical?.emission ?? glow(file),
    ...(physical?.directOnly && { directOnly: true }),
    ...(physical?.calibration && { calibration: true }),
  }
  if (physical?.tile) {
    const reference = physical.referenceRoughness ?? roughness
    const generated = tile(physical.tile, { ...surface, roughness: reference })
    surface.texture = generated.texture!
    surface.normal = generated.normal!
    surface.repeat = [...file.repeat, reference]
  }
  if (physical?.baked) surface.baked = pictures[physical.baked]!
  if (maps.colour) surface.texture = pictures[maps.colour]!
  if (maps.normal) surface.normal = pictures[maps.normal]!
  return { vertices: packScene3D(mesh), ...packPhysical(weathered(surface, mesh.condition)) }
}
