import { clamp, distance2D, qualityOf, setQuality, type RuleMemory, type Vector2D } from '@automataframework/core'
import type { MapBounds } from '../map-geometry/geometry.ts'

const bits = 24

/**
 * Fits a radius grid to the map with at most 64 cells on each axis.
 * @param bounds2D - Floor extent in map units.
 * @param radius - Positive reveal distance in the same units.
 */
export function fogGrid(bounds2D: MapBounds, radius: number) {
  const { width, height } = bounds2D
  const cell = Math.max(radius / 2, width / 64, height / 64)
  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  return { bounds2D, cell, columns, rows, words: Math.ceil(columns / bits) }
}

/** Dimensions of the saved fog rows for one floor. */
export type FogGrid = ReturnType<typeof fogGrid>

export function rowKey(id: string, floor: string, row: number, word: number) {
  return `map.${id}.fog.${floor}.${row}.${word}`
}

function span(length: number, offset: number, radius: number, cell: number) {
  const first = clamp(Math.floor((offset - radius) / cell), 0, length)
  const end = clamp(Math.floor((offset + radius) / cell) + 1, 0, length)
  return { first, end }
}

export function revealRows(
  id: string,
  memory: RuleMemory,
  floor: string,
  grid: FogGrid,
  from: Vector2D,
  radius: number,
) {
  const { bounds2D, cell, columns, rows } = grid
  const across = span(columns, from.x - bounds2D.x, radius, cell)
  const down = span(rows, from.y - bounds2D.y, radius, cell)
  for (let row = down.first; row < down.end; row++) {
    const y = bounds2D.y + row * cell + Math.min(cell, bounds2D.height - row * cell) / 2
    for (let column = across.first; column < across.end;) {
      const word = Math.floor(column / bits)
      const key = rowKey(id, floor, row, word)
      const before = Number(qualityOf(memory, key))
      let value = before
      for (; column < Math.min(across.end, (word + 1) * bits); column++) {
        const x = bounds2D.x + column * cell + Math.min(cell, bounds2D.width - column * cell) / 2
        if (distance2D(from, { x, y }) <= radius) value |= 1 << (column % bits)
      }
      if (value !== before) setQuality(memory, key, value)
    }
  }
}

/**
 * Merges adjacent revealed cells across word boundaries, clipping the last cells to the floor.
 * @param id - Map id.
 * @param memory - Saved rule memory.
 * @param floor - Floor id.
 * @param grid - Grid returned by fogGrid.
 */
export function revealedRows(id: string, memory: RuleMemory, floor: string, grid: FogGrid): MapBounds[] {
  const { bounds2D, cell, columns, rows } = grid
  const rectangles: MapBounds[] = []
  for (let row = 0; row < rows; row++) {
    let start = -1
    let word = 0
    for (let column = 0; column <= columns; column++) {
      if (column < columns && column % bits === 0)
        word = Number(qualityOf(memory, rowKey(id, floor, row, column / bits)))
      if (column < columns && word & (1 << (column % bits))) {
        if (start < 0) start = column
      } else if (start >= 0) {
        rectangles.push({
          x: bounds2D.x + start * cell,
          y: bounds2D.y + row * cell,
          width: Math.min(column * cell, bounds2D.width) - start * cell,
          height: Math.min(cell, bounds2D.height - row * cell),
        })
        start = -1
      }
    }
  }
  return rectangles
}
