import { materialOffset, lightingMode } from '../../shaders/modern/lighting/layout.ts'
import type { ClothBinding3D, SplatLod3D } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import type { Material3D } from './names.ts'
import { tile } from './tiles.ts'
import type { FrameEffects3D } from '../post/frame.ts'
import type {
  BuiltMesh3D,
  ContactPool3D,
  FigureBatch3D,
  LightField3D,
  TextureSource3D,
  LookSettings3D,
} from '../../index.ts'
import { directionalEnergy3D } from '../../materials/energy.ts'
import { uniforms3D } from '../pbr/vertices.ts'
export type PointLight3D = {
  position3D: Vector3D
  colour: number[]
  lumens: number
  range: number
  lamp?: 'exterior' | 'interior'
  shadow?: boolean
}
export type ModernSettings3D = FrameEffects3D &
  Partial<Pick<LookSettings3D, 'textureFilter' | 'gridLines' | 'passes'>> & {
    resolutionScale?: number | 'dynamic'
    shadowCascades?: number | 'tier'
    contactPools?: readonly ContactPool3D[]
    splatSky?: number
    modelTextures?: Readonly<Record<number, TextureSource3D>>
    points?: PointLight3D[]
    bindProbes?: (root: Vector3D, data: Float32Array) => void
    /** Feed measured rendering times back into resolution. Omit for manual frameTime samples. */
    adaptive?: boolean
    now?: () => number
    timing?: (milliseconds: number) => void
    touch?: boolean
    ultra?: boolean
    fallback?: () => void
    log?: (step: string) => void
    lightField?: LightField3D
    lightmap?: TextureSource3D
    bakedMeshes?: ReadonlyMap<BuiltMesh3D, TextureSource3D> | undefined
    materials?: Record<string, Partial<Material3D>>
    cloth?: ((batch: FigureBatch3D) => ClothBinding3D | undefined) | undefined
    splatLod: SplatLod3D
  }
export type { Material3D } from './names.ts'
function preset(albedo: number[], roughness: number, metallic = 0, normalStrength = 0.3, emissive = 0): Material3D {
  return { albedo, roughness, metallic, normalStrength, emissive }
}
export const modernMaterials3D = {
  brick: tile('brick', preset([0.55, 0.29, 0.21], 0.88, 0, 0.85)),
  plaster: tile('plaster', preset([0.84, 0.74, 0.58], 0.78)),
  cobble: tile('cobble', preset([0.32, 0.3, 0.27], 0.76, 0, 0.86)),
  wood: tile('wood', preset([0.32, 0.135, 0.06], 0.68, 0, 0.56)),
  iron: tile('iron', preset([0.56, 0.59, 0.64], 0.42, 0.85)),
  brass: tile('brass', preset([0.94, 0.58, 0.19], 0.28, 0.9)),
  glass: preset([0.39, 0.61, 0.7], 0.1),
  slate: tile('slate', preset([0.09, 0.12, 0.15], 0.46, 0, 0.54)),
  stone: tile('stone', preset([0.43, 0.42, 0.38], 0.85)),
  glow: preset([1, 0.62, 0.21], 0.4, 0, 0, 1.15),
}
export function modernMaterial3D(mesh: BuiltMesh3D, settings: ModernSettings3D) {
  const name = mesh.material ?? 'stone'
  const base = Object.hasOwn(modernMaterials3D, name)
    ? modernMaterials3D[name as keyof typeof modernMaterials3D]
    : preset(modernMaterials3D.stone.albedo, 0.85)
  return {
    ...weathered(base, mesh.condition),
    ...settings.materials?.[name],
    ...(settings.bakedMeshes?.has(mesh) && { baked: settings.bakedMeshes.get(mesh)! }),
  }
}

export function weathered(base: Material3D, condition: BuiltMesh3D['condition']) {
  const wear = { pristine: 0, weathered: 0.09, worn: 0.2 }[condition ?? 'pristine']
  return { ...base, roughness: Math.min(1, base.roughness + wear), normalStrength: base.normalStrength + wear }
}

const energy = Symbol('surface energy')
export function surfaceData3D(
  mesh: BuiltMesh3D,
  settings: ModernSettings3D & { [energy]?: Map<number, Float32Array> },
) {
  return packPhysical(modernMaterial3D(mesh, settings), (settings[energy] ??= new Map()))
}
export function packPhysical(material: Material3D, tables = new Map<number, Float32Array>()) {
  const data = uniforms3D()
  const table = tables.get(material.roughness) ?? directionalEnergy3D(material.roughness)
  tables.set(material.roughness, table)
  data.set(table, materialOffset.energy)
  data.set([...material.albedo, material.metallic], materialOffset.albedo)
  if (material.repeat)
    data.set([...material.repeat.slice(0, 2), material.roughness - material.repeat[2]], materialOffset.repeat)
  const mode = material.baked
    ? lightingMode.baked
    : material.calibration
      ? lightingMode.calibration
      : material.directOnly
        ? lightingMode.directOnly
        : lightingMode.dynamic
  data.set([material.roughness, material.normalStrength, material.emissive, mode], materialOffset.roughness)
  return { material, data }
}

export function lantern3D(
  position3D: PointLight3D['position3D'],
  lamp: 'exterior' | 'interior',
  lumens: number,
  range: number,
  colour = [1, 0.61, 0.24],
): PointLight3D {
  return { position3D, lamp, lumens, range, colour }
}
export function contactPool3D(position3D: PointLight3D['position3D'], radius = 0.56, strength = 0.61, aspect = 1.2) {
  return { position3D, radius, strength, aspect }
}
