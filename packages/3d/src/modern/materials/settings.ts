import { materialOffset, lightingMode } from '../../shaders/modern/lighting/layout.ts'
import type { ClothBinding, SplatLod3D } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import type { Material } from './names.ts'
import { stockMaterial } from '../../look/stock.ts'
import { baseColour, glow, type Material as FileMaterial } from '../../materials/material.ts'
import { wearLevels } from '../../materials/stock.ts'
import { mapRows } from '../../shaders/shared/layout.ts'
import type { FrameEffects3D } from '../post/frame.ts'
import type { BuiltMesh, ContactPool, FigureBatch, LightField, TextureSource, LookSettings } from '../../index.ts'
import { directionalEnergy3D } from '../../materials/energy.ts'
import { uniforms3D } from '../pbr/vertices.ts'
/** One local light shared by both looks. */
export type PointLight = import('../../light/lamps.ts').LookLamp
/** Combines materials and lighting options for modern rendering. */
export type ModernSettings = FrameEffects3D &
  Partial<Pick<LookSettings, 'textureFilter' | 'gridLines' | 'passes'>> & {
    resolutionScale?: number | 'dynamic'
    shadowCascades?: number | 'tier'
    contactPools?: readonly ContactPool[]
    splatSky?: number
    modelTextures?: Readonly<Record<number, TextureSource>>
    points?: PointLight[]
    bindProbes?: (root: Vector3D, data: Float32Array) => void
    /** Feed measured rendering times back into resolution. Omit for manual frameTime samples. */
    adaptive?: boolean
    now?: () => number
    timing?: (milliseconds: number) => void
    touch?: boolean
    ultra?: boolean
    fallback?: () => void
    log?: (step: string) => void
    lightField?: LightField
    lightmap?: TextureSource
    bakedMeshes?: ReadonlyMap<BuiltMesh, TextureSource> | undefined
    materials?: Record<string, Partial<Material>>
    cloth?: ((batch: FigureBatch) => ClothBinding | undefined) | undefined
    splatLod: SplatLod3D
  }
export type { Material } from './names.ts'
/**
 * Resolves a mesh's physical material from scene settings.
 * @param mesh - Mesh to shade.
 * @param settings - Material definitions and overrides.
 */
export function modernMaterial(mesh: BuiltMesh, settings: ModernSettings) {
  const name = mesh.material ?? 'stone'
  return resolveSurface(stockMaterial(name), mesh, settings)
}

export function resolveSurface(file: FileMaterial, mesh: BuiltMesh, settings: ModernSettings): Material {
  const wear = wearLevels[mesh.condition ?? 'weathered']
  const step = [0, 0.09, 0.2][wear]!
  const baked = settings.bakedMeshes?.get(mesh)
  return {
    albedo: [...baseColour(file)],
    roughness: Math.min(1, file.roughness + step),
    metallic: file.metallic,
    opacity: file.opacity,
    normalStrength: file.normalStrength + step,
    emissive: glow(file),
    ...settings.materials?.[mesh.material ?? 'stone'],
    ...(baked && { baked }),
  }
}

const energy = Symbol('surface energy')
/**
 * Packs a mesh's physical properties for the shader.
 * @param mesh - Mesh to shade.
 * @param settings - Material settings and energy cache.
 */
export function surfaceData(mesh: BuiltMesh, settings: ModernSettings & { [energy]?: Map<number, Float32Array> }) {
  return packSurface(modernMaterial(mesh, settings), mesh, settings)
}
export function packSurface(
  material: Material,
  mesh: BuiltMesh,
  settings: ModernSettings & { [energy]?: Map<number, Float32Array> },
) {
  const packed = packPhysical(material, (settings[energy] ??= new Map()))
  if (!material.calibration && !material.directOnly && !material.texture)
    packed.data[mapRows.surface.w] = wearLevels[mesh.condition ?? 'weathered']
  return packed
}
export function packPhysical(material: Material, tables = new Map<number, Float32Array>()) {
  const data = uniforms3D()
  const table = tables.get(material.roughness) ?? directionalEnergy3D(material.roughness)
  tables.set(material.roughness, table)
  data.set(table, materialOffset.energy)
  data.set([...material.albedo, material.metallic], materialOffset.albedo)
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

/**
 * Creates a pool of contact shading.
 * @param position3D - Pool centre.
 * @param radius - Extent of the pool.
 * @param strength - Shading intensity.
 * @param aspect - Shape aspect ratio.
 */
export function contactPool(position3D: PointLight['position3D'], radius = 0.56, strength = 0.61, aspect = 1.2) {
  return { position3D, radius, strength, aspect }
}
