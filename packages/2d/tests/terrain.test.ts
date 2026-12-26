import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { writeContent } from '@automataframework/core'
import { paintTerrain2D, tilemap2D, type Terrain2D, type Tilemap2D } from '../src/index.ts'

const example = (name: string) =>
  readFileSync(new URL('../../../docs/examples/' + name + '.json', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const meadow = tilemap2D.schema.parse(JSON.parse(example('terrain-map')))
const grass = meadow.terrains![0]!
const around = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const
const centre = { x: 0, y: 0 }

// Enumerate each independent corner choice for a given set of sides.
function masks(sides: number) {
  let cases = [sides]
  for (const [pair, bit] of [
    [3, 16],
    [6, 32],
    [12, 64],
    [9, 128],
  ] as const)
    if ((sides & pair) === pair) cases = cases.concat(cases.map((bits) => bits + bit))
  return cases
}
const mud: Terrain2D = {
  id: 'mud',
  label: 'Mud',
  match: 'corners',
  tiles: Object.fromEntries(
    Object.values(grass.tiles)
      .flatMap(masks)
      .map((bits) => [100 + bits, bits]),
  ),
}

test('all 16 side and 47 corner patterns select the matching tile', () => {
  const map = tilemap2D.schema.parse({ ...meadow, terrains: [grass, mud] })
  for (const terrain of [grass, mud]) {
    expect(Object.keys(terrain.tiles)).toHaveLength(terrain === grass ? 16 : 47)
    for (const [tile, bits] of Object.entries(terrain.tiles)) {
      const stroke = around.filter((_, index) => bits & (1 << index)).map(([x, y]) => ({ x, y }))
      const writes = paintTerrain2D(map, 'field', terrain.id, [centre, ...stroke])
      expect(writes.find(({ cell }) => !cell.x && !cell.y)?.tile).toBe(Number(tile))
    }
  }
  const diagonal = paintTerrain2D(map, 'field', 'mud', [centre, { x: 1, y: 1 }, { x: 1, y: 0 }])
  expect(diagonal[0]?.tile).toBe(102)
})

test('a stroke repairs both terrains across negative block boundaries without mutating the map', () => {
  const left = Array<number>(1024).fill(0)
  const right = left.slice()
  left[31] = 102
  right[0] = 108
  right[1] = 1
  const map: Tilemap2D = {
    ...meadow,
    terrains: [grass, mud],
    layers: [{ id: 'field', blocks: { '-1,0': left, '0,0': right } }],
  }
  const before = structuredClone(map)
  expect(paintTerrain2D(map, 'field', 'grass', [centre])).toEqual([
    { cell: { x: -1, y: 0 }, tile: 100 },
    { cell: centre, tile: 3 },
    { cell: { x: 1, y: 0 }, tile: 9 },
  ])
  expect(map).toEqual(before)
})

test('reversing, repeating and repainting a stroke writes identical bytes including variants', () => {
  const blocks: Record<string, number[]> = { '0,0': Array<number>(1024).fill(0) }
  const tiles = { ...grass.tiles, 17: 0 }
  const map = { ...meadow, terrains: [{ ...grass, tiles }], layers: [{ id: 'field', blocks }] }
  const cells = [centre, { x: 3, y: 0 }, { x: 1, y: 4 }, { x: 2, y: 4 }]
  const first = paintTerrain2D(map, 'field', 'grass', cells)
  expect(first.map(({ tile }) => tile)).toEqual([1, 17, 3, 9])
  for (const { cell, tile } of first) blocks['0,0']![32 * cell.y + cell.x] = tile
  const second = paintTerrain2D(map, 'field', 'grass', [...cells.toReversed(), centre])
  expect(JSON.stringify(second)).toBe(JSON.stringify(first))
})

test('a map without terrains keeps its bytes and ambiguous terrain tables fail validation', () => {
  const original = example('tilemap2D')
  expect(writeContent(tilemap2D, tilemap2D.schema.parse(JSON.parse(original)))).toBe(original)
  for (const terrains of [
    [grass, grass],
    [grass, { ...grass, id: 'other' }],
    [{ ...grass, tiles: { 1: 0 } }],
    [{ ...mud, tiles: { ...mud.tiles, 100: 16 } }],
    [{ ...grass, tiles: { ...grass.tiles, 0: 0 } }],
  ])
    expect(tilemap2D.schema.safeParse({ ...meadow, terrains }).success).toBe(false)
  expect(() => paintTerrain2D(meadow, 'field', 'water', [centre])).toThrow('water')
  expect(() => paintTerrain2D(meadow, 'field', 'grass', [{ x: 0.25, y: 0 }])).toThrow()
})
