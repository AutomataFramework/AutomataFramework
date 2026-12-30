import { expect, test } from 'bun:test'
import { compileSectors, sectorsSchema } from '@automataframework/world-builder'
import tower from '../docs/examples/navigation3D.json' with { type: 'json' }
import yard from '../docs/examples/sectors3D.json' with { type: 'json' }
import { bakeNavigationMesh3D } from '../packages/world-builder/src/navigation/mesh.ts'
import { navigationFile } from '../packages/worlds/src/navigation/polygons.ts'

function bake(plan: unknown) {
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
