import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, fires, templateGame } from '../../lib/tools.ts'
import { withoutScene } from '../../lib/own-content.ts'

function check(...files: { id: string; kind: string; [key: string]: unknown }[]) {
  const dir = withoutScene(templateGame())
  fires(dir, 'use', 'open')
  const manifestPath = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { content: unknown[] }
  writeFileSync(join(dir, 'public/gate.png'), new Uint8Array([1]))
  for (const file of files) {
    const { id, kind } = file
    const path = `content/${id}.json`
    manifest.content.push({ id, kind, path })
    writeFileSync(join(dir, 'public', path), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(
    manifestPath,
    JSON.stringify({
      ...manifest,
      assets: [{ id: 'gate', kind: 'image', path: 'gate.png' }],
      extensions: ['paths', 'brains', 'life', 'levels', 'maps', 'stats'],
    }),
  )
  return cli(dir, ['check'])
}
const grid = { cellSize: 8, diagonals: false, rows: ['.#', '..'] }
const town = {
  id: 'town',
  kind: 'paths',
  grid,
  places: [{ id: 'home', cell: [0, 0] }],
  blockers: [{ id: 'gate', closed: true, cells: [[0, 1]] }],
}
const graph = {
  places: [{ id: 'market', position2D: { x: 2, y: 3 } }],
  edges: [{ from: 'market', to: 'market', cost: 1 }],
}
const roads = { id: 'roads', kind: 'paths', graph }
const rules = (id: string, closed: unknown) => ({
  id: 'doors',
  kind: 'rules',
  rules: [
    {
      id: 'open',
      trigger: 'use',
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name: 'paths.block', params: { id, closed } }],
    },
  ],
})
const brain = (params: object) => ({
  id: 'baker',
  kind: 'brain',
  near: { steps: 2, stepSize: 8 },
  dayTicks: 240,
  schedule: [{ from: 0, want: 'shop' }],
  wants: [
    { id: 'shop', score: 0, tree: { type: 'sequence', children: [{ type: 'action', name: 'walk-to', params }] } },
  ],
})

test('P11: check locates a ragged row, a place on a wall and a missing graph endpoint', async () => {
  const ragged = { ...town, grid: { ...grid, rows: ['.#', '.'] } }
  const wall = { ...town, places: [{ id: 'home', cell: [1, 0] }] }
  const missing = { ...roads, graph: { ...graph, edges: [{ from: 'market', to: 'lost', cost: 1 }] } }
  expect(await check(ragged)).toEqual({
    code: 1,
    said: 'public/content/town.json, line 10: "grid.rows.1" has a different length. Use 2 cells in every row.',
  })
  expect(await check(wall)).toEqual({
    code: 1,
    said: 'public/content/town.json, line 16: "places.0.cell" is not open. Choose a cell marked with a dot.',
  })
  const fractional = { ...roads, graph: { ...graph, edges: [{ from: 'market', to: 'market', cost: 1.5 }] } }
  expect(await check(fractional)).toEqual({
    code: 1,
    said: 'public/content/roads.json, line 19: "cost" should be a whole number, not 1.5. Write it like 1, with no quotes.',
  })
  expect(await check(missing)).toEqual({
    code: 1,
    said: 'public/content/roads.json, line 18: "graph.edges.0.to" names an unknown place "lost". Use a place id from graph.places.',
  })
})

test('check validates paths.block and nested walk-to against listed maps', async () => {
  expect((await check(town, roads, rules('gate', false), brain({ place: 'home' }))).code).toBe(0)
  expect((await check(town, roads, brain({ place: 'market' }))).code).toBe(0)
  expect(await check(town, rules('lost', true))).toEqual({
    code: 1,
    said: 'public/content/doors.json, line 15: No blocker named "lost" is listed. Set "id" to a blocker in a listed paths file.',
  })
  expect(await check(town, rules('gate', 'no'))).toEqual({
    code: 1,
    said: 'public/content/doors.json, line 16: "paths.block" has an invalid "closed". Set "closed" to true or false.',
  })
  expect(await check(town, brain({ place: 'market' }))).toEqual({
    code: 1,
    said: 'public/content/baker.json, line 27: No place named "market" is listed. Set "place" to a place id in a listed paths file.',
  })
  expect((await check(town, brain({}))).said).toContain('"walk-to" needs a place.')
  expect((await check(town, brain({ place: 'home', extra: 1 }))).said).toContain('Remove "extra".')
})

const atlas = {
  kind: 'map',
  id: 'atlas',
  paths: 'town',
  legend: [{ id: 'gates', label: 'gameName', icon: 'gate' }],
  places: [
    {
      id: 'east',
      name: 'gameName',
      legend: 'gates',
      position2D: { x: 16, y: 4 },
      travel: { to: 'yard', arrive: 'missing' },
    },
  ],
}
const yard = { kind: 'places', id: 'yard', doors: [], signs: [], checkpoints: [] }

test('B24: check locates a place beyond the grid and a missing arrival door', async () => {
  const result = await check(town, atlas, yard)
  expect(result.code).toBe(1)
  expect(result.said).toContain(
    'public/content/atlas.json, line 18: "places.0.position2D" is outside the "town" grid. Move the place inside the grid.',
  )
  expect(result.said).toContain(
    'public/content/atlas.json, line 24: "places.0.travel.arrive" names a missing door "missing". Use a door id from "yard".',
  )
})

const book = {
  kind: 'stats',
  id: 'book',
  counts: [{ id: 'total', label: 'gameName', item: 'coin' }],
  achievements: [{ id: 'start', name: 'gameName' }],
}
test('B20: check locates conflicting count sources and unknown items', async () => {
  const bad = { ...book, counts: [{ ...book.counts[0], quality: 'steps' }] }
  expect(await check(bad)).toEqual({
    code: 1,
    said: 'public/content/book.json, line 6: "counts.0" needs one source. Name exactly one of "shows", "quality" and "item".',
  })
  expect((await check(book)).said).toContain(
    'public/content/book.json, line 9: "counts.0.item" names an unknown item "coin". Use an item id from a listed items file.',
  )
})

test('check matches stats and map actions against their listed files', async () => {
  const listed = { ...atlas, places: [{ id: 'west', name: 'gameName', legend: 'gates', position2D: { x: 0, y: 0 } }] }
  const run = (name: string, params: object) =>
    check(
      town,
      listed,
      { ...book, counts: [] },
      {
        kind: 'rules',
        id: 'actions',
        rules: [
          {
            trigger: 'open',
            id: 'do',
            when: [],
            // oxlint-disable-next-line no-thenable -- rule actions
            then: [{ type: 'custom', name, params }],
          },
        ],
      },
    )
  expect((await run('map.find', { map: 'atlas', place: 'west' })).code).toBe(0)
  expect((await run('map.travel', { map: 'atlas', place: 'east' })).said).toContain('has no place "east"')
  expect((await run('map.pin', { map: 'other', x: 0, y: 2 })).said).toContain('No map named "other"')
  expect((await run('map.unpin', { map: 'atlas', slot: 8 })).said).toContain('a whole number from 0 to 7')
  expect((await run('stats.earn', { id: 'start' })).code).toBe(0)
  expect((await run('stats.earn', { id: 'missing' })).said).toContain('No achievement named "missing"')
  expect((await run('stats.eran', {})).said).toContain('Did you mean "stats.earn"')
  expect((await run('life.hurt', { amount: 1, from2D: { x: -1, y: 0 } })).code).toBe(0)
})
