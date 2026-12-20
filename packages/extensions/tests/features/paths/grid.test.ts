import { expect, test } from 'bun:test'
import {
  centreOf2D,
  findRoute,
  type Grid,
  gridEstimate,
  gridNeighbours,
  placeAt2D,
} from '../../../src/entries/paths.ts'
import { forAll } from '../../../../core/tests/lib/property.ts'

function gridOf(columns: number, rows: number, diagonals = false): Grid {
  return { columns, rows, cellSize: 32, diagonals, open: Array(columns * rows).fill(true) }
}

// Independent all-pairs reference. Each fully open square contributes its two diagonals.
function exhaustiveCosts({ columns, rows, open, diagonals }: Grid): number[][] {
  const costs = open.map((_, place) => open.map((_cell, other) => (place === other ? 0 : Infinity)))
  function connect(from: number, to: number, cost: number): void {
    if (open[from] && open[to]) costs[from]![to] = costs[to]![from] = cost
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const cell = row * columns + column
      if (column) connect(cell - 1, cell, 10)
      if (row) connect(cell - columns, cell, 10)
      if (
        diagonals &&
        row &&
        column &&
        [cell, cell - 1, cell - columns, cell - columns - 1].every((index) => open[index])
      ) {
        connect(cell - columns - 1, cell, 14)
        connect(cell - columns, cell - 1, 14)
      }
    }
  }
  for (const [via, onward] of costs.entries()) {
    for (const distances of costs) {
      const first = distances[via]!
      if (first === Infinity) continue
      for (let end = 0; end < distances.length; end++) distances[end] = Math.min(distances[end]!, first + onward[end]!)
    }
  }
  return costs
}

test('200 seeded pairs on a 20 by 11 grid match exhaustive costs with and without diagonals', () => {
  for (const diagonals of [false, true]) {
    const grid = gridOf(20, 11, diagonals)
    for (let row = 0; row < grid.rows; row++) {
      if (row !== 2) grid.open[row * grid.columns + 6] = false
      if (row !== 8) grid.open[row * grid.columns + 13] = false
    }
    const open = grid.open.flatMap((passable, index) => (passable ? [index] : []))
    const costs = exhaustiveCosts(grid)
    const neighbours = gridNeighbours(grid, () => false)
    forAll((dice) => {
      const from = dice.pick(open)
      const to = dice.pick(open)
      const route = findRoute(from, to, neighbours, { estimate: gridEstimate(grid, to) })
      expect(route?.cost).toBe(costs[from]![to]!)
      expect(route?.places[0]).toBe(from)
      expect(route?.places.at(-1)).toBe(to)
    }, 200)
  }
})

test('equal routes on an open grid give the same places every time', () => {
  const grid = gridOf(4, 3)
  for (let run = 0; run < 50; run++) {
    const route = findRoute(
      11,
      0,
      gridNeighbours(grid, () => false),
      { estimate: gridEstimate(grid, 0) },
    )
    expect(route).toEqual({ places: [11, 7, 3, 2, 1, 0], cost: 50 })
  }
})

test('a diagonal cannot squeeze between touching walls or skim a single closed cell', () => {
  const grid = gridOf(2, 2, true)
  grid.open[1] = grid.open[2] = false
  const neighbours = gridNeighbours(grid, () => false)
  expect(findRoute(0, 3, neighbours)).toBeNull()
  expect(findRoute(3, 0, neighbours)).toBeNull()
  grid.open[1] = true
  expect(findRoute(0, 3, neighbours)).toEqual({ places: [0, 1, 3], cost: 20 })
  grid.open[2] = true
  expect(
    findRoute(
      0,
      3,
      gridNeighbours(grid, (place) => place === 1),
    ),
  ).toEqual({ places: [0, 2, 3], cost: 20 })
  expect(findRoute(0, 3, neighbours)).toEqual({ places: [0, 3], cost: 14 })
})

test('straight neighbours start east, diagonals start south-east and neither wraps across rows', () => {
  const grid = gridOf(3, 3, true)
  const neighbours = gridNeighbours(grid, () => false)
  const visits: number[][] = []
  neighbours(4, (place, cost) => visits.push([place, cost]))
  expect(visits).toEqual([
    [5, 10],
    [7, 10],
    [3, 10],
    [1, 10],
    [8, 14],
    [6, 14],
    [0, 14],
    [2, 14],
  ])
  expect(findRoute(2, 3, neighbours)?.cost).toBe(24)
  expect(gridEstimate(grid, 3)(2)).toBe(24)
  grid.diagonals = false
  expect(gridEstimate(grid, 3)(2)).toBe(30)
})

test('positions outside any of the four grid edges return -1', () => {
  const grid = gridOf(5, 3)
  const width = grid.columns * grid.cellSize
  const height = grid.rows * grid.cellSize
  expect(placeAt2D(grid, { x: -1, y: 32 })).toBe(-1)
  expect(placeAt2D(grid, { x: width, y: 0 })).toBe(-1)
  expect(placeAt2D(grid, { x: 0, y: -1 })).toBe(-1)
  expect(placeAt2D(grid, { x: 0, y: height })).toBe(-1)
  expect(placeAt2D(grid, { x: 0, y: 0 })).toBe(0)
  expect(placeAt2D(grid, { x: width - 1, y: height - 1 })).toBe(14)
})

test('an invalid cell size or position cannot identify a cell', () => {
  const grid = gridOf(5, 3)
  expect(placeAt2D(grid, { x: NaN, y: 0 })).toBe(-1)
  for (const cellSize of [0, -1, NaN, Infinity]) {
    expect(placeAt2D({ ...grid, cellSize }, { x: 0, y: 0 })).toBe(-1)
  }
})

test('extra entries in the open list cannot extend the grid', () => {
  const grid = gridOf(2, 2)
  grid.open.push(true)
  const neighbours = gridNeighbours(grid, () => false)
  expect(findRoute(4, 2, neighbours)).toBeNull()
})

test('positions and cell centres use row-major place numbers', () => {
  const grid = gridOf(5, 3)
  const into = { x: 0, y: 0 }
  expect(centreOf2D(grid, 8, into)).toBe(into)
  expect(into).toEqual({ x: 112, y: 48 })
  expect(placeAt2D(grid, { x: 96, y: 63 })).toBe(8)
  expect(placeAt2D(grid, centreOf2D(grid, 14))).toBe(14)
})
