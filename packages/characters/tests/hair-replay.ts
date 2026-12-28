import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { appearance } from '../src/author.ts'
import { mannequin3D } from '../src/garment-form/mannequin.ts'
import { fitHair3D } from '../src/hair/hair-build.ts'
import { shapeBody } from './files.ts'

export function cardBytes() {
  const path = new URL('./fixtures/author/keeper.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const body = shapeBody(recipe.base, recipe.body)
  const hair = fitHair3D(body, recipe.hair, mannequin3D(body))
  assert.deepEqual(
    hair.layers.map((part) => part.layer),
    [0, 1, 2, 3, 4, 5],
  )
  assert.deepEqual(
    hair.layers.map((part) => part.afterFinish),
    [false, true, true, true, true, true],
  )
  const centres = hair.layers.slice(2).map(({ indices }) => {
    const vertices = [...new Set(indices)]
    assert.ok(vertices.every((index) => hair.rigid.includes(index)))
    return [0, 1].map((axis) => vertices.reduce((sum, i) => sum + hair.positions[3 * i + axis]!, 0) / vertices.length)
  })
  assert.ok(centres[0]![0]! < 0 && centres[2]![0]! > 0)
  assert.ok(centres[0]![1]! > centres[1]![1]! && centres[2]![1]! > centres[3]![1]!)
  return Buffer.concat(
    [
      hair.positions,
      hair.normals,
      new Float32Array(hair.coordinates),
      ...hair.layers.map(({ layer, indices }) => new Uint32Array([layer, ...indices])),
    ].map((values) => Buffer.from(values.buffer)),
  )
}
