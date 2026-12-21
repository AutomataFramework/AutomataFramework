import type { BuiltMesh3D, DrawList3D, LightField3D, TextureSource3D } from '@automataframework/3d'
export type FigureBatch3D = DrawList3D['solid']['draws'][number]
export type ModernSettings3D = {
  bindProbes?: (root: import('@automataframework/core').Vector3D, data: Float32Array) => void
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
  bakedMeshes?: ReadonlyMap<BuiltMesh3D, TextureSource3D>
  materials?: Record<string, Partial<Material3D>>
  cloth?: (batch: FigureBatch3D) => { attributes: Float32Array; offsets: Float32Array<ArrayBuffer> } | undefined
  splatLod: { nearPixels: number; farPixels: number; farStride: number; nearScale: number }
}
export type Material3D = {
  albedo: number[]
  roughness: number
  metallic: number
  normalStrength: number
  emissive: number
  baked?: TextureSource3D
  texture?: TextureSource3D
  normal?: TextureSource3D
}
function material(albedo: number[], roughness: number, metallic = 0, normalStrength = 0.3, emissive = 0): Material3D {
  return { albedo, roughness, metallic, normalStrength, emissive }
}
function panels(base: Material3D, wood = false) {
  const width = 128,
    bytes = new Uint8Array(width * width * 4),
    normal = new Uint8Array(bytes.length)
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const edge = wood ? x % 16 : Math.min(x, y)
      const grain = wood ? Math.sin(x * 2 + 0.8 * Math.sin(y * 0.098)) : Math.sin(x * 0.3 + y * 0.2) * Math.cos(y * 0.3)
      const intensity = edge === 0 ? 85 : 205 + grain * 18 + 12 * Math.sin(i * 3.21)
      bytes.set([intensity, intensity, intensity, 255], i)
      normal.set([edge === 1 ? 70 : 128 + grain * 12, 128, 255, 255], i)
    }
  return { ...base, texture: { width, height: width, bytes }, normal: { width, height: width, bytes: normal } }
}
export const modernMaterials3D = {
  brick: material([0.55, 0.14, 0.07], 0.85),
  plaster: material([0.84, 0.74, 0.58], 0.9),
  cobble: material([0.26, 0.29, 0.32], 0.79),
  wood: panels(material([0.32, 0.135, 0.06], 0.56), true),
  iron: material([0.56, 0.57, 0.58], 0.35, 1),
  brass: material([0.94, 0.58, 0.19], 0.25, 1),
  glass: material([0.39, 0.61, 0.7], 0.1),
  slate: panels(material([0.09, 0.12, 0.15], 0.7)),
  stone: material([0.43, 0.42, 0.38], 0.78),
  glow: material([1, 0.62, 0.21], 0.4, 0, 0, 2),
}
export function modernMaterial3D(mesh: BuiltMesh3D, settings: ModernSettings3D) {
  const name = mesh.material ?? 'stone'
  const base = Object.hasOwn(modernMaterials3D, name)
    ? modernMaterials3D[name as keyof typeof modernMaterials3D]
    : modernMaterials3D.stone
  const wear = { pristine: 0, weathered: 0.09, worn: 0.2 }[mesh.condition ?? 'pristine']
  return {
    ...base,
    roughness: Math.min(1, base.roughness + wear),
    normalStrength: base.normalStrength + wear,
    ...settings.materials?.[name],
    ...(settings.bakedMeshes?.has(mesh) && { baked: settings.bakedMeshes.get(mesh)! }),
  }
}
