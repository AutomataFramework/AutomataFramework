import type { BuiltMesh, PassSettings } from '../../index.ts'
import type { PhysicalSettings } from '../surface/settings.ts'

type Maps = Pick<PhysicalSettings, 'bakedMeshes' | 'lightmap'>

export function retroLightmaps(grid: Maps, film: Maps, passes: PassSettings) {
  const bicubic = passes.lightmapFilter === 'bicubic'
  // Legacy grid scenes use vertex light unless given an explicit atlas or opting into filtered region maps.
  const maps = grid.bakedMeshes ?? (bicubic ? film.bakedMeshes : undefined)
  return (mesh: BuiltMesh) => {
    const region = maps?.get(mesh)
    const atlas = region ?? grid.lightmap
    if (!atlas || mesh.probePivot3D || (!bicubic && mesh.paintedLight)) return
    const uv = mesh.lightmapUV
    const coordinates =
      region && mesh.lightmapRegion
        ? uv.map((value, index) => value * (2048 / (index % 2 ? atlas.height : atlas.width)))
        : uv
    return { atlas, coordinates, bicubic }
  }
}
