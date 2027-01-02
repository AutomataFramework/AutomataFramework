import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { readBuiltScene, readGlb } from '@automataframework/3d/scene'

const asset = (name: string) => readFileSync(new URL('../public/geometry/' + name + '.glb', import.meta.url))

test('Station 4 recesses the wall behind the brass inlay by one millimetre', () => {
  const wall = readBuiltScene(asset('shell')).meshes.find((mesh) => mesh.owner === 2)!
  const depth = wall.positions.filter((_, index) => index % 3 === 2)
  expect(new Set(depth)).toEqual(new Set([0, Math.fround(-0.001)]))
})

test('Station 4 ships three simplified urn meshes with increasing screen errors', () => {
  const result = readGlb('urn', asset('urn'))
  if (!result.ok) throw Error(result.problems[0]!.message)
  const mesh = result.value.meshes[0]!
  const { detailLevels } = mesh.extras as { detailLevels: { error: number; indices: number }[] }
  expect(detailLevels).toHaveLength(3)
  let prior = { count: mesh.indices.length, error: 0 }
  for (const { indices, error } of detailLevels) {
    const count = result.value.accessor(indices).length
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(prior.count)
    expect(error).toBeGreaterThan(prior.error)
    prior = { count, error }
  }
})
