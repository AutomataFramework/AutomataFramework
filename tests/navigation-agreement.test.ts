import { expect, test } from 'bun:test'
import {
  compileSectors,
  sectorsSchema,
  navigationPath,
  type NavigationMeshFile,
} from '@automataframework/world-builder'
import tower from '../docs/examples/navigation3D.json' with { type: 'json' }
import yard from '../docs/examples/sectors3D.json' with { type: 'json' }
import { bakeNavigationMesh3D } from '../packages/world-builder/src/navigation/mesh.ts'
import { navigationFile } from '../packages/worlds/src/navigation/polygons.ts'
import { readNavigation, findPath } from '@automataframework/worlds'
import { distance3D, type Vector3D } from '@automataframework/core'

function bake(plan: unknown): NavigationMeshFile {
  const result = compileSectors(sectorsSchema.parse(plan))
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return JSON.parse(JSON.stringify(bakeNavigationMesh3D(result.value)))
}

const fixtures = {
  tower: bake(tower),
  yard: bake({ ...yard, navigationMesh: true }),
  closed: bake({ ...yard, navigationMesh: true, reach: [], openings: [] }),
}

test('every navigation bake exposes indexed polygons after a JSON round trip', () => {
  for (const file of Object.values(fixtures)) {
    const { mesh } = navigationFile.parse(file)
    expect(Object.values(mesh.tiles).flatMap((tile) => tile.polys).length).toBeGreaterThan(0)
  }
  expect(
    navigationFile.safeParse({ format: 1, mesh: { tiles: { 0: { vertices: [], polys: [{ vertices: [0, 1, 2] }] } } } })
      .success,
  ).toBe(false)
})

type Position = [number, number, number]
const point = ([x, y, z]: Position) => ({ x, y, z })
function length(path: Vector3D[]) {
  return path.slice(1).reduce((total, next, index) => total + distance3D(path[index]!, next), 0)
}

function compare(file: NavigationMeshFile, from: Position, to: Position) {
  const reference = navigationPath(file, from, to)
  const actual = findPath(readNavigation(file, []), point(from), point(to))
  expect(actual.status).toBe(reference.status)
  const expected = length(reference.points3D.map(point))
  const distance = length([point(from), ...actual.steps.map((step) => step.to3D)])
  expect(Math.abs(distance - expected), JSON.stringify({ from, to, actual, reference })).toBeLessThanOrEqual(
    0.05 * expected,
  )
}

test('runtime corridors agree with baked routes within five percent', () => {
  compare(fixtures.tower, [2, 0, 1], [2, 2.5, 11])
  compare(fixtures.tower, [2, 0, 1], [6, 5, 4])
  compare(fixtures.tower, [2, 0, 1], [100, 0, 100])
  compare(fixtures.yard, [2, 0, 2], [2, 0, 8])
  compare(fixtures.yard, [7, 0, 2], [7, 0, 8])
  compare(fixtures.yard, [7, 0, 8], [7, 0, 2])
  compare(fixtures.closed, [2, 0, 2], [2, 0, 8])
  compare(fixtures.closed, [7, 0, 2], [7, 0, 8])
})

test('the tower ladder interrupts the walk to the roof and rejoins it at the top', () => {
  const plan = sectorsSchema.parse(tower)
  const routes = readNavigation(fixtures.tower, [plan.sectors[0]!.components!.navigationLink3D!])
  const start = point([2, 0, 1])
  const roof = point([7, 5, 6])
  const path = findPath(routes, start, roof)
  expect(path.status).toBe('complete')
  expect(path.steps.map((step) => step.kind)).toEqual(['walk', 'walk', 'ladder', 'walk'])
  expect(path.steps[0]!.to3D).toEqual({ ...start, y: 0.05 })
  expect(path.steps[2]).toMatchObject({ cost: 5, from3D: path.steps[1]!.to3D })
  expect(findPath(routes, start, roof, { refuse: ['ladder'] }).status).toBe('partial')
})
