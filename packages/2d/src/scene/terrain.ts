import type { DeepReadonly, Vector2D } from '@automataframework/core'
import { neighbours, type Terrain2D } from './terrain-rules.ts'
import { blockSide, type Tilemap2D } from './tilemap.ts'

type Blocks = Tilemap2D['layers'][number]['blocks']
type Rules = { match: Terrain2D['match']; variants: Map<number, number[]> }

function rulesFor({ match, tiles }: Terrain2D): Rules {
  const variants = new Map<number, number[]>()
  for (const [tile, bits] of Object.entries(tiles)) {
    const choices = variants.get(bits) ?? []
    choices.push(Number(tile))
    variants.set(bits, choices)
  }
  return { match, variants }
}

function tileAt(blocks: Blocks, x: number, y: number) {
  const column = Math.floor(x / blockSide)
  const row = Math.floor(y / blockSide)
  const index = (y - row * blockSide) * blockSide + (x - column * blockSide)
  return blocks[column + ',' + row]?.[index] ?? 0
}

type TerrainAt = (x: number, y: number) => Rules | undefined

function chooseTile({ x, y }: Vector2D, rules: Rules, terrainAt: TerrainAt) {
  let bits = 0
  for (const [across, down, bit, required] of neighbours) {
    if (required && rules.match === 'sides') break
    if ((bits & required) === required && terrainAt(x + across, y + down) === rules) bits |= bit
  }
  const choices = rules.variants.get(bits)
  if (!choices) throw RangeError('Missing terrain tile for neighbour bits ' + bits)
  const place = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0
  return choices[place % choices.length]!
}

const key = (x: number, y: number) => x + ',' + y

/**
 * Return row-ordered writes for the stroke and the neighbours that can gain or lose a connection.
 * @param tilemap - Tile definitions and current layer contents.
 * @param layer - Layer ID to paint.
 * @param terrain - Terrain ID for the brush.
 * @param cells - Grid cells in the stroke.
 */
export function paintTerrain2D(
  tilemap: DeepReadonly<Tilemap2D>,
  layer: string,
  terrain: string,
  cells: readonly Vector2D[],
): readonly { readonly cell: Vector2D; readonly tile: number }[] {
  const blocks = tilemap.layers.find(({ id }) => id === layer)?.blocks
  if (!blocks) throw RangeError('Unknown layer ' + layer)
  const owners = new Map<number, Rules>()
  let brush: Rules | undefined
  for (const entry of tilemap.terrains ?? []) {
    const rules = rulesFor(entry)
    if (entry.id === terrain) brush = rules
    for (const tile of Object.keys(entry.tiles)) owners.set(Number(tile), rules)
  }
  if (!brush) throw RangeError('Unknown terrain ' + terrain)

  const stroke = new Map<string, Vector2D>()
  for (const { x, y } of cells) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw RangeError('Give a cell a whole column and row.')
    stroke.set(key(x, y), { x, y })
  }
  const previous = (x: number, y: number) => owners.get(tileAt(blocks, x, y))
  const current: TerrainAt = (x, y) => (stroke.has(key(x, y)) ? brush : previous(x, y))
  const affected = new Map(stroke)
  for (const { x, y } of stroke.values()) {
    const old = previous(x, y)
    for (const [across, down, , corner] of neighbours) {
      const cell = { x: x + across, y: y + down }
      const rules = current(cell.x, cell.y)
      if (rules && (rules === brush || rules === old) && (!corner || rules.match === 'corners'))
        affected.set(key(cell.x, cell.y), cell)
    }
  }
  return [...affected.values()]
    .toSorted((one, two) => one.y - two.y || one.x - two.x)
    .map((cell) => ({ cell, tile: chooseTile(cell, current(cell.x, cell.y)!, current) }))
}
