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
  expect(geometry.floors[0]!.areas2D).toEqual([
    { kind: 'solid', points2D: corners(-4, 0, 8, 8) },
    { kind: 'solid', points2D: corners(-4, 8, 4, 12) },
    { kind: 'solid', points2D: corners(0, 16, 4, 20) },
  ])
  const west = geometryOfTilemap(tilemap, ['west'])
  expect(west.bounds2D).toEqual({ x: -4, y: 0, width: 4, height: 12 })
  expect(west.floors[0]!.areas2D).toEqual([{ kind: 'solid', points2D: corners(-4, 0, 0, 12) }])
  expect(geometryOfTilemap(tilemap, []).floors[0]!.areas2D).toEqual([])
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
  expect(geometry.floors[0]!.areas2D).toEqual([
    { kind: 'floor', points2D: corners(3, 3, 9, 9) },
    { kind: 'floor', points2D: corners(12, 3, 15, 9) },
    { kind: 'floor', points2D: corners(3, 9, 12, 12) },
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
    { from2D: start, to2D: end },
    { from2D: far, to2D: end },
  ])
})

test('starter yard has no colliders, rooms or maps', () => {
  const yard = JSON.parse(readFileSync(new URL('./yard.json', import.meta.url), 'utf8'))
  const geometry = geometryOfScene(yard, {})
  expect(geometry.bounds2D).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  expect(geometry.floors).toEqual([{ id: 'ground', areas2D: [], walls2D: [], lines2D: [] }])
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
  const areas = geometry.floors[0]!.areas2D
  expect(areas).toHaveLength(5)
  expect(areas[3]!.points2D).toEqual(corners(-256, 0, -252, 4))
  expect(areas[4]).toEqual({
    kind: 'floor',
    room: 'hall',
    points2D: [
      { x: 152, y: 28 },
      { x: 152, y: 36 },
      { x: 148, y: 36 },
      { x: 148, y: 28 },
    ],
  })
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
  const areas = geometry.floors[0]!.areas2D
  expect(areas.map((area) => area.kind)).toEqual(['solid', 'solid', 'solid', 'solid'])
  expect(areas[0]!.points2D).toEqual([
    { x: 24, y: 38 },
    { x: 16, y: 38 },
    { x: 16, y: 34 },
    { x: 24, y: 34 },
  ])
  expect(areas[1]!.points2D).toEqual([
    { x: 20, y: 30 },
    { x: 20, y: 34 },
    { x: 18, y: 30 },
  ])
  expect(areas[2]!.points2D).toHaveLength(16)
  for (const { x, y } of areas[2]!.points2D) expect(Math.hypot(x - 20, y - 30)).toBeCloseTo(4)
  expect(areas[3]!.points2D).toHaveLength(18)
})

test('simplification handles the loop seam, near-collinear vertices and both segment lists without mutation', () => {
  const loop = corners(0, 0, 10, 10)
  const points2D = [{ x: 0, y: 5 }, loop[0]!, { x: 5, y: 0.00001 }, ...loop.slice(1), loop[3]!]
  const link = { from2D: loop[0]!, to2D: loop[1]! }
  const segments = [link, { from2D: loop[0]!, to2D: { x: 0, y: 0 } }]
  const geometry: MapGeometry = {
    bounds2D: { x: 0, y: 0, width: 10, height: 10 },
    unit: 'metre',
    floors: [
      { id: 'upper', areas2D: [{ kind: 'floor', room: 'library', points2D }], walls2D: segments, lines2D: segments },
    ],
  }
  const result = simplifyMapGeometry(geometry)
  expect(result.floors[0]).toEqual({
    id: 'upper',
    areas2D: [{ kind: 'floor', room: 'library', points2D: loop }],
    walls2D: [link],
    lines2D: [link],
  })
  expect(geometry.floors[0]!.areas2D[0]!.points2D).toHaveLength(7)
  expect(geometry.floors[0]!.walls2D).toHaveLength(2)
})
