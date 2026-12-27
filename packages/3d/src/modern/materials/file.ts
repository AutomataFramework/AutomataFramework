import { baseColour, glow, type Material } from '../../materials/material.ts'
import type { BuiltMesh, TextureSource } from '../../index.ts'
import type { Material as Surface } from './names.ts'
import { packPhysical, weathered } from './settings.ts'
import { packScene3D } from '../pbr/vertices.ts'
import { tile } from './tiles.ts'

export function physicalSurface(
  file: Material,
  mesh: BuiltMesh,
  pictures: Readonly<Record<string, TextureSource>> = {},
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
