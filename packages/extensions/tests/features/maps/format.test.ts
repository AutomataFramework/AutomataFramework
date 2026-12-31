import { expect, test } from 'bun:test'
import { contentValue, type Manifest } from '@automataframework/core'
import {
  glyphName,
  glyphNames,
  mapGeometryKind,
  mapGeometrySchema,
  mapKind,
  maps,
  mapSchema,
  mapsProblems,
  type MapFile,
  type MapGeometry,
} from '../../../src/entries/maps.ts'
import plan from '../../../../../docs/examples/mapGeometry.json' with { type: 'json' }
import chart from '../../../../../docs/examples/map.json' with { type: 'json' }

const base = { format: 3 as const, kind: 'map' as const, id: 'town', legend: [], places: [] }
const bounds2D = { x: 0, y: 0, width: 12, height: 8 }
const paths = { type: 'paths', paths: 'roads' } as const
const legend = { id: 'door', label: 'Door' }
const problems = (fields: Partial<MapFile>) => mapsProblems({ ...base, ...fields }).map((problem) => problem.path)

test('the two older map formats separate drawing from routes and keep the original data', () => {
  for (const format of [1, 2]) {
    const old = { ...base, format, paths: 'roads', size: { width: 12, height: 8 }, picture: 'art' }
    const result = contentValue(mapKind, old)
    expect(result).toEqual({ ...base, source: paths, routes: 'roads', bounds2D, picture: 'art' })
    expect(contentValue(mapKind, result)).toEqual(result)
    expect(old.paths).toBe('roads')
    expect(old.size.width).toBe(12)
  }
  expect(mapSchema.parse({ ...base, format: 2, paths: 'roads' })).toEqual({ ...base, source: paths, routes: 'roads' })
  expect(contentValue(mapKind, base)).toEqual(base)
  expect(mapKind.schema.safeParse({ ...base, paths: 'roads' }).success).toBe(false)
  for (const malformed of [null, false, [], { size: null }, { size: 42 }])
    expect(() => mapKind.upgrades![2]!(malformed)).not.toThrow()
})

const validGeometry = (fields: object) => mapGeometrySchema.safeParse({ ...plan, ...fields }).success

test('baked geometry checks world units, loops, doors and floor bands', () => {
  expect(maps.kinds!.mapGeometry).toBe(mapGeometryKind)
  const geometry: MapGeometry = contentValue(mapGeometryKind, plan)
  expect<object>(geometry).toEqual(plan)
  const floor = plan.floors[0]!
  const area = floor.areas[0]!
  const segment = { a2D: { x: 0, y: 0 }, b2D: { x: 1, y: 1 } }
  expect(validGeometry({ unit: 'tile' })).toBe(false)
  expect(validGeometry({ bounds2D: { ...bounds2D, width: 0 } })).toBe(false)
  expect(validGeometry({ floors: [{ ...floor, areas: [{ ...area, loops2D: [[segment.a2D, segment.b2D]] }] }] })).toBe(
    false,
  )
  expect(validGeometry({ floors: [{ ...floor, from: 3, to: 3 }] })).toBe(false)
  expect(validGeometry({ floors: [floor, { ...floor, id: 'roof', from: 2, to: 4 }] })).toBe(false)
  expect(
    validGeometry({
      floors: [{ ...floor, walls2D: [segment], lines2D: [segment], doors2D: [{ ...segment, kind: 'open' }] }],
    }),
  ).toBe(true)
  expect(validGeometry({ floors: [{ ...floor, doors2D: [{ ...segment, kind: 'gate' }] }] })).toBe(false)
})

test('pictures need bounds or a source and room fog needs room-capable geometry', () => {
  expect(problems({})).toEqual([])
  expect(problems({ picture: 'paper' })).toEqual([['bounds2D']])
  expect(problems({ picture: 'paper', bounds2D })).toEqual([])
  expect(problems({ picture: 'paper', source: paths })).toEqual([])
  expect(problems({ fog: { mode: 'radius' } })).toEqual([['fog', 'radius']])
  expect(problems({ fog: { mode: 'radius', radius: 5 } })).toEqual([])
  for (const source of [undefined, paths, { type: 'tilemap2D', tilemap: 'tiles' } as const])
    expect(problems({ source, fog: { mode: 'room' } })).toEqual([['fog', 'mode']])
  for (const source of [
    { type: 'scene2D', scene: 'scene' },
    { type: 'sectors3D', sectors: 'dock' },
    { type: 'geometry', geometry: 'plan' },
  ] as const)
    expect(problems({ source, fog: { mode: 'room' } })).toEqual([])
})

test('room fog needs a room on a floor in the referenced drawing', () => {
  const floor = plan.floors[0]!
  const area = floor.areas[0]!
  const geometry = { type: 'geometry', geometry: plan.id }
  const scene = { type: 'scene2D', scene: 'yard' }
  const sectors = { type: 'sectors3D', sectors: 'dock' }
  const fog = { mode: 'room' }
  function check<Drawing extends { id: string; kind: string }>(source: object, drawing: Drawing) {
    const file = contentValue(mapKind, { ...base, source, fog })
    const files = [file, drawing].map((value) => ({ kind: value.kind, path: value.id + '.json', value }))
    return maps.check!.files!(files, {} as Manifest).map((issue) => issue.path)
  }
  const baked = (kind: string, room?: string) => ({ ...plan, floors: [{ ...floor, areas: [{ ...area, kind, room }] }] })
  const yard = { kind: 'scene2D', id: 'yard', objects: [{ id: 'gate', components: { area2D: {} } }] }
  const dock = (walkable: boolean) => ({
    kind: 'sectors3D',
    id: sectors.sectors,
    sectors: [{ region: 'bay', walkable }],
  })
  expect(check(geometry, baked('floor'))).toEqual([['fog', 'mode']])
  expect(check(geometry, baked('solid', 'hall'))).toEqual([['fog', 'mode']])
  expect(check(geometry, plan)).toEqual([])
  expect(check(scene, { ...yard, objects: [] })).toEqual([['fog', 'mode']])
  expect(check(scene, yard)).toEqual([])
  expect(check(sectors, dock(false))).toEqual([['fog', 'mode']])
  expect(check(sectors, dock(true))).toEqual([])
})

test('floor bands may touch but never overlap, even when written out of order', () => {
  const first = { id: 'ground', from: -1, to: 2 }
  const second = { id: 'roof', from: 2, to: 4, label: 'Roof', picture: 'plan' }
  expect(problems({ bounds2D, floors: [second, first] })).toEqual([])
  expect(problems({ bounds2D, floors: [second, { ...first, to: 3 }] })).toEqual([['floors', 1, 'from']])
  for (const from of [2, 3]) expect(problems({ floors: [{ ...first, from }] })).toEqual([['floors', 0, 'from']])
})

test('each legend row accepts one icon, one built-in glyph or neither', () => {
  expect(glyphNames).toHaveLength(18)
  for (const glyph of glyphNames)
    expect(mapSchema.parse({ ...base, legend: [{ ...legend, glyph }] }).legend[0]?.glyph).toBe(glyph)
  expect(glyphName.safeParse('another').success).toBe(false)
  expect(problems({ legend: [legend] })).toEqual([])
  expect(problems({ legend: [{ ...legend, icon: 'art' }] })).toEqual([])
  expect(problems({ legend: [{ ...legend, icon: 'art', glyph: 'door' }] })).toEqual([['legend', 0, 'glyph']])
})

test('map checks look up drawings and routes independently and by kind', () => {
  const empty = { paths: [], places: [] }
  const keys = { tilemap2D: 'tilemap', scene2D: 'scene', paths: 'paths', sectors3D: 'sectors', geometry: 'geometry' }
  for (const [type, key] of Object.entries(keys)) {
    if (key !== type) expect(mapSchema.safeParse({ ...base, source: { type, [type]: 'plan' } }).success).toBe(false)
    const file = contentValue(mapKind, { ...base, source: { type, [key]: 'plan' }, routes: 'missing' })
    expect(mapsProblems(file, empty).map((issue) => issue.path)).toEqual([['source', key], ['routes']])
  }
  const listed = [chart, plan].map((value) => ({ kind: value.kind, path: value.id + '.json', value }))
  expect(maps.check!.files!(listed, {} as Manifest)).toEqual([])
  expect(maps.check!.files!(listed.slice(0, 1), {} as Manifest)).toMatchObject([{ path: ['source', 'geometry'] }])
})

test('the file checker upgrades routes before checking old map positions', () => {
  const roads = { id: 'roads', kind: 'paths', grid: { cellSize: 8, rows: ['.'] } }
  const place = { id: 'exit', name: 'Exit', legend: legend.id, position2D: { x: 8, y: 0 } }
  for (const format of [1, 2]) {
    const map = { ...base, format, paths: 'roads', legend: [{ ...legend, icon: 'gate' }], places: [place] }
    const listed = [map, roads].map((value) => ({ kind: value.kind, path: value.id + '.json', value }))
    expect(maps.check!.files!(listed, {} as Manifest)).toMatchObject([{ path: ['places', 0, 'position2D'] }])
  }
})

test('malformed legacy maps do not interrupt file checks or warnings', () => {
  for (const format of [1, 2]) {
    const value = { ...base, format, picture: 'paper' }
    const files = [{ kind: 'map', value, path: 'town.json' }]
    expect(maps.check!.files!(files, {} as Manifest)).toMatchObject([{ path: ['bounds2D'] }])
    expect(() => maps.check!.warnings!(files, () => {})).not.toThrow()
    const broken = [{ kind: 'map', value: { ...value, places: null }, path: 'broken.json' }]
    expect(maps.check!.files!(broken, {} as Manifest)).toMatchObject([{ path: ['places'] }])
  }
})

const validMinimap = (fields: object) => maps.hudItems!.minimap!.safeParse({ type: 'minimap', ...fields }).success

test('a minimap can omit its map or set a level path, heading and positive range', () => {
  expect(validMinimap({})).toBe(true)
  expect(validMinimap({ map: 'town', level: 'game.levels.current', heading: 'player', range: 30 })).toBe(true)
  expect(validMinimap({ heading: 'north' })).toBe(true)
  for (const fields of [{ map: '' }, { level: '' }, { heading: 'south' }, { range: 0 }, { range: -1 }])
    expect(validMinimap(fields)).toBe(false)
})
