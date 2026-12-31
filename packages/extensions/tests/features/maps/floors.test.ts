import { expect, test } from 'bun:test'
import { createRuleMemory } from '@automataframework/core'
import { mapsProblems, mapSchema, revealFog, type MapFile } from '../../../src/entries/maps.ts'
import { ground } from '../../../src/map-geometry/geometry.ts'
import { visibleMarkers, type MapMarker } from '../../../src/ui-map/plan/markers.ts'
import { mapPlan } from '../../../src/ui-map/plan/plan.ts'

const bounds2D = { x: -20, y: 10, width: 80, height: 40 }
const lower = { id: 'hall', label: 'lobby', from: -2, to: 5, picture: 'paper' }
const upper = { id: 'roof', from: 5, to: 9, picture: 'ink' }
const town = { kind: 'map' as const, format: 3 as const, id: 'town', places: [], legend: [] }
const source = { type: 'sectors3D', sectors: 'tower' } as const
const loop2D = [
  [-20, 10],
  [60, 10],
  [60, 50],
  [-20, 50],
]
const tower = {
  kind: 'sectors3D',
  id: 'tower',
  sectors: [
    { id: 'high', region: 'loft', floor: 3, ceiling: 6, loop2D },
    { id: 'low', region: 'shop', floor: 0, ceiling: 3, loop2D },
  ],
  openings: [],
}

test('floor pictures need bounds or a source even without a map picture', () => {
  const file = { ...town, floors: [{ id: 'ground', from: -4, to: -2 }, lower] }
  expect(mapsProblems(file).map(({ path }) => path)).toEqual([['bounds2D']])
  expect(mapSchema.safeParse(file).success).toBe(false)
  for (const fields of [{ bounds2D }, { source }, { picture: 'ink', bounds2D }, { picture: 'ink', source }])
    expect(mapSchema.parse({ ...file, ...fields })).toEqual({ ...file, ...fields })
})

test('floor selection overrides height on sectors and authored pictures retain their rooms', () => {
  const vectors = mapPlan({ town, tower }, 'town')
  expect(vectors.floors.map(({ id, from, to }) => ({ id, from, to }))).toEqual([
    { id: 'floor-1', from: 0, to: 3 },
    { id: 'floor-2', from: 3, to: Infinity },
  ])
  expect(vectors.layer().floor?.id).toBe('floor-1')
  expect(vectors.layer(3, 'unknown').floor?.id).toBe('floor-2')
  expect(vectors.layer(4, 'floor-1').rooms[0]?.label).toBe('shop')
  expect(vectors.layer(0, 'floor-2').floor?.id).toBe('floor-2')
  for (const fields of [{ source }, { bounds2D }]) {
    const plan = mapPlan({ tower, town: { ...town, ...fields, floors: [upper, lower] } }, 'town')
    expect(plan.bounds2D).toEqual(bounds2D)
    expect(plan.floors).toEqual([lower, upper])
    expect(plan.layer(4).picture).toBe('paper')
    expect(plan.layer(5).picture).toBe('ink')
    expect(plan.layer(0, 'roof')).toMatchObject({ picture: 'ink', floor: undefined, rooms: [{ label: 'loft' }] })
    expect(plan.layer(7, 'hall').rooms[0]?.label).toBe('shop')
  }
})

test('picture-only floors save and read radius fog independently by authored id', () => {
  const file: MapFile = { ...town, bounds2D, floors: [upper, lower], fog: { mode: 'radius', radius: 10 } }
  const plan = mapPlan({ town: file }, 'town')
  expect(plan.floors).toEqual([lower, upper])
  expect(plan.layer().picture).toBe('paper')
  const memory = createRuleMemory()
  const geometry = ground(bounds2D, [])
  const hall = plan.layer(6, 'hall').readFog!
  const roof = plan.layer(0, 'roof').readFog!
  revealFog(file, memory, geometry, { x: -15, y: 15 })
  expect(memory.qualities['map.town.fog.hall.0.0']).toBeGreaterThan(0)
  const saved = hall(memory)
  expect(saved.rectangles.length).toBeGreaterThan(0)
  expect(roof(memory).rectangles).toEqual([])
  revealFog(file, memory, geometry, { x: 55, y: 45, height: 5 })
  expect(memory.qualities['map.town.fog.roof.7.0']).toBeGreaterThan(0)
  expect(roof(memory).rectangles.length).toBeGreaterThan(0)
  expect(hall(memory)).toBe(saved)
})

test('a map picture keeps the current level when resolving automatic geometry for fog', () => {
  const file = { ...town, bounds2D, picture: 'paper', fog: { mode: 'radius', radius: 10 } }
  const other = { ...tower, id: 'other', sectors: [] }
  const plan = mapPlan({ town: file, other, tower }, 'town', 'tower')
  expect(plan.layer(3).rooms[0]?.label).toBe('loft')
})

const place = (x: number, y: number): MapMarker => ({ kind: 'place', position2D: { x, y } })

test('markers on the right and bottom edges of revealed cells remain visible', () => {
  const edges = [place(60, 20), place(0, 50), place(60, 50)]
  const points = [...edges, place(60.01, 20), place(0, 50.01)]
  expect(visibleMarkers(points, { rectangles: [bounds2D], rooms: [] })).toEqual(edges)
})
