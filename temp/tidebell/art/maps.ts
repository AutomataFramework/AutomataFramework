// Turns the lettered maps into the files the framework reads: a tilemap and a places file for each level.
// `pnpm levels` writes them.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { levels as levelFiles, type PlacesFile } from '@automataframework/extensions/levels'
import { type ContentKind, firstUid, writeContent } from '@automataframework/core'
import { tilemap2D } from '@automataframework/2d'
import { type Level, levels, stand, tile } from '../src/levels.ts'
import { ledgeTile, looks, rockTile, tileCount } from './rock.ts'
import { cellsOf, isRock, letterAt, widthOf } from '../src/map.ts'

const placesKind = levelFiles.kinds!.places as ContentKind<PlacesFile>
const side = 32
/** Rock goes on this far past each level, so a wide or tall screen never shows an edge. */
const margin = { across: 28, up: 22, down: 26 }
const spot = (column: number, row: number) => {
  let value = Math.imul(column + 101, 374761393) + Math.imul(row + 57, 668265263)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) % looks
}

function tileAt(level: Level, column: number, row: number): number {
  const letter = letterAt(level, column, row)
  if (letter === '=') return ledgeTile + spot(column, row)
  if (!isRock(letter)) return 0
  const open = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ].reduce(
    (bits, [across, down], index) => bits + (isRock(letterAt(level, column + across!, row + down!)) ? 0 : 1 << index),
    0,
  )
  return rockTile(open, spot(column, row))
}

export function mapFile(level: Level) {
  const blocks: Record<string, number[]> = {}
  for (let row = -margin.up; row < level.rows.length + margin.down; row += 1) {
    for (let column = -margin.across; column < widthOf(level) + margin.across; column += 1) {
      const number = tileAt(level, column, row)
      if (!number) continue
      const block = { x: Math.floor(column / side), y: Math.floor(row / side) }
      const cells = (blocks[`${block.x},${block.y}`] ??= Array<number>(side * side).fill(0))
      cells[(row - block.y * side) * side + column - block.x * side] = number
    }
  }
  const solid = Object.fromEntries(
    Array.from({ length: tileCount - 1 }, (_, index) => [index + 1, index + 1 < ledgeTile ? 'solid' : 'one-way']),
  )
  const layers = [{ id: 'rock', plane: 'sea', blocks }]
  return {
    format: 1,
    id: `map-${level.id}`,
    kind: 'tilemap2D',
    tiles: `tiles-${level.mood}`,
    tileSize: tile,
    solid,
    layers,
  }
}

export function placesFile(level: Level) {
  const next = levels[levels.indexOf(level) + 1]
  const back = levels[levels.indexOf(level) - 1]
  const at = (wanted: string) =>
    [...cellsOf(level)]
      .filter(({ letter }) => letter === wanted)
      .map(({ column, row }) => ({ position2D: { x: (column + 0.5) * tile, y: (row + 1) * tile - stand } }))
  const doors = [
    ...(back ? at('S').map((cell) => Object.assign(cell, { id: 'in', to: back.id, arrive: 'out' })) : []),
    ...(next ? at('E').map((cell) => Object.assign(cell, { id: 'out', to: next.id, arrive: 'in' })) : []),
  ]
  return {
    format: 1,
    id: level.id,
    kind: 'places',
    doors,
    checkpoints: at('p').map((cell, index) => Object.assign(cell, { id: `lamp-${index}` })),
    signs: [],
  }
}

/** Every file made from the maps, by its path in `public/`, in the form that `automata check` keeps files in. */
export const mapFiles = (): Record<string, string> =>
  Object.fromEntries(
    levels.flatMap((level) => {
      const map = { ...mapFile(level), uid: firstUid('tilemap2D', `map-${level.id}`) }
      const places = { ...placesFile(level), uid: firstUid('places', level.id) }
      return [
        [`levels/map-${level.id}.json`, writeContent(tilemap2D, map)],
        [`levels/${level.id}.json`, writeContent(placesKind, places)],
      ]
    }),
  )

if (import.meta.main)
  for (const [path, body] of Object.entries(mapFiles()))
    writeFileSync(join(import.meta.dirname, '../public', path), body)
