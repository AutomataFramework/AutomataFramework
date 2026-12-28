import { expect, test } from 'bun:test'
import { dungeonMap } from '../../../examples/dungeon/map.ts'
import { type Tilemap2D } from '../src/scene/tilemap.ts'
import { lightQualityPresets2D, tilemapNotes2D } from '../src/light/index.ts'
import { contours, joinRuns } from '../src/light/geometry/contours.ts'
import { tileShapes } from '../src/light/geometry/tiles.ts'
import { blockers } from '../src/light/geometry/polygon.ts'
import { radialMap } from '../src/light/reference.ts'
import { select } from '../src/light/rank.ts'

const origin = () => ({ x: 0, y: 0, scale: 1, plane: 0 })
const torch = { id: 'torch', type: 'point', colour: '#ffffff', plane: 0, x: 176, y: 236, radius: 300 } as const
const view = { left: 0, top: 0, right: 640, bottom: 360 }
const medium = lightQualityPresets2D.medium

function field(fill: (x: number, y: number) => number, count = 1): Tilemap2D {
  const blocks: Record<string, number[]> = {}
  for (let column = 0; column < count; column++) {
    blocks[column + ',0'] = Array.from({ length: 1024 }, (_, index) =>
      fill(column * 32 + (index % 32), Math.floor(index / 32)),
    )
  }
  return { ...dungeonMap(), layers: [{ id: 'walls', blocks }] }
}

function sample(map: Tilemap2D, x: number, y: number, litInside = false) {
  const shapes = tileShapes()('wall', { litInside }, map, origin)
  const lamp = { ...torch, x, y }
  const edges = shapes.flatMap((shape) => Array.from(blockers(shape, lamp).values()))
  const read = radialMap(edges, lamp.radius, 1024)
  return (across: number, down: number) => read(across - x, down - y).shadow
}

test('a 40 by 30 room has twelve runs in two blocks, eight after joining the four horizontal seams', () => {
  const room = field((x, y) => Number(x < 40 && y < 30 && (!x || x === 39 || !y || y === 29)), 2)
  const read = contours()
  const before = read(room, room.layers[0]!)
  expect(before.map((item) => item.edges.length)).toEqual([6, 6])
  expect(joinRuns(before.flatMap((item) => item.edges))).toHaveLength(8)
  const inside = structuredClone(room)
  const interior = inside.layers[0]!.blocks['0,0'] as number[]
  interior[5 * 32 + 5] = 1
  const changed = read(inside, inside.layers[0]!)
  expect(changed[0]!.edges).toHaveLength(10)
  expect(changed[1]).toBe(before[1]!)
  const edited = structuredClone(inside)
  const wall = edited.layers[0]!.blocks['0,0'] as number[]
  wall[31] = 0
  const after = read(edited, edited.layers[0]!)
  expect(after[0]!.block).not.toBe(changed[0]!.block)
  expect(after[1]!.block).toBe(before[1]!.block)
  expect(after[1]!.edges).toContainEqual([32, 1, 32, 0])
  expect(read(edited, edited.layers[0]!)).toBe(after)
  const filled = field((x, y) => Number(x < 40 && y < 30), 2)
  expect(read(filled, filled.layers[0]!).flatMap((item) => item.edges)).toHaveLength(6)
})

test('the dungeon has 38 joined edges and the torch cannot reach the next room', () => {
  const map = dungeonMap()
  const shapes = tileShapes()('walls', {}, map, origin)
  expect(joinRuns(shapes.flatMap((shape) => shape.edges))).toHaveLength(38)
  const low = select([torch], shapes, [], view, lightQualityPresets2D.low)
  expect(low.segments).toBe(22)
  expect(low.lowered).toEqual([])
  const shadow = sample(map, torch.x, torch.y)
  expect(shadow(180, 90)).toBe(false)
  expect(shadow(48, 100)).toBe(true)
  for (let y = 48; y < 304; y++) expect(shadow(400, y)).toBe(true)
})

test('each ramp blocks below its slant and leaves the open half lit', () => {
  for (const tile of [2, 3]) {
    const map = field((x, y) => (x === 2 && y === 2 ? tile : 0))
    const shadow = sample(map, 40, 8)
    expect(shadow(tile === 2 ? 35 : 45, 38)).toBe(false)
    expect(shadow(tile === 2 ? 45 : 35, 38)).toBe(true)
    expect(shadow(40, 56)).toBe(true)
  }
  const platform = field((x, y) => (x === 2 && y === 2 ? 4 : 0))
  expect(tileShapes()('floor', {}, platform, origin)[0]!.edges).toHaveLength(0)
  expect(sample(platform, 40, 8)(40, 56)).toBe(false)
})

test('a torch opens just its own cell and litInside leaves the top of a wall lit', () => {
  const map = field((x, y) => Number(x === 2 && y <= 5))
  const shadow = sample(map, 40, 40)
  expect(shadow(8, 40)).toBe(false)
  expect(shadow(80, 40)).toBe(false)
  expect(shadow(40, 68)).toBe(true)
  expect(shadow(70, 90)).toBe(true)
  expect(sample(map, 8, 40)(40, 40)).toBe(true)
  expect(sample(map, 8, 40, true)(40, 40)).toBe(false)
  expect(sample(map, 8, 40, true)(64, 40)).toBe(true)
})

test('64 reference edges fit eight shadow rows and a block over the cap contributes no pieces', () => {
  const map = field((x, y) => Number(x % 2 && x < 9 && y % 2 && y < 9))
  const shapes = tileShapes()('walls', {}, map, origin)
  const lights = Array.from({ length: 8 }, (_, i) => ({ ...torch, id: String(i), x: 8 + i, y: 8 }))
  const kept = select(lights, shapes, [], view, medium)
  expect(kept.segments).toBe(64)
  expect(kept.rows).toHaveLength(8)
  expect(kept.lowered).toEqual([])
  for (const row of kept.rows) expect(row.pieces.length).toBeGreaterThan(0)
  const dropped = select(lights, shapes, [], view, { ...medium, maximumSegments: 63 })
  expect(dropped.segments).toBe(0)
  expect(dropped.rows.flatMap((row) => row.pieces)).toEqual([])
  expect(dropped.lowered).toEqual([{ setting: 'walls[0]', reason: 'maximumSegments' }])
})

test('selected layers use their own planes and notes follow parent placement', () => {
  const map = field((x, y) => Number(x === 1 && y === 0))
  const layer = { ...map.layers[0]!, id: 'far', plane: 'back' }
  const both = { ...map, layers: [layer, ...map.layers] }
  const shapes = tileShapes()('walls', { layers: ['far'] }, both, (plane) => ({
    ...origin(),
    plane: plane === 'back' ? 2 : 0,
  }))
  expect(shapes).toHaveLength(1)
  expect(blockers(shapes[0]!, torch).size).toBe(0)
  const scene = {
    format: 1,
    kind: 'scene2D',
    id: 'yard',
    objects: [
      { id: 'walls', components: { tilemapOccluder2D: { tilemap: map.id, layers: ['far'] } } },
      { id: 'holder', plane: 'back', position2D: { x: 16, y: 0 } },
      { id: 'lamp', parent: 'holder', components: { light2D: torch } },
      { id: 'other', position2D: { x: 16, y: 0 }, components: { light2D: { ...torch, id: 'second' } } },
    ],
  } as const
  expect(tilemapNotes2D(scene, [both])).toEqual([expect.stringContaining('torch is inside a solid tile')])
})

test('an equal-distance tile block loses on index and every later block is named', () => {
  const map = field((x, y) => Number(x % 32 === 2 && y === 2), 3)
  const shapes = tileShapes()('walls', {}, map, origin)
  const lamp = { ...torch, x: map.tileSize * 32, radius: 2000 }
  const selected = select([lamp], shapes.toReversed(), [], view, { ...medium, maximumSegments: 4 })
  expect(selected.segments).toBe(4)
  expect(selected.lowered).toEqual(['walls[1]', 'walls[2]'].map((setting) => ({ setting, reason: 'maximumSegments' })))
})
