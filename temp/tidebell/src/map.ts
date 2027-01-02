// Questions about the shape of a level.
import { type Level, tile } from './levels.ts'

export const widthOf = (level: Level) => level.rows[0]!.length

/** The letter in a cell. Past the edges the map goes on as its last row or column. */
export function letterAt(level: Level, column: number, row: number): string {
  if (row < 0 && !isRock(level.rows[0]![column] ?? '.')) return '.'
  const line = level.rows[Math.min(level.rows.length - 1, Math.max(0, row))]!
  return line[Math.min(line.length - 1, Math.max(0, column))]!
}
export const isRock = (letter: string) => letter === '#'
const stops = (letter: string) => letter === '#' || letter === '=' || letter === '^'

/** The top of the ground under a cell, in pixels. */
export function floorUnder(level: Level, column: number, row: number): number {
  let at = row
  while (at < level.rows.length && !stops(letterAt(level, column, at))) at += 1
  return at * tile
}

/** The highest and lowest a raft three cells wide can go from its cell, as rows. */
export function raftRange(level: Level, column: number, row: number) {
  const free = (at: number) => [0, 1, 2].every((step) => !isRock(letterAt(level, column + step, at)))
  let top = row
  let bottom = row
  while (top > 0 && free(top - 1)) top -= 1
  while (bottom + 1 < level.rows.length && free(bottom + 1)) bottom += 1
  return { top, bottom }
}

const longestWalk = 5
/** How far a crab walks each way: as long as it has floor, up to five cells. */
export function crabRange(level: Level, column: number, row: number) {
  const walkable = (at: number) => !'#HL^'.includes(letterAt(level, at, row)) && isRock(letterAt(level, at, row + 1))
  let from = column
  let to = column
  while (column - from < longestWalk && walkable(from - 1)) from -= 1
  while (to - column < longestWalk && walkable(to + 1)) to += 1
  return { from: (from + 0.5) * tile, to: (to + 0.5) * tile }
}

export function* cellsOf(level: Level) {
  for (const [row, line] of level.rows.entries())
    for (const [column, letter] of [...line].entries()) if (letter !== '.') yield { column, row, letter }
}
