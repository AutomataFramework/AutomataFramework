import { afterEach, expect, test } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mapGeometrySchema, mapSchema, resolveMap } from '../../../../extensions/src/entries/maps.ts'
import { floorPaths } from '../../../../extensions/src/ui-map/drawing/paths.ts'
import mesh from '../../../../extensions/tests/fixtures/navigation-mesh.json' with { type: 'json' }
import room from '../../../../extensions/tests/fixtures/room.json' with { type: 'json' }
import { cli, mcp } from '../../lib/tools.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const pathOf = (cwd: string, id: string) => join(cwd, 'public', 'content', id + '.json')
const manifest = (cwd: string) => join(cwd, 'public', 'automata.json')
const drawing = (id: string) => ({ type: 'geometry' as const, geometry: id + '-plan' })
const chart = (id: string) => ({ format: 3, kind: 'map', id, legend: [], places: [] })
const paths = { format: 1, kind: 'paths', id: 'roads', grid: { cellSize: 8, rows: ['..', '.#'] } }
const level = (id: string) => ({ format: 1, kind: 'places', id, doors: [] })
const hud = { format: 1, kind: 'hud', id: 'display', items: [{ type: 'minimap' }, { type: 'minimap' }] }

type File = { id: string; kind: string; [key: string]: unknown }

function game(...files: File[]) {
  const root = mkdtempSync(join(tmpdir(), 'map-bake-'))
  roots.push(root)
  const cwd = join(root, 'game')
  mkdirSync(join(cwd, 'public/content'), { recursive: true })
  const content = files.map((file) => {
    writeFileSync(pathOf(cwd, file.id), JSON.stringify(file))
    return { id: file.id, kind: file.kind, path: 'content/' + file.id + '.json' }
  })
  writeFileSync(manifest(cwd), JSON.stringify({ format: 2, id: 'game', content, assets: [] }))
  return cwd
}

function snapshot(cwd: string) {
  const files = readdirSync(cwd, { recursive: true, encoding: 'utf8' }).map((path) => join(cwd, path))
  return files
    .filter((file) => statSync(file).isFile())
    .map((file) => [file, statSync(file).mtimeMs, readFileSync(file)])
}

function svg(cwd: string, map: string) {
  const entries = read(manifest(cwd)).content as { id: string; path: string }[]
  const files = Object.fromEntries(entries.map(({ id, path }) => [id, read(join(cwd, 'public', path))]))
  return resolveMap({ files }, { map }).geometry!.floors.map(floorPaths)
}

test('map bake: command line preserves the SVG paths of all four vector sources', async () => {
  const tiles = {
    format: 1,
    kind: 'tilemap2D',
    id: 'tiles',
    tileSize: 8,
    solid: { 1: 'wall' },
    layers: [
      { id: 'base', blocks: { '0,0': [1, 1] } },
      { id: 'roof', blocks: { '0,0': [0, 0, 1] } },
    ],
  }
  const scene = { format: 1, kind: 'scene2D', id: 'yard', objects: [], tilemaps: ['tiles'] }
  const maps = [
    { ...chart('town'), source: { type: 'tilemap2D', tilemap: 'tiles', layers: ['base'] } },
    { ...chart('outside'), source: { type: 'scene2D', scene: 'yard' } },
    { ...chart('routes'), source: { type: 'paths', paths: 'roads' } },
    { ...chart('dock'), source: { type: 'sectors3D', sectors: 'room' } },
  ]
  const cwd = game(tiles, scene, paths, room, ...maps)
  const before = maps.map(({ id }) => svg(cwd, id))
  for (const floor of before) expect(floor.flat()).not.toHaveLength(0)
  const result = await cli(cwd, ['map', 'bake'])
  expect(result.code, result.said).toBe(0)
  for (const { id } of maps) {
    const text = readFileSync(pathOf(cwd, id + '-plan'), 'utf8')
    expect(text.endsWith('\n') && !text.includes('\r')).toBe(true)
    expect(mapGeometrySchema.parse(JSON.parse(text))).toMatchObject({ format: 1, id: id + '-plan' })
    expect(mapSchema.parse(read(pathOf(cwd, id))).source).toEqual(drawing(id))
  }
  expect(maps.map(({ id }) => svg(cwd, id))).toEqual(before)
  const baked = snapshot(cwd)
  expect(await cli(cwd, ['map', 'bake'])).toMatchObject({ code: 0, said: 'Nothing had to change.' })
  expect(snapshot(cwd)).toEqual(baked)
})

test('map bake: MCP bakes one navigation mesh and skips identical files', async () => {
  const cwd = game(chart('town'), chart('dock'))
  writeFileSync(join(cwd, 'mesh.json'), JSON.stringify(mesh))
  const input = { id: 'dock', navigation: 'mesh.json' }
  const result = await mcp(cwd, 'map_bake', input)
  expect(result.error, result.said).toBe(false)
  expect(read(pathOf(cwd, 'town'))).toEqual(chart('town'))
  expect(existsSync(pathOf(cwd, 'town-plan'))).toBe(false)
  expect(read(pathOf(cwd, 'dock')).source).toEqual(drawing('dock'))
  const plan = mapGeometrySchema.parse(read(pathOf(cwd, 'dock-plan')))
  expect(plan.unit).toBe('metre')
  expect(plan.floors).toHaveLength(2)
  for (const floor of plan.floors) {
    expect(floor.walls2D.length).toBeGreaterThan(0)
    expect(floor.areas.length).toBeGreaterThan(0)
  }
  const baked = snapshot(cwd)
  expect((await mcp(cwd, 'map_bake', input)).said).toContain('"changed": []')
  expect(snapshot(cwd)).toEqual(baked)
  const replacement = await cli(cwd, ['map', 'bake', '--id', 'town', '--navigation', 'mesh.json'])
  expect(replacement.code, replacement.said).toBe(0)
  expect(read(pathOf(cwd, 'town-plan')).floors).toEqual(plan.floors)
})

test('map bake: an existing linked plan and map retain their original bytes', async () => {
  const cwd = game(chart('town'), paths)
  expect((await cli(cwd, ['map', 'bake'])).code).toBe(0)
  for (const id of ['town', 'town-plan']) {
    const file = pathOf(cwd, id)
    writeFileSync(file, JSON.stringify(read(file)))
  }
  const before = snapshot(cwd)
  expect((await mcp(cwd, 'map_bake')).said).toContain('"changed": []')
  expect(snapshot(cwd)).toEqual(before)
})

test.each([1, 2])(
  'map bake: --id upgrades only the selected format %i map and preserves routes and settings',
  async (format) => {
    const legend = [{ id: 'door', label: 'Door' }]
    const cwd = game(paths, chart('town'), {
      ...chart('old'),
      format,
      legend,
      paths: 'roads',
      size: { width: 9, height: 8 },
    })
    const result = await cli(cwd, ['map', 'bake', '--id', 'old'])
    expect(result.code, result.said).toBe(0)
    expect(existsSync(pathOf(cwd, 'town-plan'))).toBe(false)
    expect(read(pathOf(cwd, 'old'))).toEqual({
      ...chart('old'),
      legend,
      routes: 'roads',
      source: drawing('old'),
      bounds2D: { x: 0, y: 0, width: 9, height: 8 },
    })
  },
)

test('map bake: automatic minimaps cover each level once and reuse authored maps', async () => {
  const cwd = game(hud, paths, level('town'), level('dock'), { ...chart('custom'), level: 'town' })
  expect((await cli(cwd, ['map', 'bake'])).code).toBe(0)
  expect(read(pathOf(cwd, 'dock-map'))).toMatchObject({
    ...chart('dock-map'),
    level: 'dock',
    source: drawing('dock-map'),
  })
  expect(read(pathOf(cwd, 'custom')).source).toEqual(drawing('custom'))
  expect(read(manifest(cwd)).content).toHaveLength(8)
  expect((await mcp(cwd, 'map_bake', { id: 'dock' })).said).toContain('"changed": []')
})

test('map bake: discovers unlisted files and bakes a minimap without a level', async () => {
  const cwd = game(hud, paths)
  rmSync(manifest(cwd))
  expect((await cli(cwd, ['map', 'bake'])).code).toBe(0)
  expect(read(pathOf(cwd, 'minimap'))).toMatchObject({ ...chart('minimap'), source: drawing('minimap') })
  expect((await mcp(cwd, 'map_bake')).said).toContain('"changed": []')
})

test('map bake: rejects missing ids, unreadable meshes, traversal and links outside the game', async () => {
  const cwd = game(chart('town'))
  expect((await cli(cwd, ['map', 'bake', '--id', 'missing'])).said).toContain('No map or level named "missing"')
  expect((await cli(cwd, ['map', 'bake', '--id'])).code).toBe(1)
  const outside = join(cwd, '..', 'outside')
  mkdirSync(outside)
  writeFileSync(join(outside, 'mesh.json'), JSON.stringify(mesh))
  symlinkSync(outside, join(cwd, 'linked'), 'junction')
  writeFileSync(join(cwd, 'broken.json'), JSON.stringify({ format: 1, mesh: {} }))
  const files = ['missing.json', 'broken.json', '../outside/mesh.json', 'linked/mesh.json']
  const results = await Promise.all(files.map((file) => cli(cwd, ['map', 'bake', '--navigation', file])))
  for (const result of results) {
    expect(result.code).toBe(1)
    expect(result.said).toContain('inside the project')
  }
  expect((await mcp(cwd, 'map_bake', { navigation: '../outside/mesh.json' })).error).toBe(true)
  expect(existsSync(pathOf(cwd, 'town-plan'))).toBe(false)
})

test('map bake: a collision prevents the entire batch from overwriting content', async () => {
  const cwd = game(chart('first'), chart('second'), paths)
  writeFileSync(pathOf(cwd, 'second-plan'), 'unfinished')
  const original = snapshot(cwd)
  expect((await cli(cwd, ['map', 'bake'])).code).toBe(1)
  expect(snapshot(cwd)).toEqual(original)
})

test('map bake: an automatic map cannot take another file id at a different path', async () => {
  const cwd = game(hud, paths, level('dock'))
  writeFileSync(pathOf(cwd, 'other'), JSON.stringify({ ...hud, id: 'dock-map', items: [] }))
  const original = snapshot(cwd)
  const result = await cli(cwd, ['map', 'bake'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('dock-map')
  expect(snapshot(cwd)).toEqual(original)
})

test('map bake: reports an incomplete maps extension before reading the project', async () => {
  const required = ['mapKind', 'mapGeometryKind', 'mapSchema']
  await Promise.all(
    required.map(async (missing) => {
      const cwd = game()
      const folder = join(cwd, 'node_modules/@automataframework/extensions/dist/entries')
      mkdirSync(folder, { recursive: true })
      const present = [...required, 'mapGeometrySchema', 'resolveMap', 'geometryOfNavigation'].filter(
        (name) => name !== missing,
      )
      writeFileSync(join(folder, 'maps.js'), present.map((name) => `export const ${name} = {}`).join('\n'))
      const result = await cli(cwd, ['map', 'bake'])
      expect(result.code, missing).toBe(1)
      expect(result.said).toContain('The maps extension is unavailable.')
    }),
  )
})
