import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  geometryOfPaths,
  geometryOfScene,
  geometryOfTilemap,
  simplifyMapGeometry,
  type MapGeometry,
} from '@automataframework/extensions/maps'
import type { PathsFile } from '@automataframework/extensions/paths'

function block(...indices: number[]) {
  const tiles = Array<number>(1024).fill(0)
  for (const index of indices) tiles[index] = 1
  return tiles
}

function corners(left: number, top: number, right: number, bottom: number) {
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ]
}

const paint = block()
paint[33] = 2
paint[63] = 3
const tilemap = {
  kind: 'tilemap2D',
  format: 1,
  id: 'garden',
  tiles: 'stone',
  tileSize: 4,
  solid: { 1: 'solid', 3: 'one-way' },
  layers: [
    { id: 'paint', blocks: { '0,-1': paint } },
    { id: 'west', blocks: { '-1,0': block(31, 63, 95) } },
    { id: 'east', blocks: { '0,0': block(0, 1, 32, 33, 64, 128), '-1,0': block(31) } },
  ],
} as const

test('three layers merge across block seams and duplicates, but split at span changes and gaps', () => {
  const geometry = geometryOfTilemap(tilemap)
  expect(geometry.unit).toBe('pixel')
  expect(geometry.bounds2D).toEqual({ x: -4, y: -124, width: 132, height: 144 })
  expect(geometry.floors[0]!.walls2D).toEqual([])
  expect(geometry.floors[0]!.areas).toEqual([
    { id: 'area-1', kind: 'solid', loops2D: [corners(124, -124, 128, -120)] },
    { id: 'area-2', kind: 'solid', loops2D: [corners(-4, 0, 8, 8)] },
    { id: 'area-3', kind: 'solid', loops2D: [corners(-4, 8, 4, 12)] },
    { id: 'area-4', kind: 'solid', loops2D: [corners(0, 16, 4, 20)] },
  ])
  const west = geometryOfTilemap(tilemap, ['west'])
  expect(west.bounds2D).toEqual({ x: -4, y: 0, width: 4, height: 12 })
  expect(west.floors[0]!.areas).toEqual([{ id: 'area-1', kind: 'solid', loops2D: [corners(-4, 0, 0, 12)] }])
  expect(geometryOfTilemap(tilemap, []).floors[0]!.areas).toEqual([])
})

test('every surface in the solid table contributes to the merged outline', () => {
  const tiles = block()
  tiles.splice(0, 5, 1, 2, 3, 4, 5)
  const geometry = geometryOfTilemap({
    tileSize: 4,
    solid: { 1: 'solid', 2: 'one-way', 3: 'slope-up', 4: 'slope-down' },
    layers: [{ id: 'terrain', blocks: { '0,0': tiles } }],
  })
  expect(geometry.floors[0]!.areas).toEqual([{ id: 'area-1', kind: 'solid', loops2D: [corners(0, 0, 16, 4)] }])
  expect(geometry.bounds2D.width).toBe(20)
})

test('paths require a grid or graph', () => {
  expect(() => geometryOfPaths({})).toThrow('Paths need a grid or graph.')
})

test('graph edges must reference known places', () => {
  const graph = {
    places: [{ id: 'gate', position2D: { x: 0, y: 0 } }],
    edges: [{ from: 'gate', to: 'tower' }],
  }
  expect(() => geometryOfPaths({ graph })).toThrow('Unknown place on edge gate to tower')
})

test('empty grid rows produce an empty floor', () => {
  for (const rows of [[], ['']]) {
    const geometry = geometryOfPaths({ grid: { rows, cellSize: 3 } })
    expect(geometry.bounds2D).toEqual({ x: 0, y: 0, width: 0, height: 0 })
    expect(geometry.floors[0]!.areas).toEqual([])
  }
})

test('grid bounds include the blocked border while only open runs form floors', () => {
  const paths: PathsFile = {
    kind: 'paths',
    id: 'maze',
    format: 2,
    grid: { rows: ['#####', '#..#.', '#..#.', '#...#'], cellSize: 3, diagonals: false },
  }
  const geometry = geometryOfPaths(paths)
  expect(geometry.bounds2D).toEqual({ x: 0, y: 0, width: 15, height: 12 })
  expect(geometry.floors[0]!.areas).toEqual([
    { id: 'area-1', kind: 'floor', loops2D: [corners(3, 3, 9, 9)] },
    { id: 'area-2', kind: 'floor', loops2D: [corners(12, 3, 15, 9)] },
    { id: 'area-3', kind: 'floor', loops2D: [corners(3, 9, 12, 12)] },
  ])
})

test('graph includes isolated places in five percent margins and draws each link once', () => {
  const start = { x: -10, y: 10 },
    end = { x: 10, y: 20 },
    far = { x: 30, y: 30 }
  const graph = {
    places: [
      { id: 'start', position2D: start },
      { id: 'end', position2D: end },
      { id: 'far', position2D: far },
      { id: 'island', position2D: { x: 90, y: 50 } },
    ],
    edges: [
      { from: 'start', to: 'end', cost: 2 },
      { from: 'far', to: 'end', cost: 1, oneWay: true },
    ],
  }
  const geometry = geometryOfPaths({ graph })
  expect(geometry.bounds2D).toEqual({ x: -15, y: 8, width: 110, height: 44 })
  expect(geometry.floors[0]!.lines2D).toEqual([
    { a2D: start, b2D: end },
    { a2D: far, b2D: end },
  ])
})

test('a scene rejects an unknown tilemap', () => {
  expect(() => geometryOfScene({ objects: [], tilemaps: ['yard'] }, {})).toThrow('Unknown tilemap yard')
})

test('a scene rejects a cycle in the parent chain of a room', () => {
  const objects = [
    { id: 'hall', parent: 'house', components: { area2D: {} } },
    { id: 'house', parent: 'hall' },
  ]
  expect(() => geometryOfScene({ objects }, {})).toThrow('Loop in scene at hall')
})

test('starter yard has no colliders, rooms or maps', () => {
  const yard = JSON.parse(readFileSync(new URL('./yard.json', import.meta.url), 'utf8'))
  const geometry = geometryOfScene(yard, {})
  expect(geometry.bounds2D).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  expect(geometry.floors).toEqual([
    { id: 'floor-1', from: -Infinity, to: Infinity, areas: [], walls2D: [], doors2D: [], lines2D: [] },
  ])
})

test('scene bounds combine referenced tilemaps, including paint, and transformed rooms', () => {
  const scene = {
    tilemaps: ['yard', 'hill'],
    objects: [
      { id: 'parent', position2D: { x: 140, y: 30 }, scale: 2 },
      {
        id: 'hall',
        parent: 'parent',
        position2D: { x: 5, y: 1 },
        rotation: 90,
        components: { area2D: { kind: 'death', size2D: { x: 4, y: 2 } } },
      },
    ],
  }
  const hill = { ...tilemap, layers: [{ id: 'ridge', blocks: { '-2,0': block(0) } }] }
  const geometry = geometryOfScene(scene, { yard: tilemap, hill, unused: { ...hill, tileSize: 100 } })
  expect(geometry.bounds2D).toEqual({ x: -256, y: -124, width: 408, height: 160 })
  const areas = geometry.floors[0]!.areas
  expect(areas).toHaveLength(6)
  expect(areas[4]!.loops2D).toEqual([corners(-256, 0, -252, 4)])
  expect(areas[5]).toEqual({
    id: 'area-6',
    kind: 'floor',
    room: 'hall',
    loops2D: [
      [
        { x: 152, y: 28 },
        { x: 152, y: 36 },
        { x: 148, y: 36 },
        { x: 148, y: 28 },
      ],
    ],
  })
})

test('scene area ids are unique and repeatable across maps, colliders and rooms', () => {
  const shapes = [
    { shape: 'circle', radius: 4 },
    { shape: 'box', size2D: { x: 2, y: 3 } },
  ]
  const components = { body2D: { type: 'static', shapes }, area2D: {} }
  const scene = {
    tilemaps: ['yard', 'hill'],
    objects: [
      { id: 'hall', components },
      { id: 'gate', components },
    ],
  }
  const maps = { yard: tilemap, hill: tilemap }
  const areas = geometryOfScene(scene, maps).floors[0]!.areas
  const ids = areas.map((area) => area.id)
  expect(areas).toHaveLength(14)
  expect(new Set(ids).size).toBe(areas.length)
  expect(geometryOfScene(scene, maps).floors[0]!.areas.map((area) => area.id)).toEqual(ids)
  expect(areas.at(-1)).toMatchObject({ room: 'gate', loops2D: [corners(-0.5, -0.5, 0.5, 0.5)] })
})

test('static shapes use local offsets and rotations before object transforms', () => {
  const shapes = [
    { id: 'wall', shape: 'box', size2D: { x: 4, y: 2 }, position2D: { x: 3, y: 0 }, rotation: 90 },
    {
      id: 'ramp',
      shape: 'hull',
      points2D: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 0, y: 1 },
      ],
    },
    { id: 'pillar', shape: 'circle', radius: 2 },
    { id: 'rail', shape: 'capsule', radius: 1, height: 6 },
  ]
  const objects = [
    {
      id: 'gate',
      position2D: { x: 20, y: 30 },
      scale: 2,
      rotation: 90,
      components: { body2D: { type: 'static', shapes } },
    },
    { id: 'player', components: { body2D: { type: 'rigidbody', shapes } } },
    { id: 'lift', components: { body2D: { type: 'kinematic', shapes } } },
  ]
  const geometry = geometryOfScene({ objects }, {})
  expect(geometry.bounds2D).toEqual({ x: 14, y: 26, width: 12, height: 12 })
  const areas = geometry.floors[0]!.areas
  expect(areas.map((area) => area.kind)).toEqual(['solid', 'solid', 'solid', 'solid'])
  expect(areas[0]!.loops2D[0]!).toEqual([
    { x: 24, y: 38 },
    { x: 16, y: 38 },
    { x: 16, y: 34 },
    { x: 24, y: 34 },
  ])
  expect(areas[1]!.loops2D[0]!).toEqual([
    { x: 20, y: 30 },
    { x: 20, y: 34 },
    { x: 18, y: 30 },
  ])
  expect(areas[2]!.loops2D[0]!).toHaveLength(16)
  for (const { x, y } of areas[2]!.loops2D[0]!) expect(Math.hypot(x - 20, y - 30)).toBeCloseTo(4)
  expect(areas[3]!.loops2D[0]!).toHaveLength(18)
})

test('simplification cleans outlines, holes and all segment lists without mutating the input', () => {
  const outer = corners(0, 0, 10, 10)
  const hole = corners(2, 2, 8, 8)
  const loops2D = [
    [{ x: 0, y: 5 }, outer[0]!, { x: 5, y: 0.00001 }, ...outer.slice(1), outer[3]!],
    [hole[0]!, { x: 5, y: 2 }, ...hole.slice(1), hole[0]!],
  ]
  const link = { a2D: outer[0]!, b2D: outer[1]! }
  const segments = [link, { a2D: outer[0]!, b2D: { x: 0, y: 0 } }]
  const geometry: MapGeometry = {
    bounds2D: { x: 0, y: 0, width: 10, height: 10 },
    unit: 'metre',
    floors: [
      {
        id: 'upper',
        from: 3,
        to: 6,
        areas: [{ id: 'reading', kind: 'floor', room: 'library', loops2D }],
        walls2D: segments,
        doors2D: segments.map((segment) => ({ ...segment, kind: 'door' })),
        lines2D: segments,
      },
    ],
  }
  const original = structuredClone(geometry)
  expect(simplifyMapGeometry(geometry).floors[0]).toEqual({
    id: 'upper',
    from: 3,
    to: 6,
    areas: [{ id: 'reading', kind: 'floor', room: 'library', loops2D: [outer, hole] }],
    walls2D: [link],
    doors2D: [{ ...link, kind: 'door' }],
    lines2D: [link],
  })
  expect(geometry).toEqual(original)
})

test('simplification drops an exactly collinear vertex even with zero width and height', () => {
  const outline = corners(0, 0, 2, 2)
  const loop = [outline[0]!, { x: 1, y: 0 }, ...outline.slice(1)]
  const geometry = geometryOfPaths({ grid: { rows: ['.'], cellSize: 2 } })
  const floor = geometry.floors[0]!
  const areas = [{ ...floor.areas[0]!, loops2D: [loop] }]
  const bounds2D = { x: 0, y: 0, width: 0, height: 0 }
  const result = simplifyMapGeometry({ ...geometry, bounds2D, floors: [{ ...floor, areas }] })
  expect(result.floors[0]!.areas[0]!.loops2D).toEqual([outline])
})

test('simplification keeps the original loop if fewer than three corners would survive', () => {
  const loop = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
  ]
  const geometry = geometryOfPaths({ grid: { rows: ['.'], cellSize: 2 } })
  const floor = geometry.floors[0]!
  const areas = [{ ...floor.areas[0]!, loops2D: [loop] }]
  const result = simplifyMapGeometry({ ...geometry, floors: [{ ...floor, areas }] })
  expect(result.floors[0]!.areas).toEqual(areas)
})
