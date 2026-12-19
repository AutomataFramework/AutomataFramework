import type { Vector2D } from '../maths/vector-2d.ts'
import type { Neighbours } from './search.ts'

export type Grid = { columns: number; rows: number; cellSize: number; diagonals: boolean; open: boolean[] }

export function gridNeighbours(grid: Grid, closed: (place: number) => boolean): Neighbours {
  const { columns, rows } = grid
  const open = (place: number) => grid.open[place] && !closed(place)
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

export function gridEstimate({ columns, diagonals }: Grid, to: number): (place: number) => number {
  return (place) => {
    const across = Math.abs((place % columns) - (to % columns))
    const down = Math.abs(Math.floor(place / columns) - Math.floor(to / columns))
    return 10 * (across + down) - (diagonals ? 6 * Math.min(across, down) : 0)
  }
}

export function placeAt2D({ columns, cellSize }: Grid, position2D: Vector2D): number {
  return Math.floor(position2D.y / cellSize) * columns + Math.floor(position2D.x / cellSize)
}

export function centreOf2D({ columns, cellSize }: Grid, place: number, into: Vector2D = { x: 0, y: 0 }): Vector2D {
  into.x = (place % columns) * cellSize + cellSize / 2
  into.y = Math.floor(place / columns) * cellSize + cellSize / 2
  return into
}
