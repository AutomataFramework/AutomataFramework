import { sliceFloors } from './floors.ts'
import { extent, simplify, type MapArea, type MapGeometry, type MapSegment } from './geometry.ts'

type Tile = { vertices: readonly number[]; polys: readonly { vertices: readonly number[] }[] }
type NavigationSource = { mesh: { tiles: Readonly<Record<string, Tile>> } }

/**
 * Projects a baked navigation mesh onto the XZ plane and keeps each floor's perimeter.
 * @param file - Navigation mesh with tile-local vertex indices and flat XYZ coordinates.
 */
export function geometryOfNavigation(file: NavigationSource): MapGeometry {
  const bounds = extent()
  const polygons = Object.entries(file.mesh.tiles).flatMap(([key, tile]) =>
    tile.polys.map(({ vertices }, index) => {
      const low = Math.min(...vertices.map((corner) => tile.vertices[corner * 3 + 1]!))
      const loop2D = vertices.map((corner) => {
        const x = tile.vertices[corner * 3]!,
          y = tile.vertices[corner * 3 + 2]!
        bounds.include(x, y)
        return { x, y }
      })
      return { id: key + ':' + index, low, high: low + 2, loop2D }
    }),
  )
  const floors = sliceFloors(polygons).map(({ id: floorId, from, to, items }) => {
    const edges = new Map<string, MapSegment | undefined>()
    const areas = items.map(({ id, loop2D }): MapArea => {
      for (const [index, a2D] of loop2D.entries()) {
        const b2D = loop2D[(index + 1) % loop2D.length]!
        const key = [a2D.x + ',' + a2D.y, b2D.x + ',' + b2D.y].toSorted().join('/')
        edges.set(key, edges.has(key) ? undefined : { a2D, b2D })
      }
      return { id, kind: 'floor', loops2D: [loop2D] }
    })
    const walls2D = [...edges.values()].filter((edge) => edge !== undefined)
    return { id: floorId, from, to, areas, walls2D, doors2D: [], lines2D: [] }
  })
  return simplify({ unit: 'metre', bounds2D: bounds.bounds(), floors })
}
