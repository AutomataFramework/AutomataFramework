import type { BuiltMesh, PassSettings, TextureSource } from '../../index.ts'
import type { PhysicalSettings } from '../surface/settings.ts'

type Maps = Pick<PhysicalSettings, 'bakedMeshes' | 'lightmap'>

// The bicubic sampler reads the next mip size even at level zero.
export function bicubicLightmap(atlas: TextureSource | undefined, passes: PassSettings) {
  return passes.lightmapFilter === 'bicubic' && !!atlas && (atlas.width > 1 || atlas.height > 1)
}

export function retroLightmaps(grid: Maps, passes: PassSettings) {
  return (mesh: BuiltMesh) => {
    const region = grid.bakedMeshes?.get(mesh)
    const atlas = region ?? grid.lightmap
    if (!atlas || mesh.probePivot3D || mesh.paintedLight) return
    const uv = mesh.lightmapUV
    const coordinates =
      region && mesh.lightmapRegion
        ? uv.map((value, index) => value * (2048 / (index % 2 ? atlas.height : atlas.width)))
        : uv
    return { atlas, coordinates, bicubic: bicubicLightmap(atlas, passes) }
  }
}
