import type { Vector2D } from '@automataframework/core'
import { extent, ground, type MapGeometry } from './geometry.ts'
import { cellRows } from './tilemap.ts'

type PathsSource = {
  grid?: { rows: readonly string[]; cellSize: number } | undefined
  graph?:
    | {
        places: readonly { id: string; position2D: Vector2D }[]
        edges: readonly { from: string; to: string }[]
      }
    | undefined
}

/**
 * Maps open grid cells or graph links in pixels.
 * @param paths - A paths file containing a grid or a graph.
 */
export function geometryOfPaths(paths: PathsSource): MapGeometry {
  const bounds = extent()
  if (paths.grid) {
    const { rows, cellSize } = paths.grid
    const cells = cellRows()
    for (const [row, text] of rows.entries()) {
      for (let column = 0; column < text.length; column++) if (text[column] === '.') cells.add(column, row)
    }
    if (rows.length > 0 && rows[0]!.length > 0) bounds.include(0, 0, rows[0]!.length * cellSize, rows.length * cellSize)
    return ground(bounds.bounds(), cells.areas('floor', cellSize))
  }
  if (!paths.graph) throw Error('Paths need a grid or graph.')
  const positions = new Map<string, Vector2D>()
  for (const { id, position2D } of paths.graph.places) {
    positions.set(id, position2D)
    bounds.include(position2D.x, position2D.y)
  }
  const lines = paths.graph.edges.map(({ from, to }) => {
    const a2D = positions.get(from),
      b2D = positions.get(to)
    if (!a2D || !b2D) throw Error('Unknown place on edge ' + from + ' to ' + to)
    return { a2D, b2D }
  })
  return ground(bounds.bounds(0.05), [], lines)
}
