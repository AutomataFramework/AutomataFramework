import type { Vector2D } from '@automataframework/core'
import type { Neighbours } from './search.ts'

/** Describes a rectangular pathfinding grid. */
export type Grid = { columns: number; rows: number; cellSize: number; diagonals: boolean; open: boolean[] }

/**
 * Builds a neighbour lookup for traversable grid cells.
 * @param grid - Grid layout.
 * @param closed - Tests whether a blocker is closed.
 */
export function gridNeighbours(grid: Grid, closed: (place: number) => boolean): Neighbours {
  const { columns, rows } = grid
  const open = (place: number) => place >= 0 && place < rows * columns && grid.open[place] && !closed(place)
  return (place, visit) => {
    if (!open(place)) return
    const column = place % columns
    const east = column + 1 < columns && open(place + 1)
    const south = place + columns < rows * columns && open(place + columns)
    const west = column > 0 && open(place - 1)
    const north = place >= columns && open(place - columns)
    if (east) visit(place + 1, 10)
    if (south) visit(place + columns, 10)
    if (west) visit(place - 1, 10)
    if (north) visit(place - columns, 10)
    if (!grid.diagonals) return
    if (south && east && open(place + columns + 1)) visit(place + columns + 1, 14)
    if (south && west && open(place + columns - 1)) visit(place + columns - 1, 14)
    if (north && west && open(place - columns - 1)) visit(place - columns - 1, 14)
    if (north && east && open(place - columns + 1)) visit(place - columns + 1, 14)
  }
}

/**
 * Creates a distance estimate towards a grid destination.
 * @param to - Destination cell index.
 */
export function gridEstimate({ columns, diagonals }: Grid, to: number): (place: number) => number {
  return (place) => {
    const across = Math.abs((place % columns) - (to % columns))
    const down = Math.abs(Math.floor(place / columns) - Math.floor(to / columns))
    return 10 * (across + down) - (diagonals ? 6 * Math.min(across, down) : 0)
  }
}

/**
 * Converts a planar position to a grid index or minus one outside the grid.
 * @param position2D - Position to locate.
 */
export function placeAt2D({ columns, rows, cellSize }: Grid, position2D: Vector2D): number {
  if (!Number.isFinite(cellSize) || cellSize <= 0) return -1
  const column = Math.floor(position2D.x / cellSize)
  const row = Math.floor(position2D.y / cellSize)
  return column >= 0 && column < columns && row >= 0 && row < rows ? row * columns + column : -1
}

/**
 * Writes the centre of a grid cell to a vector.
 * @param place - Cell index.
 * @param into - Destination vector.
 */
export function centreOf2D({ columns, cellSize }: Grid, place: number, into: Vector2D = { x: 0, y: 0 }): Vector2D {
  into.x = (place % columns) * cellSize + cellSize / 2
  into.y = Math.floor(place / columns) * cellSize + cellSize / 2
  return into
}
