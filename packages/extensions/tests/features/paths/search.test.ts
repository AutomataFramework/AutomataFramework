import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { findRoute, type Graph, graphNeighbours, type Neighbours, type Route } from '../../../src/entries/paths.ts'

const open = () => false
const step: Neighbours = (place, visit) => visit(place + 1, Number.MAX_SAFE_INTEGER)
const places = ['home', 'ford', 'bridge', 'market'].map((id, index) => ({ id, position2D: { x: index, y: 0 } }))

test('a route with a start or goal outside the graph returns null', () => {
  const neighbours = graphNeighbours({ places, edges: [{ from: 0, to: 1, cost: 1 }] }, open)
  expect(findRoute(99, 0, neighbours)).toBeNull()
  expect(findRoute(0, 99, neighbours)).toBeNull()
})

test('both ends of a graph edge must be valid place indices, even on a one-way edge', () => {
  for (const invalid of [-1, places.length, 1.5, NaN]) {
    for (const endpoints of [
      { from: invalid, to: 0 },
      { from: 0, to: invalid },
    ]) {
      const graph: Graph = { places, edges: [{ ...endpoints, cost: 1, oneWay: true }] }
      expect(() => graphNeighbours(graph, open)).toThrow(/Both ends of a graph edge must/)
    }
  }
})

test('graph routes use edge costs, file order, one-way edges and current closures', () => {
  const graph: Graph = {
    places,
    edges: [
      { from: 2, to: 0, cost: 4 },
      { from: 0, to: 1, cost: 1, oneWay: true },
      { from: 1, to: 3, cost: 2, blocker: 'gate' },
      { from: 2, to: 3, cost: 6 },
    ],
  }
  let closed = false
  const neighbours = graphNeighbours(graph, (id) => id === 'gate' && closed)
  const visits: number[][] = []
  neighbours(0, (place, cost) => visits.push([place, cost]))
  expect(visits).toEqual([
    [2, 4],
    [1, 1],
  ])
  expect(findRoute(0, 3, neighbours)).toEqual({ places: [0, 1, 3], cost: 3 })
  expect(findRoute(3, 0, neighbours)).toEqual({ places: [3, 2, 0], cost: 10 })
  closed = true
  expect(findRoute(0, 3, neighbours)).toEqual({ places: [0, 2, 3], cost: 10 })
  expect(findRoute(3, 1, neighbours)?.places).toEqual([3, 2, 0, 1])
  expect(findRoute(1, 0, neighbours)).toBeNull()
})

test('ties favour the smaller estimate, then the smaller place, and keep the first equal route', () => {
  const graph: Graph = {
    places,
    edges: [
      { from: 0, to: 2, cost: 2 },
      { from: 0, to: 1, cost: 2 },
      { from: 2, to: 3, cost: 3 },
      { from: 1, to: 3, cost: 3 },
    ],
  }
  const neighbours = graphNeighbours(graph, open)
  expect(findRoute(0, 3, neighbours)?.places).toEqual([0, 1, 3])
  graph.edges[1]!.cost = 1
  graph.edges[3]!.cost = 4
  expect(findRoute(0, 3, graphNeighbours(graph, open), { estimate: (place) => [5, 4, 3, 0][place]! })?.places).toEqual([
    0, 2, 3,
  ])
})

test('a cheaper route can reopen a place when the estimate is admissible but inconsistent', () => {
  const graph: Graph = {
    places,
    edges: [
      { from: 0, to: 1, cost: 5 },
      { from: 0, to: 2, cost: 1 },
      { from: 2, to: 1, cost: 1 },
      { from: 1, to: 3, cost: 6 },
    ],
  }
  const route: Route | null = findRoute(0, 3, graphNeighbours(graph, open), {
    estimate: (place) => (place === 2 ? 7 : 0),
  })
  expect(route).toEqual({ places: [0, 2, 1, 3], cost: 8 })
})

test('a search opens exactly the limit of places, 4096 by default', () => {
  const opened: number[] = []
  const line: Neighbours = (place, visit) => {
    opened.push(place)
    visit(place + 1, 1)
  }
  expect(findRoute(0, 0, line)).toEqual({ places: [0], cost: 0 })
  expect(findRoute(0, 1, line, { limit: 0 })).toBeNull()
  expect(findRoute(0, 3, line, { limit: 3 })).toBeNull()
  expect(opened).toEqual([0, 1, 2])
  expect(findRoute(0, 3, line, { limit: 4 })?.cost).toBe(3)
  opened.length = 0
  expect(findRoute(0, 5000, line)).toBeNull()
  expect(opened).toHaveLength(4096)
})

test('a superseded route does not spend another opening from the limit', () => {
  const graph: Graph = {
    places,
    edges: [
      { from: 0, to: 1, cost: 3 },
      { from: 0, to: 2, cost: 1 },
      { from: 2, to: 1, cost: 1 },
      { from: 1, to: 3, cost: 2 },
    ],
  }
  expect(findRoute(0, 3, graphNeighbours(graph, open), { limit: 4 })).toEqual({
    places: [0, 2, 1, 3],
    cost: 4,
  })
})

test('a step needs a positive whole cost and estimates must be whole numbers', () => {
  for (const cost of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    expect(() => findRoute(0, 1, (_, visit) => visit(1, cost))).toThrow(/cost.*whole number/)
  }
  for (const estimate of [-1, 0.5, NaN, Infinity]) {
    expect(() => findRoute(0, 1, () => {}, { estimate: () => estimate })).toThrow(/estimate.*whole number/)
  }
})

test('place numbers, search limits and accumulated costs stay exact', () => {
  expect(() => findRoute(0, 2, step)).toThrow(/too large/)
  expect(() => findRoute(0, 2, step, { limit: 1.5 })).toThrow(/limit/)
  expect(() => findRoute(0, 1.5, step)).toThrow(/place/)
  expect(() => findRoute(0, 2, (_, visit) => visit(-1, 1))).toThrow(/place/)
})

test('paths source uses no roots, trigonometry or powers', () => {
  for (const feature of ['paths', 'paths-schema']) {
    const directory = join(import.meta.dir, '../../../src/features', feature)
    const files = readdirSync(directory, { recursive: true, withFileTypes: true }).filter((file) => file.isFile())
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const source = readFileSync(join(file.parentPath, file.name), 'utf8')
      expect(source).not.toMatch(/\bMath\s*\.\s*(hypot|sqrt|pow|a?(sin|cos|tan)h?|atan2)\b/)
    }
  }
})

test('graph construction rejects invalid costs even on closed edges', () => {
  for (const cost of [0, -1, 0.1, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    const edges = [{ from: 0, to: 1, cost, blocker: 'gate' }]
    expect(() => graphNeighbours({ places, edges }, () => true)).toThrow(/cost.*whole number/)
  }
})
