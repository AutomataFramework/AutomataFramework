import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  floorAt,
  geometryOfNavigation,
  geometryOfSectors,
  simplifyMapGeometry,
  sliceFloors,
} from '@automataframework/extensions/maps'

const room: Parameters<typeof geometryOfSectors>[0] = JSON.parse(
  readFileSync(new URL('../fixtures/room.json', import.meta.url), 'utf8'),
)
const mesh: Parameters<typeof geometryOfNavigation>[0] = JSON.parse(
  readFileSync(new URL('../fixtures/navigation-mesh.json', import.meta.url), 'utf8'),
)

test('the lowest ceiling ends a split level and height ties sort by id', () => {
  const hall = { id: 'hall', low: -1, high: 9 }
  const alcove = { id: 'alcove', low: -1, high: 7 }
  const step = { id: 'step', low: 1, high: 3 }
  const roof = { id: 'roof', low: 3, high: 6 }
  const items = Object.freeze([roof, hall, step, alcove])
  expect(sliceFloors(items)).toEqual([
    { id: 'floor-1', from: -1, to: 3, items: [alcove, hall, step] },
    { id: 'floor-2', from: 3, to: Infinity, items: [roof] },
  ])
  expect(sliceFloors([])).toEqual([])
})

test('floorAt includes the lower boundary and falls back to the end floors', () => {
  const lower = { from: -2, to: 3 }
  const upper = { from: 3, to: 6 }
  const floors = [lower, upper]
  expect(floorAt([], 1)).toBeUndefined()
  for (const height of [undefined, -10, -2, 0, 2.99]) expect(floorAt(floors, height)).toBe(lower)
  for (const height of [3, 4, 6, 20]) expect(floorAt(floors, height)).toBe(upper)
})

function wall(x: number, y: number, endX: number, endY: number) {
  return { a2D: { x, y }, b2D: { x: endX, y: endY } }
}

test('a split-level dock shares the bay floor and leaves the roof wall intact', () => {
  const geometry = geometryOfSectors(room)
  expect(geometry.unit).toBe('metre')
  expect(geometry.bounds2D).toEqual({ x: 0, y: 0, width: 12, height: 17 })
  expect(geometry.floors).toHaveLength(1)
  expect(simplifyMapGeometry(geometry)).toEqual(geometry)
  const roof = { ...room.sectors[0]!, id: 'roof', floor: 8, ceiling: 11 }
  const { floors } = geometryOfSectors({ sectors: [roof, ...room.sectors], openings: room.openings })
  expect(floors.map(({ id, from, to, areas }) => [id, from, to, areas.map((area) => area.id)])).toEqual([
    ['floor-1', 0, 8, ['bay', 'dock']],
    ['floor-2', 8, Infinity, ['roof']],
  ])
  const [lower, upper] = floors
  expect(lower!.areas.map((area) => [area.kind, area.room])).toEqual([
    ['floor', 'hall'],
    ['floor', 'terrace'],
  ])
  expect(lower!.doors2D).toEqual([{ kind: 'open', ...wall(0.5, 3, 11.5, 3) }])
  expect(lower!.walls2D.filter(({ a2D, b2D }) => a2D.y === 3 && b2D.y === 3)).toEqual([
    wall(0, 3, 0.5, 3),
    wall(11.5, 3, 12, 3),
    wall(12, 3, 11.5, 3),
    wall(0.5, 3, 0, 3),
  ])
  expect(upper!.doors2D).toEqual([])
  expect(upper!.walls2D).toContainEqual(wall(0, 3, 12, 3))
  expect(floorAt(floors, 8)).toBe(upper)
})

test('only open and step passages cut the shared wall of a split level', () => {
  const kinds = ['door', 'step', 'open', 'window', 'partition'] as const
  const openings = kinds.map((kind, index) => ({
    from: 'bay',
    to: 'dock',
    kind,
    a2D: [index + 1, 3] as const,
    b2D: [index + 0.5, 3] as const,
  }))
  const { floors } = geometryOfSectors({ sectors: room.sectors, openings })
  expect(floors).toHaveLength(1)
  expect(floors[0]!.doors2D).toEqual(
    kinds.map((kind, index) => ({ kind, a2D: { x: index + 1, y: 3 }, b2D: { x: index + 0.5, y: 3 } })),
  )
  expect(floors[0]!.walls2D.filter(({ a2D, b2D }) => a2D.y === 3 && b2D.y === 3)).toEqual([
    wall(0, 3, 1.5, 3),
    wall(2, 3, 2.5, 3),
    wall(3, 3, 12, 3),
    wall(12, 3, 3, 3),
    wall(2.5, 3, 2, 3),
    wall(1.5, 3, 0, 3),
  ])
})

test('solid sectors retain hole walls and simplify collinear corners', () => {
  const sector = {
    id: 'block',
    region: 'yard',
    walkable: false,
    floor: 0,
    ceiling: 4,
    loop2D: [
      [0, 0],
      [3, 0],
      [6, 0],
      [6, 6],
      [0, 6],
    ],
    holes2D: [
      [
        [1, 1],
        [1, 2],
        [2, 1],
      ],
    ],
  } as const
  const floor = geometryOfSectors({ sectors: [sector], openings: [] }).floors[0]!
  expect(floor.areas[0]).toEqual({
    id: 'block',
    room: 'yard',
    kind: 'solid',
    loops2D: [
      [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
        { x: 6, y: 6 },
        { x: 0, y: 6 },
      ],
      [
        { x: 1, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 1 },
      ],
    ],
  })
  expect(floor.walls2D).toHaveLength(8)
  expect(floor.walls2D).toContainEqual(wall(2, 1, 1, 1))
})

test('a reversed diagonal opening spans two edges without cutting the other sides', () => {
  const sector = {
    id: 'west',
    region: 'hall',
    floor: 0,
    ceiling: 4,
    loop2D: [
      [0, 0],
      [3, 3],
      [6, 6],
      [0, 6],
    ],
  } as const
  const east = {
    ...sector,
    id: 'east',
    loop2D: [
      [0, 0],
      [6, 0],
      [6, 6],
    ],
  } as const
  const [floor] = geometryOfSectors({
    sectors: [east, sector],
    openings: [{ from: 'east', to: 'west', kind: 'open', a2D: [5, 5], b2D: [1, 1] }],
  }).floors
  expect(floor!.walls2D).toEqual([
    wall(0, 0, 6, 0),
    wall(6, 0, 6, 6),
    wall(6, 6, 5, 5),
    wall(1, 1, 0, 0),
    wall(0, 0, 1, 1),
    wall(5, 5, 6, 6),
    wall(6, 6, 0, 6),
    wall(0, 6, 0, 0),
  ])
})

test('the baked mesh keeps the same perimeter on both storeys and omits the interior seam', () => {
  const geometry = geometryOfNavigation(mesh)
  expect(geometry.unit).toBe('metre')
  expect(geometry.bounds2D.x).toBe(0.4)
  expect(geometry.bounds2D.y).toBe(0.4)
  expect(geometry.bounds2D.width).toBeCloseTo(2.2)
  expect(geometry.bounds2D.height).toBeCloseTo(1.2)
  expect(geometry.floors).toHaveLength(2)
  expect(geometry.floors[0]!.from).toBeCloseTo(0.05)
  expect(geometry.floors[1]!.from).toBeCloseTo(5.05)
  for (const floor of geometry.floors) {
    expect(floor.areas.map((area) => area.kind)).toEqual(['floor', 'floor'])
    expect(floor.areas[0]!.loops2D).toEqual([
      [
        { x: 0.4, y: 0.4 },
        { x: 0.4, y: 1.6 },
        { x: 1.5, y: 1.6 },
        { x: 1.5, y: 0.4 },
      ],
    ])
    expect(floor.walls2D).toHaveLength(6)
    expect(floor.walls2D.every(({ a2D, b2D }) => a2D.x !== 1.5 || b2D.x !== 1.5)).toBe(true)
    expect(floor.doors2D).toEqual([])
  }
  expect(simplifyMapGeometry(geometry)).toEqual(geometry)
})

test('navigation uses the lowest vertex and counts edges across tiles on each floor', () => {
  const polys = [{ vertices: [0, 1, 2] }]
  const tiles = {
    slope: { vertices: [0, 4, 0, 2, 1, 0, 0, 1, 2], polys },
    neighbour: { vertices: [0, 1, 2, 2, 1, 0, 2, 1, 2], polys },
    roof: { vertices: [0, 3, 0, 2, 3, 0, 0, 3, 2], polys },
  }
  const { floors } = geometryOfNavigation({ mesh: { tiles } })
  expect(floors.map(({ from, to }) => [from, to])).toEqual([
    [1, 3],
    [3, Infinity],
  ])
  expect(floors[0]!.walls2D).toHaveLength(4)
  expect(floors[0]!.walls2D.every(({ a2D, b2D }) => a2D.x === b2D.x || a2D.y === b2D.y)).toBe(true)
  expect(floors[1]!.walls2D).toContainEqual(wall(2, 0, 0, 2))
})

test('an edge shared by three navigation polygons stays off the perimeter', () => {
  const tile = { vertices: [0, 0, 0, 2, 0, 0, 0, 0, 2], polys: [{ vertices: [0, 1, 2] }] }
  const tiles = { first: tile, second: tile, third: tile }
  const [floor] = geometryOfNavigation({ mesh: { tiles } }).floors
  expect(floor!.areas).toHaveLength(3)
  expect(floor!.walls2D).toEqual([])
})
