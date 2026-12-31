import { expect, test } from 'bun:test'
import type { MapFloor } from '../../../src/entries/maps.ts'
import { floorPaths } from '../../../src/ui-map/drawing/paths.ts'
import { mapPlan } from '../../../src/ui-map/drawing/plan.ts'
import { markerBounds, projection } from '../../../src/ui-map/drawing/projection.ts'

const bounds2D = { x: -6, y: 2, width: 12, height: 6 }
const outline = [
  { x: -6, y: 2 },
  { x: 6, y: 2 },
  { x: 0, y: 8 },
]
const hole = [
  { x: -1, y: 3 },
  { x: 1, y: 3 },
  { x: 0, y: 4 },
]
const edge = { a2D: outline[0]!, b2D: outline[1]! }
const floor: MapFloor = {
  id: 'lower',
  from: -1,
  to: 3,
  areas: [
    { id: 'room', kind: 'floor', loops2D: [outline, hole] },
    { id: 'column', kind: 'solid', loops2D: [hole] },
  ],
  walls2D: [edge],
  doors2D: [{ ...edge, kind: 'door' }],
  lines2D: [edge, { a2D: outline[1]!, b2D: outline[2]! }],
}
const upper = { ...floor, id: 'upper', from: 3, to: 6, areas: [], walls2D: [], doors2D: [] }
const plan = { id: 'plan', kind: 'mapGeometry', unit: 'metre', bounds2D, floors: [upper, floor] }
const chart = { id: 'chart', kind: 'map', legend: [], places: [], source: { type: 'geometry', geometry: 'plan' } }

test('each floor caches at most five paths with closed subpaths for evenodd holes', () => {
  const paths = floorPaths(floor)
  expect(paths).toEqual([
    ['floor', 'M-6 2L6 2L0 8ZM-1 3L1 3L0 4Z'],
    ['solid', 'M-1 3L1 3L0 4Z'],
    ['wall', 'M-6 2L6 2'],
    ['door', 'M-6 2L6 2'],
    ['line', 'M-6 2L6 2M6 2L0 8'],
  ])
  expect(floorPaths(upper)).toEqual([paths[4]!])
  expect(floorPaths({ ...upper, lines2D: [] })).toEqual([])
  expect(floorPaths(floor)).toBe(paths)
  expect(floorPaths({ ...floor })).not.toBe(paths)
})

test('automatic and named drawings share floor paths and fit the same offset bounds', () => {
  const automatic = mapPlan({ plan })
  const named = mapPlan({ chart, plan }, 'chart')
  expect(automatic.layer().floor).toBe(floor)
  expect(named.layer(3).floor).toBe(upper)
  expect(floorPaths(named.layer(1).floor!)).toBe(floorPaths(automatic.layer().floor!))
  const fit = projection(132, 72, named.bounds2D!, 6, 1)
  expect(fit.world(6, 6)).toEqual({ x: -6, y: 2 })
  expect(fit.world(126, 66)).toEqual({ x: 6, y: 8 })
  expect(projection(132, 72, { ...bounds2D, width: 0, height: 0 }, 6, 1).world()).toEqual({ x: -6, y: 2 })
})

test('a picture replaces vectors and inherits source bounds unless the author supplies them', () => {
  const picture = { ...chart, picture: 'ink' }
  const drawing = mapPlan({ chart: picture, plan }, 'chart')
  expect(drawing.layer()).toEqual({ picture: 'ink' })
  expect(drawing.bounds2D).toEqual(bounds2D)
  const paper = { ...picture, bounds2D: { ...bounds2D, width: 42 }, floors: [{ ...upper, picture: 'roof' }, floor] }
  const atlas = mapPlan({ chart: paper }, 'chart')
  expect(atlas.bounds2D?.width).toBe(42)
  expect(atlas.layer(3)).toEqual({ picture: 'roof' })
  expect(atlas.layer(0)).toEqual({ picture: 'ink' })
})

test('grids and scenes use the same merged paths as automatic tilemaps', () => {
  const paths = { kind: 'paths', id: 'grid', grid: { rows: ['..'], cellSize: 4 } }
  const tiles = {
    kind: 'tilemap2D',
    id: 'tiles',
    tileSize: 4,
    solid: { 1: true },
    layers: [{ id: 'land', blocks: { '0,0': [1, 1] } }],
  }
  const scene = { kind: 'scene2D', id: 'yard', objects: [], tilemaps: ['tiles'] }
  const rectangle = 'M0 0L8 0L8 4L0 4Z'
  expect(floorPaths(mapPlan({ paths }).layer().floor!)).toEqual([['floor', rectangle]])
  for (const files of [{ tiles }, { scene, tiles }])
    expect(floorPaths(mapPlan(files).layer().floor!)).toEqual([['solid', rectangle]])
})

test('ambiguous sources leave a grid fitted to the live markers', () => {
  const empty = mapPlan({ plan, other: { ...plan, id: 'other' } })
  expect(empty.bounds2D).toBeUndefined()
  expect(empty.layer().floor).toBeUndefined()
  const position2D = { x: 512, y: -360 }
  const bounds = markerBounds([{ position2D }])
  expect(projection(120, 80, bounds, 6, 1).world()).toEqual(position2D)
})
