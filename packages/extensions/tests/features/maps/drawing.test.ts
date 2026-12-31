import { expect, test } from 'bun:test'
import type { Host } from '@automataframework/shell/kit'
import type { MapFile, MapFloor } from '../../../src/entries/maps.ts'
import { glyphNames } from '../../../src/maps/glyphs.ts'
import { glyphs } from '../../../src/ui-map/drawing/glyphs.ts'
import type { MapMarker } from '../../../src/ui-map/drawing/markers.ts'
import { floorPaths } from '../../../src/ui-map/drawing/paths.ts'
import { currentMap, mapPlan } from '../../../src/ui-map/drawing/plan.ts'
import { markerBounds, projection } from '../../../src/ui-map/drawing/projection.ts'

const bounds2D = { x: -6, y: 2, width: 12, height: 6 }
const outline = [
  { x: -6, y: 2 },
  { x: 6, y: 2 },
  { x: 0, y: 8 },
] as const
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
  expect(drawing.layer()).toEqual({ picture: 'ink', floor: undefined, rooms: [] })
  expect(drawing.bounds2D).toEqual(bounds2D)
  const paper = { ...picture, bounds2D: { ...bounds2D, width: 42 }, floors: [{ ...upper, picture: 'roof' }, floor] }
  const atlas = mapPlan({ chart: paper }, 'chart')
  expect(atlas.bounds2D?.width).toBe(42)
  expect(atlas.layer(3)).toEqual({ picture: 'roof', floor: undefined, rooms: [] })
  expect(atlas.layer(0)).toEqual({ picture: 'ink', floor: undefined, rooms: [] })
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

test('each map glyph name has exactly one distinct drawing', () => {
  expect(Object.keys(glyphs).toSorted()).toEqual(glyphNames.toSorted())
  expect(new Set(Object.values(glyphs)).size).toBe(18)
})

test('room labels weight floor polygons, subtract holes and stay on their floor over pictures', () => {
  const room = { id: 'one', room: 'hall', kind: 'floor', loops2D: [outline, hole] }
  const wing = { ...room, id: 'two', loops2D: [hole.map(({ x, y }) => ({ x: x + 36, y })).toReversed()] }
  const areas = [
    room,
    wing,
    { ...room, id: 'post', kind: 'solid' },
    { ...room, room: 'empty', loops2D: [[...outline.slice(0, 2), outline[0]]] },
  ]
  const files = {
    plan: { ...plan, floors: [{ ...floor, areas }, upper] },
    chart: { ...chart, picture: 'ink', bounds2D },
  }
  const drawing = mapPlan(files, 'chart')
  const rooms = drawing.layer(0).rooms
  expect(rooms).toEqual([{ kind: 'room', label: 'hall', position2D: { x: 1, y: 4 } }])
  expect(drawing.layer(1).rooms).toBe(rooms)
  expect(drawing.layer(3).rooms).toEqual([])
  expect(mapPlan({ ...files, chart: { ...chart, markers: { rooms: false } } }, 'chart').layer().rooms).toEqual([])
})

test('a stub host keeps the map when places are missing or share its id', () => {
  for (const level of ['absent', 'unknown', chart.id]) {
    const map: MapFile = { format: 3, kind: 'map', id: chart.id, level, picture: 'ink', legend: [], places: [] }
    const file: Host['game']['file'] = (kind) => {
      if (kind === 'map') return map
      if (level === 'absent') throw Error('Missing places')
      if (level === chart.id) return { kind: 'places', id: level, doors: [], signs: [], checkpoints: [] }
    }
    const host = { game: { file } } as Host
    const drawing = currentMap(host, chart.id)
    expect(drawing.file).toBe(map)
    expect(drawing.places).toEqual([])
  }
})

test('level places use their own positions, respect the map level and switch off independently', () => {
  const yard = {
    kind: 'places',
    id: 'yard',
    doors: [{ id: 'gate', position2D: outline[0] }],
    checkpoints: [{ id: 'start', position2D: outline[1] }],
    signs: [{ id: 'notice', position2D: outline[2] }],
  }
  const town = {
    ...chart,
    level: 'yard',
    legend: [{ id: 'gate', label: 'gate' }],
    places: [{ id: 'house', legend: 'gate', name: 'home', position2D: hole[0] }],
  }
  const expected: MapMarker[] = [
    { kind: 'place', label: 'gate', position2D: outline[0], glyph: 'door' },
    { kind: 'place', label: 'start', position2D: outline[1], glyph: 'checkpoint' },
    { kind: 'place', label: 'notice', position2D: outline[2], glyph: 'sign' },
  ]
  expect(mapPlan({ yard }, undefined, 'yard').places).toEqual(expected)
  expect(mapPlan({ yard, chart: town }, 'chart', 'other').places).toEqual(expected)
  expect(mapPlan({ yard, chart }, 'chart', 'yard').places).toEqual(expected)
  expect(mapPlan({ plan }, undefined, 'plan').places).toEqual([])
  const hidden = mapPlan({ yard, chart: { ...town, markers: { places: false } } }, 'chart')
  expect(hidden.places).toEqual([])
  expect(hidden.authored[0]).toMatchObject({ glyph: 'pin', position2D: hole[0]! })
})
