import { expect, test } from 'bun:test'
import { kinds as coreKinds } from '../../lib/kinds.ts'

const grid = { rows: ['.#', '..'], cellSize: 8, diagonals: false }
const home = { id: 'home', cell: [0, 0] }
const gate = { id: 'gate', closed: true, cells: [[1, 1]] }
const place = { id: 'home', position2D: { x: 0, y: 0 } }
const edge = { from: 'home', to: 'home', cost: 1 }
const graph = { places: [place], edges: [edge] }
const accepts = (fields: object) =>
  coreKinds.paths.safeParse({ format: 1, kind: 'paths', id: 'town', ...fields }).success

test('paths files describe exactly one map of at most 4096 places', () => {
  expect(accepts({})).toBe(false)
  expect(accepts({ grid, graph })).toBe(false)
  for (const count of [4096, 4097]) {
    expect(accepts({ grid: { ...grid, rows: ['.'.repeat(count)] } })).toBe(count === 4096)
    const places = Array.from({ length: count }, (_, index) => ({ ...place, id: String(index) }))
    expect(accepts({ graph: { places, edges: [] } })).toBe(count === 4096)
  }
})

test('grid files check row characters, names, open places and blocker bounds', () => {
  expect(accepts({ grid, places: [home], blockers: [gate] })).toBe(true)
  for (const rows of [['..', '.'], ['X'], [], ['']]) expect(accepts({ grid: { ...grid, rows } })).toBe(false)
  expect(accepts({ grid, places: [home, home] })).toBe(false)
  expect(accepts({ grid, blockers: [gate, gate] })).toBe(false)
  for (const cell of [
    [-1, 0],
    [2, 0],
    [0, 2],
    [1.5, 1],
  ]) {
    expect(accepts({ grid, blockers: [{ ...gate, cells: [cell] }] })).toBe(false)
    expect(accepts({ grid, places: [{ ...home, cell }] })).toBe(false)
  }
  expect(accepts({ grid, places: [{ ...home, cell: [1, 0] }] })).toBe(false)
})

test('graph files check unique places, edge ends, positive whole costs and blockers', () => {
  expect(accepts({ graph })).toBe(true)
  expect(accepts({ graph: { ...graph, places: [place, place] } })).toBe(false)
  for (const change of [
    { from: 'lost' },
    { to: 'lost' },
    { blocker: 'lost' },
    { cost: 0 },
    { cost: 1.5 },
    { cost: 2 ** 53 },
  ])
    expect(accepts({ graph: { ...graph, edges: [{ ...edge, ...change }] } })).toBe(false)
})
