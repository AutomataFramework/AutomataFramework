import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function check(...files: { id: string; kind: string }[]) {
  const dir = templateGame()
  const manifestPath = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { content: unknown[] }
  for (const file of files) {
    const { id, kind } = file
    const path = `content/${id}.json`
    manifest.content.push({ id, kind, path })
    writeFileSync(join(dir, 'public', path), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(manifestPath, JSON.stringify(manifest))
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
