import type { BuiltMesh } from '../draw/list.ts'
import type { Sectors } from '../look/weather/layers.ts'
// A compiled ceiling faces down. Use its bounds when the caller only has the shell.
function shellRoofs3D(meshes: readonly BuiltMesh[]) {
  const roofs: number[][] = []
  for (const { lightmapRegion, positions, normals } of meshes) {
    if (!lightmapRegion || !(normals[1]! < -0.7)) continue
    const x = positions.filter((_, index) => index % 3 === 0)
    const z = positions.filter((_, index) => index % 3 === 2)
    const y = positions.filter((_, index) => index % 3 === 1)
    roofs.push([Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), Math.max(...y), 0, 0, 0])
  }
  return roofs
}

export function roofBounds(meshes: readonly BuiltMesh[], sectors?: Sectors) {
  return (
    sectors
      ?.filter((sector) => sector.use !== 'outside')
      .map(({ loop2D, ceiling }) => {
        const x = loop2D.map((point) => point[0]),
          z = loop2D.map((point) => point[1])
        return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), ceiling, 0, 0, 0]
      }) ?? shellRoofs3D(meshes)
  )
}
