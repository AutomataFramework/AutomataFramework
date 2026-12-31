import { expect, test } from 'bun:test'
import { contentValue, type ListedFile } from '@automataframework/core'
import { mapKind, maps, resolveMap } from '../../../src/entries/maps.ts'

const paths = { kind: 'paths', id: 'roads', grid: { cellSize: 10, rows: ['..'] } }
const tiles = { kind: 'tilemap2D', id: 'tiles', tileSize: 8, layers: [{ id: 'land', blocks: { '0,0': [1] } }] }
const scene = { kind: 'scene2D', id: 'yard', objects: [], tilemaps: ['tiles'] }
const sectors = { kind: 'sectors3D', id: 'dock', sectors: [], openings: [] }
const bounds2D = { x: -10, y: 20, width: 100, height: 50 }
const baked = { kind: 'mapGeometry', id: 'plan', unit: 'metre' as const, bounds2D, floors: [] }
const map = { kind: 'map', format: 3, id: 'atlas', level: 'town', legend: [], places: [] }
type File = { id: string; kind: string; [key: string]: unknown }
const content = (...files: File[]) => ({ files: Object.fromEntries(files.map((file) => [file.id, file])) })
function warnings(...files: File[]) {
  const messages: string[] = []
  const listed: ListedFile[] = files.map((value) => ({ kind: value.kind, path: value.id + '.json', value }))
  maps.check!.warnings!(listed, (message) => messages.push(message))
  return messages
}

test('an explicit map beats the level map and a picture beats its source', () => {
  const manual = contentValue(mapKind, {
    ...map,
    id: 'custom',
    level: 'other',
    picture: 'ink',
    source: { type: 'paths', paths: 'roads' },
  })
  const town = { ...map, source: { type: 'paths', paths: 'roads' } }
  const data = content(town, manual, paths, baked)
  expect(resolveMap(data, { map: 'custom' }, 'town')).toMatchObject({
    map: manual,
    picture: 'ink',
    geometry: undefined,
  })
  expect(resolveMap(data, {}, 'town')).toMatchObject({
    map: town,
    source: paths,
    geometry: { bounds2D: { width: 20 } },
  })
  expect(resolveMap(data, {}, 'other').picture).toBe('ink')
  expect(resolveMap(content(map), {}, 'elsewhere')).toMatchObject({
    map: { legend: [], places: [] },
    source: undefined,
    diagnostic: undefined,
  })
})

test('automatic maps use the first available kind before trying a level id', () => {
  const files = [paths, tiles, scene, sectors, baked]
  for (const winner of [baked, sectors, scene, tiles, paths]) {
    const resolved = resolveMap(content(...files), {}, 'roads')
    expect(resolved.source).toBe(winner)
    expect(resolved.geometry).toBeDefined()
    if (winner === scene) expect(resolved.geometry?.bounds2D.width).toBe(8)
    files.pop()
  }
})

test('an exact level id breaks ties and ambiguity stops the search', () => {
  const other = { ...tiles, id: 'harbour' }
  const data = content(tiles, other, paths)
  expect(resolveMap(data, {}, 'harbour').source).toBe(other)
  const diagnostic =
    'The minimap cannot tell which of the 2 tilemap2D files is this level. Add a map file with "level" and "source".'
  expect(resolveMap(data, {}, 'roads')).toMatchObject({ source: undefined, geometry: undefined, diagnostic })
  expect(warnings(map, tiles, other, paths)).toEqual([diagnostic])
  const hud = { id: 'display', kind: 'hud', items: [{ type: 'minimap' }] }
  expect(warnings(hud, tiles, other)).toEqual([diagnostic])
  expect(warnings({ ...map, picture: 'ink', bounds2D }, tiles, other)).toEqual([])
})

test('explicit sources select tile layers and never fall through to a different kind', () => {
  const chart = { ...map, source: { type: 'tilemap2D', tilemap: 'tiles', layers: ['roof'] } }
  expect(resolveMap(content(chart, tiles, baked), {}, 'town').geometry?.bounds2D.width).toBe(0)
  expect(resolveMap(content(chart, baked), {}, 'town').geometry).toBeUndefined()
  const yard = { ...map, source: { type: 'scene2D', scene: scene.id } }
  const dock = { ...map, source: { type: 'sectors3D', sectors: sectors.id } }
  expect(resolveMap(content(yard, scene, tiles, baked), {}, 'town').source).toBe(scene)
  expect(resolveMap(content(dock, sectors, baked), {}, 'town').source).toBe(sectors)
  const named = { ...map, source: { type: 'geometry', geometry: 'plan' } }
  expect(resolveMap(content(named, baked), {}, 'town').geometry).toBe(baked)
})

test('the point warning counts outlines, holes and segment endpoints per floor above 8192', () => {
  const point = { x: 0, y: 0 }
  const segment = { a2D: point, b2D: { x: 1, y: 1 } }
  const floor = (vertices: number) => ({
    walls2D: [segment],
    doors2D: [{ ...segment, kind: 'door' }],
    lines2D: [segment],
    areas: [{ loops2D: [Array.from({ length: vertices }, () => ({ ...point })), [point, point, point]] }],
  })
  expect(warnings(map, { ...baked, floors: [floor(8183), floor(8183)] })).toEqual([])
  const hud = { id: 'display', kind: 'hud', items: [{ type: 'minimap' }] }
  const explicit = { ...map, source: { type: 'geometry', geometry: baked.id } }
  const large = { ...baked, floors: [floor(8183), floor(8184)] }
  const expected = ["This level's map has 8193 points. Bake it to a picture or a geometry file."]
  expect(warnings(map, large)).toEqual(expected)
  expect(warnings(explicit, large)).toEqual(expected)
  expect(warnings(hud, large)).toEqual(expected)
  expect(warnings(explicit, hud, large)).toEqual(expected)
})
